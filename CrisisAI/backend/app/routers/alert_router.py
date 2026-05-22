import logging
import uuid
import json
from typing import List, Optional
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from backend.app.models.ps4_models import Alert
from backend.app.routers.incident_router import get_firestore_db, get_gemini
from backend.app.services.websocket_manager import broadcast_status_update

logger = logging.getLogger("crisisai.alert_router")

router = APIRouter(
    prefix="/api/v1",
    tags=["alerts"],
)

@router.get("/alerts/active", response_model=List[Alert])
async def get_active_alerts():
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    docs = db.collection("alerts").where("is_active", "==", True).stream()
    alerts = []
    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        alerts.append(Alert(**data))
    return alerts

@router.post("/alerts/broadcast", response_model=Alert)
async def broadcast_alert(alert: Alert):
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    # Generate Multilingual translations via Gemini
    try:
        gemini = get_gemini()
        prompt = f"""
        Translate the following emergency alert message into Hindi and Hinglish.
        Original Message: "{alert.message}"
        
        Output EXACTLY this JSON format and nothing else:
        {{
            "hi": "<hindi translation>",
            "hinglish": "<hinglish translation>"
        }}
        """
        response_text = gemini.generate(prompt, json_mode=True)
        # basic cleanup
        clean_json = response_text.replace("```json", "").replace("```", "").strip()
        translations = json.loads(clean_json)
        
        alert.languages = {
            "en": alert.message,
            "hi": translations.get("hi", alert.message),
            "hinglish": translations.get("hinglish", alert.message)
        }
    except Exception as e:
        logger.error(f"Failed to generate multilingual alert: {e}")
        # Fallback to just english
        alert.languages = {"en": alert.message}

    alert_id = alert.id or str(uuid.uuid4())
    alert.id = alert_id
    alert.broadcast_at = datetime.now(timezone.utc).isoformat()
    alert.is_active = True
    
    # Save to Firestore
    db.collection("alerts").document(alert_id).set(alert.dict(exclude_none=True))
    
    # Push via websocket 
    try:
        from backend.app.services.websocket_manager import ws_manager
        await ws_manager.broadcast("new_alert", alert.dict())
    except Exception as e:
        logger.warning(f"Failed to broadcast over WebSocket: {e}")

    return alert

@router.delete("/alerts/{alert_id}")
async def deactivate_alert(alert_id: str):
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
        
    doc_ref = db.collection("alerts").document(alert_id)
    doc = doc_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Alert not found")
        
    doc_ref.update({"is_active": False})
    return {"status": "deactivated"}
