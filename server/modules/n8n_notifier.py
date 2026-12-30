import json
import logging
import os
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple
from uuid import UUID, uuid4

import requests
from dotenv import load_dotenv
from postgrest.exceptions import APIError

from modules.supabase_client import SupabaseConfigError, get_supabase, make_point_ewkt

ENV_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".env"))
load_dotenv(dotenv_path=ENV_PATH, override=True)

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 10
MIN_CONFIDENCE_THRESHOLD = 0.35
DEFAULT_COOLDOWN_SECONDS = 60

DEFAULT_CAMERA_ID = "CAM-DVG-01"
DEFAULT_LATITUDE = 14.4644
DEFAULT_LONGITUDE = 75.9218
DEFAULT_ADDRESS = "NH-48 Bypass, Davangere, Karnataka"
DEFAULT_CITY = "Davangere"

UPLOADS_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "static", "uploads")
)

_cooldown_lock = threading.Lock()
_last_alert_by_camera: Dict[str, float] = {}

_latest_lock = threading.Lock()
_latest_detection: Optional[Dict[str, Any]] = None
_latest_by_video: Dict[str, Dict[str, Any]] = {}


def classify_severity(
    confidence: float, existing_severity: Optional[str] = None
) -> str:
    """Keep an existing severity label if provided; otherwise derive from confidence."""
    if existing_severity and str(existing_severity).strip():
        return str(existing_severity).strip()
    if confidence >= 0.80:
        return "High"
    if confidence >= 0.65:
        return "Moderate"
    if confidence >= MIN_CONFIDENCE_THRESHOLD:
        return "Low"
    return "Ignored"


def build_google_maps_link(latitude: float, longitude: float) -> str:
    """Build a Google Maps pin link for the given GPS coordinates."""
    return f"https://www.google.com/maps?q={latitude},{longitude}"


def build_alert_payload(
    *,
    latitude: float,
    longitude: float,
    confidence: Optional[float] = None,
    severity: Optional[str] = None,
    timestamp: Optional[str] = None,
    image_url: Optional[str] = None,
    camera_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Build the standardized JSON payload expected by the n8n webhook."""
    conf_val = float(confidence) if confidence is not None else None
    resolved_severity = (
        classify_severity(conf_val, severity)
        if conf_val is not None
        else (str(severity).strip() if severity else "Unknown")
    )
    return {
        "camera_id": str(camera_id) if camera_id else DEFAULT_CAMERA_ID,
        "latitude": float(latitude),
        "longitude": float(longitude),
        "confidence": round(conf_val, 4) if conf_val is not None else None,
        "severity": resolved_severity,
        "timestamp": timestamp or datetime.now(timezone.utc).isoformat(),
        "image_url": image_url or "",
        "maps_link": build_google_maps_link(float(latitude), float(longitude)),
    }


def _claim_cooldown_slot(
    camera_id: str, cooldown_seconds: float = DEFAULT_COOLDOWN_SECONDS
) -> bool:
    """Return True and record timestamp if camera is not in cooldown; else False."""
    key = (camera_id or DEFAULT_CAMERA_ID).strip()
    now = time.monotonic()
    with _cooldown_lock:
        last_sent = _last_alert_by_camera.get(key)
        if last_sent is not None and (now - last_sent) < cooldown_seconds:
            remaining = cooldown_seconds - (now - last_sent)
            print(
                f"[n8n] Cooldown active for {key} ({remaining:.1f}s remaining); skipping duplicate alert.",
                flush=True,
            )
            return False
        _last_alert_by_camera[key] = now
        return True


def reset_cooldowns() -> None:
    """Clear in-memory cooldown and latest-detection state (used by tests)."""
    global _latest_detection
    with _cooldown_lock:
        _last_alert_by_camera.clear()
    with _latest_lock:
        _latest_detection = None
        _latest_by_video.clear()


def get_latest_detection(video_path: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Return the latest validated detection overall or for a specific video filename."""
    with _latest_lock:
        if video_path:
            item = _latest_by_video.get(video_path)
            return dict(item) if item else None
        return dict(_latest_detection) if _latest_detection else None


def _store_latest_detection(
    metadata: Dict[str, Any], video_path: Optional[str] = None
) -> None:
    global _latest_detection
    with _latest_lock:
        _latest_detection = dict(metadata)
        if video_path:
            _latest_by_video[video_path] = dict(metadata)


def save_snapshot_bytes(
    frame_bytes: bytes, base_url: str = "http://127.0.0.1:8080"
) -> str:
    """Persist JPEG/image bytes to server/static/uploads/ and return a local URL."""
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    filename = (
        f"accident_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"
        f"_{uuid4().hex[:8]}.jpg"
    )
    file_path = os.path.join(UPLOADS_DIR, filename)
    with open(file_path, "wb") as f:
        f.write(frame_bytes)
    return f"{base_url.rstrip('/')}/static/uploads/{filename}"


def trigger_n8n_alert_with_status(
    payload: Dict[str, Any],
    timeout: float = DEFAULT_TIMEOUT_SECONDS,
    cooldown_seconds: float = DEFAULT_COOLDOWN_SECONDS,
    enforce_cooldown: bool = True,
) -> Tuple[bool, Optional[int], str]:
    """POST an alert to N8N_WEBHOOK_URL and return (delivered, status_code, response_text)."""
    load_dotenv(dotenv_path=ENV_PATH, override=True)

    confidence = payload.get("confidence")
    if confidence is not None and float(confidence) < MIN_CONFIDENCE_THRESHOLD:
        msg = (
            f"Ignored detection (confidence={float(confidence):.2f} < "
            f"{MIN_CONFIDENCE_THRESHOLD:.2f}); no alert sent."
        )
        print(f"[n8n] {msg}", flush=True)
        return False, None, msg

    camera_key = str(payload.get("camera_id") or DEFAULT_CAMERA_ID)
    if enforce_cooldown and not _claim_cooldown_slot(camera_key, cooldown_seconds):
        return False, None, f"Skipped due to cooldown for {camera_key}"

    webhook_url = (os.getenv("N8N_WEBHOOK_URL") or "").strip().strip('"').strip("'").rstrip("/")
    if not webhook_url:
        msg = "N8N_WEBHOOK_URL is not configured; skipping alert dispatch."
        print(f"[n8n] {msg}", flush=True)
        return False, None, msg

    print(f"[n8n] Sending POST to URL: {webhook_url}", flush=True)
    print(f"[n8n] Payload JSON: {json.dumps(payload)}", flush=True)

    try:
        response = requests.post(
            webhook_url,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=timeout,
        )
        resp_text = (response.text or "").strip()
        delivered = 200 <= response.status_code < 300
        print(
            f"[n8n] Response status={response.status_code} delivered={delivered} "
            f"body={resp_text[:500]}",
            flush=True,
        )
        if delivered:
            logger.info("n8n alert dispatched (status=%s).", response.status_code)
            return True, response.status_code, resp_text[:500]
        logger.error(
            "n8n webhook returned non-2xx status %s: %s",
            response.status_code,
            resp_text[:300],
        )
        return False, response.status_code, resp_text[:500]
    except requests.exceptions.Timeout:
        msg = f"Webhook request timed out after {timeout}s."
        print(f"[n8n] {msg}", flush=True)
        logger.error("n8n webhook request timed out after %ss.", timeout)
        return False, None, msg
    except requests.exceptions.RequestException as exc:
        msg = f"Webhook request failed: {exc}"
        print(f"[n8n] {msg}", flush=True)
        logger.error("Failed to trigger n8n webhook: %s", exc)
        return False, None, msg


def trigger_n8n_alert(
    payload: Dict[str, Any],
    timeout: float = DEFAULT_TIMEOUT_SECONDS,
    cooldown_seconds: float = DEFAULT_COOLDOWN_SECONDS,
    enforce_cooldown: bool = True,
) -> bool:
    """Backward-compatible wrapper returning True when n8n responds with 2xx."""
    delivered, _, _ = trigger_n8n_alert_with_status(
        payload,
        timeout=timeout,
        cooldown_seconds=cooldown_seconds,
        enforce_cooldown=enforce_cooldown,
    )
    return delivered


def record_and_dispatch_detection(
    *,
    confidence: float,
    frame_bytes: Optional[bytes] = None,
    base_url: str = "http://127.0.0.1:8080",
    camera_id: Optional[str] = None,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    address: Optional[str] = None,
    city: Optional[str] = None,
    severity: Optional[str] = None,
    video_url: Optional[str] = None,
    video_path: Optional[str] = None,
) -> Dict[str, Any]:
    """Validate confidence & cooldown, save snapshot + Supabase row, and trigger n8n."""
    cam_label = str(camera_id).strip() if camera_id else DEFAULT_CAMERA_ID
    cooldown_key = f"{cam_label}:{video_path}" if video_path else cam_label

    if confidence < MIN_CONFIDENCE_THRESHOLD:
        print(
            f"[detect] Ignored detection below threshold "
            f"(camera={cam_label}, confidence={confidence:.2f})",
            flush=True,
        )
        return {"status": "ignored", "reason": "below_threshold", "dispatched": False}

    if not _claim_cooldown_slot(cooldown_key, DEFAULT_COOLDOWN_SECONDS):
        return {"status": "skipped", "reason": "cooldown", "dispatched": False}

    lat = float(latitude) if latitude is not None else DEFAULT_LATITUDE
    lon = float(longitude) if longitude is not None else DEFAULT_LONGITUDE
    resolved_address = address or DEFAULT_ADDRESS
    resolved_city = city or DEFAULT_CITY
    resolved_severity = classify_severity(confidence, severity)
    detected_at = datetime.now(timezone.utc).isoformat()

    image_url = ""
    if frame_bytes:
        try:
            image_url = save_snapshot_bytes(frame_bytes, base_url=base_url)
        except OSError as exc:
            print(f"[detect] Failed to save snapshot locally: {exc}", flush=True)

    # Only store camera_id in the UUID FK column if it's a valid UUID.
    db_camera_id = None
    if camera_id:
        try:
            db_camera_id = str(UUID(str(camera_id)))
        except ValueError:
            db_camera_id = None

    record = {
        "camera_id": db_camera_id,
        "address": resolved_address,
        "city": resolved_city,
        "latitude": lat,
        "longitude": lon,
        "location": make_point_ewkt(lat, lon),
        "confidence_score": round(min(1.0, max(0.0, confidence)), 4),
        "severity_in_percentage": round(min(100.0, max(0.0, confidence * 100.0)), 2),
        "severity": resolved_severity,
        "image_url": image_url,
        "video_url": video_url,
        "dispatch_status": "pending",
        "detected_at": detected_at,
    }

    accident_id = ""
    supabase_saved = False
    try:
        supabase = get_supabase()
        db_res = supabase.table("accidents").insert(record).execute()
        supabase_saved = True
        if db_res.data and isinstance(db_res.data, list) and db_res.data[0].get("id"):
            accident_id = str(db_res.data[0]["id"])
        print(
            f"[supabase] Saved accident (id={accident_id or 'ok'}, camera={cam_label}, "
            f"severity={resolved_severity}, confidence={confidence:.2f})",
            flush=True,
        )
    except (SupabaseConfigError, APIError) as exc:
        print(f"[supabase] Could not save detection: {exc}", flush=True)

    payload = build_alert_payload(
        camera_id=cam_label,
        latitude=lat,
        longitude=lon,
        confidence=confidence,
        severity=resolved_severity,
        timestamp=detected_at,
        image_url=image_url,
    )
    delivered, status_code, response_text = trigger_n8n_alert_with_status(
        payload, enforce_cooldown=False
    )

    metadata = {
        "id": accident_id,
        "camera_id": cam_label,
        "address": resolved_address,
        "city": resolved_city,
        "latitude": lat,
        "longitude": lon,
        "confidence": payload["confidence"],
        "confidence_pct": round(float(confidence) * 100.0, 1),
        "severity": resolved_severity,
        "timestamp": detected_at,
        "image_url": image_url,
        "maps_link": payload["maps_link"],
        "supabase_saved": supabase_saved,
        "n8n_dispatched": delivered,
        "n8n_delivered": delivered,
        "n8n_status_code": status_code,
        "n8n_response": response_text,
        "video_path": video_path or "",
    }
    _store_latest_detection(metadata, video_path=video_path)

    return {
        "status": "dispatched" if delivered else "logged",
        "severity": resolved_severity,
        "image_url": image_url,
        "dispatched": delivered,
        "n8n_delivered": delivered,
        "n8n_status_code": status_code,
        "n8n_response": response_text,
        "detection": metadata,
    }
