import math
from pathlib import Path
from typing import Any, Dict, List, Optional

from PIL import Image
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.models import CivicIssue


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * earth_r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _compute_ahash(image_path: Path, hash_size: int = 8) -> Optional[int]:
    """Compute a lightweight 64-bit average perceptual hash using Pillow."""
    try:
        if not image_path.exists():
            return None
        with Image.open(image_path) as img:
            gray = img.convert("L").resize((hash_size, hash_size), Image.Resampling.LANCZOS)
            pixels = (
                list(gray.get_flattened_data())
                if hasattr(gray, "get_flattened_data")
                else list(gray.getdata())
            )
            avg = sum(pixels) / len(pixels)
            bits = 0
            for idx, px in enumerate(pixels):
                if px >= avg:
                    bits |= 1 << idx
            return bits
    except Exception:
        return None


def _hash_similarity(h1: Optional[int], h2: Optional[int]) -> Optional[float]:
    if h1 is None or h2 is None:
        return None
    diff_bits = (h1 ^ h2).bit_count()
    return round(1.0 - (diff_bits / 64.0), 4)


def detect_duplicate_candidates(
    db: Session,
    target_issue: CivicIssue,
    radius_meters: float = 250.0,
    time_window_days: int = 14,
    min_score: float = 0.45,
) -> Dict[str, Any]:
    """Find potential duplicate reports without automatically merging them.

    Signals:
      - Geographic proximity (weight 0.40)
      - Category similarity (weight 0.25)
      - Submission time proximity (weight 0.15)
      - Image similarity via SHA-256 / 64-bit aHash when images exist (weight 0.20)
    """
    settings = get_settings()
    upload_root = Path(settings.upload_dir).resolve()

    target_cat = target_issue.category.slug if target_issue.category else ""
    target_sha = target_issue.images[0].sha256_hash if target_issue.images else None
    target_ahash = (
        _compute_ahash((upload_root / target_issue.images[0].storage_key).resolve())
        if target_issue.images
        else None
    )

    others = (
        db.query(CivicIssue)
        .options(joinedload(CivicIssue.category), joinedload(CivicIssue.images))
        .filter(CivicIssue.id != target_issue.id)
        .all()
    )

    candidates: List[Dict[str, Any]] = []
    for other in others:
        dist_m = _haversine_meters(
            target_issue.latitude,
            target_issue.longitude,
            other.latitude,
            other.longitude,
        )
        if dist_m > radius_meters:
            continue

        days_apart = abs((target_issue.created_at - other.created_at).total_seconds()) / 86400.0
        if days_apart > time_window_days:
            continue

        proximity_score = round(max(0.0, 1.0 - (dist_m / radius_meters)), 4)
        other_cat = other.category.slug if other.category else ""
        category_score = 1.0 if target_cat and target_cat == other_cat else 0.0
        time_score = round(max(0.0, 1.0 - (days_apart / time_window_days)), 4)

        img_score: Optional[float] = None
        img_method = "unavailable"
        if target_issue.images and other.images:
            other_sha = other.images[0].sha256_hash
            if target_sha and other_sha and target_sha == other_sha:
                img_score = 1.0
                img_method = "sha256_exact"
            else:
                other_ahash = _compute_ahash((upload_root / other.images[0].storage_key).resolve())
                sim = _hash_similarity(target_ahash, other_ahash)
                if sim is not None:
                    img_score = sim
                    img_method = "ahash_64"

        if img_score is not None:
            total = (
                proximity_score * 0.40
                + category_score * 0.25
                + time_score * 0.15
                + img_score * 0.20
            )
        else:
            # Re-normalize weights when images are not available on both reports
            total = (
                proximity_score * (0.40 / 0.80)
                + category_score * (0.25 / 0.80)
                + time_score * (0.15 / 0.80)
            )
        total = round(min(1.0, total), 4)

        if total >= min_score:
            candidates.append(
                {
                    "candidate_issue_id": str(other.id),
                    "tracking_code": other.tracking_code,
                    "title": other.title,
                    "category_slug": other_cat,
                    "complaint_status": other.complaint_status.value,
                    "distance_meters": round(dist_m, 1),
                    "days_apart": round(days_apart, 2),
                    "similarity_score": total,
                    "requires_admin_review": True,
                    "breakdown": {
                        "proximity_score": proximity_score,
                        "category_score": category_score,
                        "time_score": time_score,
                        "image_similarity": img_score,
                        "image_method": img_method,
                    },
                }
            )

    candidates.sort(key=lambda c: c["similarity_score"], reverse=True)
    return {
        "issue_id": str(target_issue.id),
        "tracking_code": target_issue.tracking_code,
        "auto_merged": False,
        "policy_note": (
            "Potential duplicates are never merged automatically. Administrators must review and confirm."
        ),
        "search_params": {
            "radius_meters": radius_meters,
            "time_window_days": time_window_days,
            "min_score": min_score,
        },
        "candidates": candidates,
    }
