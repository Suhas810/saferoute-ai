import math
import cv2
import cvzone
from ultralytics import YOLO

_accident_model = None


def _get_accident_model():
    global _accident_model
    if _accident_model is None:
        _accident_model = YOLO('./models/i1-yolov8s.pt')
    return _accident_model


def detect_accident_frames(video_path):
    """Yield (annotated_frame, max_confidence) tuples using the YOLOv8 accident model."""
    cap = cv2.VideoCapture(video_path)
    model = _get_accident_model()

    try:
        while True:
            success, img = cap.read()
            if not success:
                break

            max_conf = 0.0
            results = model(img, stream=True)
            for r in results:
                for box in r.boxes:
                    x1, y1, x2, y2 = [int(v) for v in box.xyxy[0]]
                    w, h = x2 - x1, y2 - y1
                    conf = math.ceil((float(box.conf[0]) * 100)) / 100
                    if conf > max_conf:
                        max_conf = conf

                    cls = int(box.cls[0])
                    label = str(r.names.get(cls, 'Accident')).upper()
                    cvzone.cornerRect(img, (x1, y1, w, h))
                    cvzone.putTextRect(
                        img,
                        f'{label} {conf}',
                        (max(0, x1), max(35, y1)),
                        colorR=(0, 165, 255),
                    )
            yield img, max_conf
    finally:
        cap.release()


def detect_object_on_video(video_path):
    """Backward-compatible generator yielding only annotated frames."""
    for img, _ in detect_accident_frames(video_path):
        yield img
