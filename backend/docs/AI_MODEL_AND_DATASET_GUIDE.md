# CivicLens AI Image Detection — Model & Dataset Guide

## Honest Readiness Status
> **Not yet production-ready.** No trained Dhaka civic infrastructure YOLO weights or labeled test dataset are included in this repository.
> The backend exposes a **real, modular inference interface** (`app/ai/`) that safely validates images, enforces verified class checks, stores structured results in PostgreSQL, and honestly reports `inference_status = "model_unavailable"` until you configure real trained weights via `AI_MODEL_PATH`.

## Why Standard COCO Pretrained YOLO Is Not Used
Standard Ultralytics COCO weights (80 classes such as `person`, `car`, `bus`, `traffic light`) **do not** include CivicLens's 5 target urban infrastructure classes:
1. `pothole`
2. `garbage`
3. `road_damage`
4. `waterlogging`
5. `broken_streetlight`

`CivicLensYOLODetector` inspects `model.names` at load time and refuses to run or claim support for unsupported classes.

## Custom Dataset Requirements (YOLO Format)
Collect and annotate Dhaka-representative imagery across daylight, night, overcast, and monsoon conditions (privacy-blur faces and license plates before training):

```text
dataset/
├── data.yaml
├── images/
│   ├── train/   # 70%
│   ├── val/     # 15%
│   └── test/    # 15% (held out strictly for evaluation)
└── labels/
    ├── train/
    ├── val/
    └── test/
```

Example `data.yaml`:
```yaml
path: ./dataset
train: images/train
val: images/val
test: images/test

names:
  0: pothole
  1: garbage
  2: road_damage
  3: waterlogging
  4: broken_streetlight
```

Recommended minimum to begin meaningful experimentation: **300–500+ annotated images per class** (balanced across DNCC/DSCC streets, rickshaw/motorcycle camera angles, and wet/dry roads), plus negative examples (normal clean roads) to control false positives.

## Installing Optional ML Dependencies
```powershell
cd "e:\AI TEST FOLDER\civiclens\backend"
.\.venv\Scripts\pip.exe install ultralytics opencv-python-headless
```

## Training & Evaluation Commands
```powershell
# Train YOLOv8/YOLOv11 on your annotated dataset
yolo detect train model=yolo11s.pt data=dataset/data.yaml epochs=80 imgsz=640 project=runs/civiclens

# Evaluate strictly on held-out test split (reports real precision, recall, mAP50, mAP50-95)
.\.venv\Scripts\python.exe -m app.ai.evaluate --weights runs/civiclens/train/weights/best.pt --data dataset/data.yaml --split test
```

## Enabling Live Inference in Backend
Set in `backend/.env`:
```env
AI_MODEL_PATH=./models/civiclens_best.pt
AI_MODEL_NAME=civiclens-yolo11s
AI_MODEL_VERSION=1.0.0
AI_CONFIDENCE_HIGH=0.75
AI_CONFIDENCE_MEDIUM=0.45
AI_AUTO_RUN_ON_UPLOAD=true
```
Verify readiness via `GET /api/v1/ai/status`.

## Severity Disclaimer
YOLO outputs **object classes and bounding boxes only**. It does **not** directly measure pothole depth, floodwater height, or traffic risk. `app/ai/severity.py` computes a separate, transparent heuristic score exposing every numeric factor so administrators can review and override predictions.
