"""Evaluate a trained CivicLens YOLO model on a labeled held-out test dataset.

IMPORTANT:
- This script NEVER fabricates metrics.
- You must supply BOTH a trained YOLO `.pt` weights file and a labeled YOLO
  `data.yaml` dataset describing the held-out test split.

Usage:
    python -m app.ai.evaluate --weights models/civiclens_yolo.pt --data dataset/data.yaml --split test
"""
import argparse
import json
from pathlib import Path
from typing import Dict, List


def compute_classification_metrics(
    y_true: List[str],
    y_pred: List[str],
    labels: List[str],
) -> Dict[str, object]:
    """Compute real precision, recall, F1, and confusion matrix from ground-truth vs predictions."""
    if len(y_true) != len(y_pred):
        raise ValueError("y_true and y_pred must have equal length.")

    label_index = {label: i for i, label in enumerate(labels)}
    n = len(labels)
    matrix = [[0 for _ in range(n)] for _ in range(n)]

    for t, p in zip(y_true, y_pred):
        if t in label_index and p in label_index:
            matrix[label_index[t]][label_index[p]] += 1

    per_class: Dict[str, Dict[str, float]] = {}
    for i, label in enumerate(labels):
        tp = matrix[i][i]
        fp = sum(matrix[r][i] for r in range(n) if r != i)
        fn = sum(matrix[i][c] for c in range(n) if c != i)
        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (
            2 * precision * recall / (precision + recall)
            if (precision + recall) > 0
            else 0.0
        )
        per_class[label] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "support": sum(matrix[i]),
        }

    return {
        "labels": labels,
        "confusion_matrix": matrix,
        "per_class": per_class,
        "total_samples": len(y_true),
    }


def run_yolo_validation(weights_path: Path, data_yaml: Path, split: str = "test") -> Dict[str, object]:
    if not weights_path.exists():
        raise FileNotFoundError(f"Model weights not found: {weights_path}")
    if not data_yaml.exists():
        raise FileNotFoundError(f"Dataset YAML not found: {data_yaml}")

    try:
        from ultralytics import YOLO  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "Install 'ultralytics' to execute YOLO validation metrics (precision, recall, mAP)."
        ) from exc

    model = YOLO(str(weights_path))
    metrics = model.val(data=str(data_yaml), split=split)
    box = getattr(metrics, "box", None)
    return {
        "weights": str(weights_path),
        "dataset": str(data_yaml),
        "split": split,
        "precision": float(box.mp) if box is not None else None,
        "recall": float(box.mr) if box is not None else None,
        "mAP50": float(box.map50) if box is not None else None,
        "mAP50_95": float(box.map) if box is not None else None,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate trained CivicLens YOLO weights.")
    parser.add_argument("--weights", required=True, help="Path to trained .pt model weights")
    parser.add_argument("--data", required=True, help="Path to YOLO data.yaml")
    parser.add_argument("--split", default="test", choices=["val", "test"])
    args = parser.parse_args()

    result = run_yolo_validation(Path(args.weights), Path(args.data), split=args.split)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
