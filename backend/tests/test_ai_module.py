import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from app.ai.detector import CivicLensYOLODetector
from app.ai.evaluate import compute_classification_metrics
from app.ai.preprocessing import ImagePreprocessingError, load_and_resize_image
from app.ai.schemas import (
    ConfidenceTier,
    DetectionBox,
    InferenceStatus,
    classify_confidence_tier,
)
from app.ai.severity import estimate_severity
from app.models.entities import SeverityLevel
from tests.conftest import register_citizen


def _png_bytes(width: int = 800, height: int = 600) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color=(15, 23, 42)).save(buf, format="PNG")
    return buf.getvalue()


def test_confidence_tiers():
    assert classify_confidence_tier(0.88) == ConfidenceTier.HIGH
    assert classify_confidence_tier(0.60) == ConfidenceTier.MEDIUM
    assert classify_confidence_tier(0.25) == ConfidenceTier.LOW


def test_preprocessing_resizes_and_rejects_corrupt(tmp_path: Path):
    valid_path = tmp_path / "large.png"
    valid_path.write_bytes(_png_bytes(1600, 1200))
    prep = load_and_resize_image(valid_path, max_dim=800)
    assert max(prep.width, prep.height) == 800
    assert prep.original_width == 1600

    corrupt_path = tmp_path / "corrupt.png"
    corrupt_path.write_bytes(b"corrupt data")
    try:
        load_and_resize_image(corrupt_path)
        assert False, "Expected ImagePreprocessingError"
    except ImagePreprocessingError:
        pass


def test_transparent_severity_estimator():
    boxes = [
        DetectionBox(
            label="pothole",
            civic_category="pothole",
            confidence=0.9,
            x1=100,
            y1=100,
            x2=400,
            y2=350,
            area_ratio=0.18,
        )
    ]
    sev = estimate_severity("pothole", boxes, reporter_severity=SeverityLevel.HIGH)
    assert sev.method == "heuristic_v1"
    assert "not directly measured by YOLO" in sev.disclaimer
    assert sev.factors["detection_count"] == 1
    assert sev.suggested_severity in {SeverityLevel.HIGH, SeverityLevel.CRITICAL}


def test_detector_honestly_reports_unconfigured_model(tmp_path: Path):
    img = tmp_path / "sample.png"
    img.write_bytes(_png_bytes(100, 100))
    detector = CivicLensYOLODetector(model_path="")
    out = detector.predict(img)
    assert out.inference_status == InferenceStatus.MODEL_UNAVAILABLE
    assert out.predicted_category == "unknown"
    assert out.confidence_score == 0.0
    assert out.error_message is not None


def test_evaluation_confusion_matrix_math():
    metrics = compute_classification_metrics(
        y_true=["pothole", "pothole", "garbage", "waterlogging"],
        y_pred=["pothole", "garbage", "garbage", "waterlogging"],
        labels=["pothole", "garbage", "waterlogging"],
    )
    assert metrics["total_samples"] == 4
    assert metrics["per_class"]["pothole"]["precision"] == 1.0
    assert metrics["per_class"]["pothole"]["recall"] == 0.5
    assert metrics["per_class"]["waterlogging"]["f1"] == 1.0


def test_ai_status_and_manual_analyze_endpoint(client: TestClient):
    status_resp = client.get("/api/v1/ai/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["production_ready"] is False
    assert "pothole" in status_resp.json()["target_categories"]

    _, headers = register_citizen(client, "ai_citizen@civiclens.org")
    issue = client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Road crack near Banani 11",
            "description": "Wide crack stretching across eastbound lane.",
            "category_slug": "pothole",
            "latitude": 23.7937,
            "longitude": 90.4043,
        },
    ).json()

    up = client.post(
        f"/api/v1/issues/{issue['id']}/images",
        headers=headers,
        files={"file": ("crack.png", _png_bytes(120, 120), "image/png")},
    )
    assert up.status_code == 201

    analyze = client.post(f"/api/v1/ai/issues/{issue['id']}/analyze", headers=headers)
    assert analyze.status_code == 201, analyze.text
    body = analyze.json()
    assert body["inference_status"] == "model_unavailable"
    assert body["issue_id"] == issue["id"]
    assert body["error_message"] is not None
