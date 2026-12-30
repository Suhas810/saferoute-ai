import base64
import binascii
from datetime import datetime, timezone
from uuid import UUID

from dotenv import load_dotenv
from flask import Blueprint, jsonify, request
from postgrest.exceptions import APIError

from modules.n8n_notifier import (
    MIN_CONFIDENCE_THRESHOLD,
    build_alert_payload,
    classify_severity,
    save_snapshot_bytes,
    trigger_n8n_alert,
)
from modules.supabase_client import SupabaseConfigError, get_supabase, make_point_ewkt

load_dotenv()

accident_bp = Blueprint('accident', __name__, url_prefix='/api/v1/accident')

ACCIDENT_SELECT_COLUMNS = (
    'id, camera_id, address, city, latitude, longitude, '
    'confidence_score, severity_in_percentage, severity, '
    'image_url, video_url, dispatch_status, detected_at'
)


def _serialize_accident(row: dict) -> dict:
    """Map Supabase snake_case columns to the JSON shape expected by client/."""
    severity_pct = row.get('severity_in_percentage')
    return {
        'id': str(row['id']),
        'address': row['address'],
        'city': row.get('city'),
        'latitude': row['latitude'],
        'longitude': row['longitude'],
        'severityInPercentage': float(severity_pct) if severity_pct is not None else None,
        'severity': row['severity'],
        'date': row['detected_at'],
        'image_url': row.get('image_url'),
    }


def _parse_float(value, field_name: str, min_val: float, max_val: float) -> float:
    parsed = float(value)
    if not (min_val <= parsed <= max_val):
        raise ValueError(f'{field_name} must be between {min_val} and {max_val}.')
    return parsed


# Create route
@accident_bp.route('/create', methods=['POST'])
def create_accident():
    accident_data = request.get_json(silent=True) or {}

    try:
        address = accident_data['address']
        latitude = _parse_float(accident_data['latitude'], 'latitude', -90.0, 90.0)
        longitude = _parse_float(accident_data['longitude'], 'longitude', -180.0, 180.0)
        severity_pct = _parse_float(
            accident_data['severityInPercentage'],
            'severityInPercentage',
            0.0,
            100.0,
        )
    except (KeyError, TypeError, ValueError) as exc:
        return jsonify({
            'status': 'error',
            'message': f'Invalid accident payload: {exc}',
        }), 400

    confidence_raw = accident_data.get('confidence_score', accident_data.get('confidence'))
    if confidence_raw is not None:
        try:
            confidence_score = _parse_float(confidence_raw, 'confidence_score', 0.0, 1.0)
        except (TypeError, ValueError) as exc:
            return jsonify({'status': 'error', 'message': str(exc)}), 400
    else:
        confidence_score = round(severity_pct / 100.0, 4)

    # Ignore low-confidence detections (< 50%) to avoid false alerts.
    if confidence_score < MIN_CONFIDENCE_THRESHOLD:
        print(
            f'[accident] Ignored low-confidence detection '
            f'(confidence={confidence_score:.2f} < {MIN_CONFIDENCE_THRESHOLD:.2f})',
            flush=True,
        )
        return jsonify({
            'status': 'ignored',
            'message': f'Confidence {confidence_score:.2f} is below threshold ({MIN_CONFIDENCE_THRESHOLD:.2f}); alert skipped.',
            'image_url': '',
        }), 200

    severity = classify_severity(confidence_score, accident_data.get('severity'))

    frame_base64 = (accident_data.get('frame') or '').strip()
    if ',' in frame_base64 and frame_base64.startswith('data:'):
        frame_base64 = frame_base64.split(',', 1)[1]

    image_url = ''
    if frame_base64:
        try:
            frame_bytes = base64.b64decode(frame_base64, validate=True)
        except (binascii.Error, ValueError) as exc:
            return jsonify({
                'status': 'error',
                'message': f'Invalid base64 image frame: {exc}',
            }), 400

        try:
            image_url = save_snapshot_bytes(
                frame_bytes, base_url=request.host_url.rstrip('/')
            )
        except OSError as exc:
            print(f'Error saving accident snapshot locally: {exc}', flush=True)
            return jsonify({
                'status': 'error',
                'message': f'Failed to save snapshot locally: {exc}',
            }), 500

    detected_at = datetime.now(timezone.utc).isoformat()
    record = {
        'address': address,
        'city': accident_data.get('city'),
        'latitude': latitude,
        'longitude': longitude,
        'location': make_point_ewkt(latitude, longitude),
        'confidence_score': confidence_score,
        'severity_in_percentage': severity_pct,
        'severity': severity,
        'image_url': image_url,
        'video_url': accident_data.get('video_url'),
        'dispatch_status': accident_data.get('dispatch_status', 'pending'),
        'detected_at': detected_at,
    }

    raw_camera_id = accident_data.get('camera_id')
    if raw_camera_id is not None:
        try:
            record['camera_id'] = str(UUID(str(raw_camera_id)))
        except ValueError:
            return jsonify({'status': 'error', 'message': 'Invalid camera_id UUID.'}), 400

    try:
        supabase = get_supabase()
        supabase.table('accidents').insert(record).execute()
    except SupabaseConfigError as exc:
        return jsonify({'status': 'error', 'message': str(exc)}), 503
    except APIError as exc:
        return jsonify({'status': 'error', 'message': f'Database error: {exc.message}'}), 500

    # Trigger parallel emergency dispatch via n8n (with 60s per-camera cooldown).
    # Failures are logged inside trigger_n8n_alert and never roll back DB logging.
    alert_payload = build_alert_payload(
        camera_id=record.get('camera_id'),
        latitude=latitude,
        longitude=longitude,
        confidence=confidence_score,
        severity=severity,
        timestamp=detected_at,
        image_url=image_url,
    )
    trigger_n8n_alert(alert_payload)

    return jsonify({
        'status': 'success',
        'message': 'Accident data saved successfully.',
        'image_url': image_url,
    }), 201


# List Route
@accident_bp.route('/all', methods=['GET'])
def get_all_accidents():
    try:
        supabase = get_supabase()
        response = (
            supabase.table('accidents')
            .select(ACCIDENT_SELECT_COLUMNS)
            .order('detected_at', desc=True)
            .execute()
        )
    except SupabaseConfigError as exc:
        return jsonify({'status': 'error', 'message': str(exc)}), 503
    except APIError as exc:
        return jsonify({'status': 'error', 'message': f'Database error: {exc.message}'}), 500

    return jsonify({
        'status': 'success',
        'datas': [_serialize_accident(row) for row in (response.data or [])],
    })


# Individual Accident Route
@accident_bp.route('/<accidentId>', methods=['GET'])
def get_single_accident(accidentId):
    try:
        accident_uuid = str(UUID(accidentId))
    except ValueError:
        return jsonify({
            'status': 'error',
            'message': 'Accident not found',
        }), 404

    try:
        supabase = get_supabase()
        response = (
            supabase.table('accidents')
            .select(ACCIDENT_SELECT_COLUMNS)
            .eq('id', accident_uuid)
            .limit(1)
            .execute()
        )
    except SupabaseConfigError as exc:
        return jsonify({'status': 'error', 'message': str(exc)}), 503
    except APIError as exc:
        return jsonify({'status': 'error', 'message': f'Database error: {exc.message}'}), 500

    if response.data:
        return jsonify({
            'status': 'success',
            'data': _serialize_accident(response.data[0]),
        })

    return jsonify({
        'status': 'error',
        'message': 'Accident not found',
    }), 404
