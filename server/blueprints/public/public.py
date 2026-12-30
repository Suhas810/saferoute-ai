import json
import os
import cv2
from PIL import Image
from flask import Blueprint, Response, current_app, jsonify, request
from ultralytics import YOLO
from werkzeug.utils import secure_filename

from modules.detect_object_on_video import detect_accident_frames
from modules.n8n_notifier import (
    DEFAULT_CAMERA_ID,
    MIN_CONFIDENCE_THRESHOLD,
    get_latest_detection,
    record_and_dispatch_detection,
)

# PUBLIC BLUEPRINT...
public_bp = Blueprint('public', __name__, url_prefix='/api/v1/public')

_image_model = None
# Store optional metadata supplied on /upload-video so /show-video can attach it.
_video_meta = {}


def _get_image_model():
    global _image_model
    if _image_model is None:
        _image_model = YOLO('./models/i1-yolov8s.pt')
    return _image_model


# DETECT OBJECT ON IMAGE
def detect_object_on_image(image_file):
    model = _get_image_model()
    results = model.predict(image_file)
    result = results[0]
    output = []
    max_conf = 0.0
    for box in result.boxes:
        x1, y1, x2, y2 = [round(x) for x in box.xyxy[0].tolist()]
        class_id = box.cls[0].item()
        prob = round(float(box.conf[0].item()), 2)
        if prob > max_conf:
            max_conf = prob
        output.append([x1, y1, x2, y2, result.names[class_id], prob])
    return output, max_conf


# GENERATE FRAMES
def generate_frames(path_x='', base_url='http://127.0.0.1:8080', meta=None):
    meta = meta or {}
    video_name = meta.get('video_path') or (
        os.path.basename(path_x) if isinstance(path_x, str) else ''
    )
    for detection_frame, max_conf in detect_accident_frames(path_x):
        _, buffer = cv2.imencode('.jpg', detection_frame)
        frame_bytes = buffer.tobytes()

        if max_conf >= MIN_CONFIDENCE_THRESHOLD:
            record_and_dispatch_detection(
                confidence=max_conf,
                frame_bytes=frame_bytes,
                base_url=base_url,
                camera_id=meta.get('camera_id') or DEFAULT_CAMERA_ID,
                latitude=meta.get('latitude'),
                longitude=meta.get('longitude'),
                address=meta.get('address'),
                city=meta.get('city'),
                video_url=meta.get('video_url'),
                video_path=video_name or None,
            )

        yield (
            b'--frame\r\n'
            b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n'
        )


# ROUTES FOR HOME...
@public_bp.route('/', methods=['GET'])
def return_home():
    return jsonify({
        'message': 'Welcome to home api page.',
    })


# LATEST DETECTION METADATA (polled by /dashboard/upload UI)
@public_bp.route('/latest-detection', methods=['GET'])
def latest_detection():
    video_param = request.args.get('video')
    safe_video = secure_filename(video_param) if video_param else None
    detection = get_latest_detection(video_path=safe_video)
    return jsonify({
        'status': 'success',
        'detection': detection,
    }), 200


# ROUTES FOR APPLY MODEL...
@public_bp.route('/apply-model', methods=['POST'])
def detect_object():
    try:
        image_file = request.files['image']
        raw_bytes = image_file.read()
        image_file.stream.seek(0)
        boxes, max_conf = detect_object_on_image(Image.open(image_file.stream))

        if max_conf >= MIN_CONFIDENCE_THRESHOLD:
            lat = request.form.get('latitude', type=float)
            lon = request.form.get('longitude', type=float)
            record_and_dispatch_detection(
                confidence=max_conf,
                frame_bytes=raw_bytes,
                base_url=request.host_url.rstrip('/'),
                camera_id=request.form.get('camera_id') or DEFAULT_CAMERA_ID,
                latitude=lat,
                longitude=lon,
                address=request.form.get('address'),
                city=request.form.get('city'),
            )

        return Response(
            json.dumps(boxes),
            mimetype='application/json',
        )
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e),
        })


# ROUTES FOR UPLOAD VIDEO...
@public_bp.route('/upload-video', methods=['POST'])
def api_video():
    if 'image' not in request.files or not request.files['image'].filename:
        return jsonify({
            'status': 'error',
            'message': 'No video file provided under form field "image".',
        }), 400

    video_file = request.files['image']
    safe_name = secure_filename(video_file.filename)
    os.makedirs(current_app.config['UPLOAD_FOLDER'], exist_ok=True)
    save_path = os.path.join(current_app.config['UPLOAD_FOLDER'], safe_name)
    video_file.save(save_path)

    base_url = request.host_url.rstrip('/')
    _video_meta[safe_name] = {
        'camera_id': request.form.get('camera_id') or DEFAULT_CAMERA_ID,
        'latitude': request.form.get('latitude', type=float),
        'longitude': request.form.get('longitude', type=float),
        'address': request.form.get('address'),
        'city': request.form.get('city'),
        'base_url': base_url,
        'video_url': f'{base_url}/static/videos/{safe_name}',
        'video_path': safe_name,
    }

    return Response(
        json.dumps({
            'status': 'success',
            'path': safe_name,
            'detection': get_latest_detection(video_path=safe_name),
        }),
        mimetype='application/json',
    )


# ROUTES FOR SHOW VIDEO...
@public_bp.route('/show-video/static/videos/<path>', methods=['GET'])
def show_video(path):
    safe_name = secure_filename(path)
    final_path = os.path.join('static', 'videos', safe_name)
    meta = _video_meta.get(safe_name, {'video_path': safe_name})
    base_url = meta.get('base_url') or request.host_url.rstrip('/')
    return Response(
        generate_frames(path_x=final_path, base_url=base_url, meta=meta),
        mimetype='multipart/x-mixed-replace; boundary=frame',
    )


# ROUTES FOR WEBCAM...
@public_bp.route('/webcam', methods=['GET'])
def api_webcam():
    base_url = request.host_url.rstrip('/')
    return Response(
        generate_frames(path_x=0, base_url=base_url),
        mimetype='multipart/x-mixed-replace; boundary=frame',
    )
