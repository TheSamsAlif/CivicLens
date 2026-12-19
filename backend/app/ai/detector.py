import time
from pathlib import Path
from typing import Dict, List, Optional

from app.ai.preprocessing import ImagePreprocessingError, load_and_resize_image
from app.ai.schemas import (
    AIInferenceOutput,
    ConfidenceTier,
    DetectionBox,
    InferenceStatus,
    SUPPORTED_CIVIC_CATEGORIES,
    classify_confidence_tier,
)
from app.ai.severity import estimate_severity
from app.core.config import get_settings
from app.models.entities import SeverityLevel


class CivicLensYOLODetector:
    """Verified YOLO detector wrapper.

    Strict honesty contract:
    - Never loads or invents results when `AI_MODEL_PATH` is unset or missing.
    - Never claims a class is supported unless it exists in the loaded model's
      actual `model.names` dictionary and maps cleanly to a CivicLens category.
    """

    def __init__(
        self,
        model_path: Optional[str] = None,
        model_name: Optional[str] = None,
        model_version: Optional[str] = None,
        max_image_dim: Optional[int] = None,
        high_threshold: Optional[float] = None,
        medium_threshold: Optional[float] = None,
    ) -> None:
        settings = get_settings()
        self.model_path = (model_path if model_path is not None else settings.ai_model_path).strip()
        self.model_name = model_name or settings.ai_model_name
        self.model_version = model_version or settings.ai_model_version
        self.max_image_dim = max_image_dim or settings.ai_max_image_dim
        self.high_threshold = high_threshold if high_threshold is not None else settings.ai_confidence_high
        self.medium_threshold = medium_threshold if medium_threshold is not None else settings.ai_confidence_medium

        self._model = None
        self._verified_class_map: Dict[int, str] = {}
        self._load_error: Optional[str] = None
        self._attempted_load = False

    def _ensure_model_loaded(self) -> bool:
        if self._attempted_load:
            return self._model is not None

        self._attempted_load = True
        if not self.model_path:
            self._load_error = (
                "No trained YOLO model configured (AI_MODEL_PATH is empty). "
                "Detection is not yet production-ready."
            )
            return False

        weights = Path(self.model_path)
        if not weights.exists() or not weights.is_file():
            self._load_error = f"Configured AI_MODEL_PATH does not exist: {self.model_path}"
            return False

        try:
            from ultralytics import YOLO  # type: ignore
        except ImportError:
            self._load_error = (
                "Package 'ultralytics' is not installed in this environment. "
                "Install it alongside opencv-python to run YOLO inference."
            )
            return False

        try:
            model = YOLO(str(weights))
            raw_names = getattr(model, "names", {}) or {}
            verified: Dict[int, str] = {}
            for idx, name in raw_names.items():
                normalized = str(name).strip().lower().replace(" ", "_")
                if normalized in SUPPORTED_CIVIC_CATEGORIES:
                    verified[int(idx)] = SUPPORTED_CIVIC_CATEGORIES[normalized]

            if not verified:
                self._load_error = (
                    "Loaded model does not contain any supported CivicLens classes "
                    f"({sorted(set(SUPPORTED_CIVIC_CATEGORIES.values()))}). "
                    f"Found model classes: {list(raw_names.values())[:15]}"
                )
                return False

            self._model = model
            self._verified_class_map = verified
            return True
        except Exception as exc:
            self._load_error = f"Failed to load YOLO weights: {exc}"
            return False

    def get_status(self) -> Dict[str, object]:
        ready = self._ensure_model_loaded()
        return {
            "ready": ready,
            "model_name": self.model_name,
            "model_version": self.model_version,
            "supported_classes": sorted(set(self._verified_class_map.values())),
            "error": self._load_error,
        }

    def predict(
        self,
        image_path: Path,
        reporter_severity: Optional[SeverityLevel] = None,
    ) -> AIInferenceOutput:
        start = time.perf_counter()

        # Always validate & preprocess the image first so invalid files are caught cleanly
        try:
            prep = load_and_resize_image(image_path, max_dim=self.max_image_dim)
        except ImagePreprocessingError as exc:
            return AIInferenceOutput(
                inference_status=InferenceStatus.INVALID_IMAGE,
                predicted_category="unknown",
                confidence_score=0.0,
                confidence_tier=ConfidenceTier.LOW,
                model_name=self.model_name,
                model_version=self.model_version,
                inference_ms=int((time.perf_counter() - start) * 1000),
                error_message=str(exc),
            )

        if not self._ensure_model_loaded():
            status = (
                InferenceStatus.UNSUPPORTED_CLASSES
                if self._load_error and "does not contain any supported" in self._load_error
                else InferenceStatus.MODEL_UNAVAILABLE
            )
            return AIInferenceOutput(
                inference_status=status,
                predicted_category="unknown",
                confidence_score=0.0,
                confidence_tier=ConfidenceTier.LOW,
                model_name=self.model_name,
                model_version=self.model_version,
                inference_ms=int((time.perf_counter() - start) * 1000),
                error_message=self._load_error,
            )

        try:
            results = self._model.predict(
                source=prep.image_data,
                verbose=False,
                conf=0.15,
            )
            boxes_out: List[DetectionBox] = []
            img_area = float(prep.width * prep.height)

            if results and len(results) > 0 and results[0].boxes is not None:
                for box in results[0].boxes:
                    cls_id = int(box.cls[0].item())
                    if cls_id not in self._verified_class_map:
                        # Ignore unsupported classes — never claim detection for them
                        continue
                    conf = float(box.conf[0].item())
                    x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                    box_area = max(0.0, x2 - x1) * max(0.0, y2 - y1)
                    raw_label = str(self._model.names.get(cls_id, cls_id))
                    boxes_out.append(
                        DetectionBox(
                            label=raw_label,
                            civic_category=self._verified_class_map[cls_id],
                            confidence=round(conf, 4),
                            x1=round(x1, 2),
                            y1=round(y1, 2),
                            x2=round(x2, 2),
                            y2=round(y2, 2),
                            area_ratio=round(min(1.0, box_area / img_area), 4),
                        )
                    )

            boxes_out.sort(key=lambda b: b.confidence, reverse=True)
            top_cat = boxes_out[0].civic_category if boxes_out else "unknown"
            top_conf = boxes_out[0].confidence if boxes_out else 0.0
            tier = classify_confidence_tier(
                top_conf,
                high_threshold=self.high_threshold,
                medium_threshold=self.medium_threshold,
            )
            sev = estimate_severity(
                predicted_category=top_cat,
                bounding_boxes=boxes_out,
                reporter_severity=reporter_severity,
            )
            elapsed_ms = int((time.perf_counter() - start) * 1000)

            return AIInferenceOutput(
                inference_status=InferenceStatus.COMPLETED,
                predicted_category=top_cat,
                confidence_score=top_conf,
                confidence_tier=tier,
                bounding_boxes=boxes_out,
                model_name=self.model_name,
                model_version=self.model_version,
                supported_classes_verified=sorted(set(self._verified_class_map.values())),
                inference_ms=elapsed_ms,
                severity_analysis=sev,
            )
        except Exception as exc:
            return AIInferenceOutput(
                inference_status=InferenceStatus.ERROR,
                predicted_category="unknown",
                confidence_score=0.0,
                confidence_tier=ConfidenceTier.LOW,
                model_name=self.model_name,
                model_version=self.model_version,
                inference_ms=int((time.perf_counter() - start) * 1000),
                error_message=f"Inference error: {exc}",
            )
