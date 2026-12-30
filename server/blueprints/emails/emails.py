from flask import Blueprint, jsonify, request
from modules.n8n_notifier import build_alert_payload, trigger_n8n_alert

emails = Blueprint('emails', __name__, url_prefix='/api/v1/emails')


@emails.route('/send-email', methods=['POST'])
def send_email():
    """Forward manual alert requests to the n8n emergency dispatch webhook."""
    data = request.get_json(silent=True) or {}

    try:
        latitude = float(data['latitude'])
        longitude = float(data['longitude'])
    except (KeyError, TypeError, ValueError):
        return jsonify({
            'status': 'error',
            'message': 'Valid numeric latitude and longitude are required.',
        }), 400

    confidence = data.get('confidence')
    if confidence is not None:
        try:
            confidence = float(confidence)
        except (TypeError, ValueError):
            confidence = None

    payload = build_alert_payload(
        camera_id=data.get('camera_id'),
        latitude=latitude,
        longitude=longitude,
        confidence=confidence,
        severity=str(data.get('severity') or 'Unknown'),
        timestamp=data.get('timestamp'),
        image_url=data.get('image_url'),
    )
    dispatched = trigger_n8n_alert(payload)

    return jsonify({
        'message': (
            'Alert triggered via n8n webhook.'
            if dispatched
            else 'Alert could not be delivered to n8n webhook.'
        ),
        'dispatched': dispatched,
    }), 200
