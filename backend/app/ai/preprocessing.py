from dataclasses import dataclass
from pathlib import Path
from typing import Any, Tuple

from PIL import Image, ImageOps, UnidentifiedImageError


class ImagePreprocessingError(ValueError):
    """Raised when an input image is missing, unreadable, or corrupt."""


@dataclass
class PreprocessedImage:
    width: int
    height: int
    original_width: int
    original_height: int
    backend: str  # "opencv" or "pillow"
    image_data: Any  # numpy BGR ndarray (if OpenCV) or PIL RGB Image


def load_and_resize_image(
    image_path: Path,
    max_dim: int = 1280,
) -> PreprocessedImage:
    """Safely validate, orient, and aspect-resize an image for inference.

    Uses OpenCV when installed (`opencv-python`), otherwise safely validates and
    resizes using Pillow so the service degrades gracefully in lightweight envs.
    """
    if not image_path.exists() or not image_path.is_file():
        raise ImagePreprocessingError(f"Image file not found: {image_path}")

    # Attempt OpenCV first if installed
    try:
        import cv2  # type: ignore

        frame = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
        if frame is None or frame.size == 0:
            raise ImagePreprocessingError("OpenCV could not decode image bytes.")
        orig_h, orig_w = frame.shape[:2]
        scale = min(1.0, float(max_dim) / max(orig_w, orig_h))
        if scale < 1.0:
            new_w = max(1, int(round(orig_w * scale)))
            new_h = max(1, int(round(orig_h * scale)))
            frame = cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_AREA)
        else:
            new_w, new_h = orig_w, orig_h
        return PreprocessedImage(
            width=new_w,
            height=new_h,
            original_width=orig_w,
            original_height=orig_h,
            backend="opencv",
            image_data=frame,
        )
    except ImportError:
        pass

    # Pillow fallback
    try:
        with Image.open(image_path) as raw:
            raw.verify()
        with Image.open(image_path) as img:
            oriented = ImageOps.exif_transpose(img).convert("RGB")
            orig_w, orig_h = oriented.size
            if orig_w == 0 or orig_h == 0:
                raise ImagePreprocessingError("Image has zero dimensions.")
            scale = min(1.0, float(max_dim) / max(orig_w, orig_h))
            if scale < 1.0:
                new_size: Tuple[int, int] = (
                    max(1, int(round(orig_w * scale))),
                    max(1, int(round(orig_h * scale))),
                )
                resized = oriented.resize(new_size, Image.Resampling.LANCZOS)
            else:
                resized = oriented.copy()
            return PreprocessedImage(
                width=resized.size[0],
                height=resized.size[1],
                original_width=orig_w,
                original_height=orig_h,
                backend="pillow",
                image_data=resized,
            )
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ImagePreprocessingError(f"Invalid or corrupt image: {exc}") from exc
