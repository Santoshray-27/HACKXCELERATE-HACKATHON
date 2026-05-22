"""
CrisisAI Authority Incident Router
Endpoints for the React dashboard (authority side).

Contracts touched:
  - incident_schema.json   → GET  /api/v1/incidents
  - query_request.json     → POST /api/v1/query
  - query_response.json    → POST /api/v1/query  (response)
  - PATCH /api/v1/incidents/{id}
"""

import logging
import os
from datetime import datetime, timezone
from typing import Optional, Any
from pathlib import Path

import firebase_admin
from firebase_admin import credentials, firestore
from fastapi import APIRouter, HTTPException, Query, Request

from backend.app.models.incident_models import (
    Incident,
    IncidentListResponse,
    IncidentLocation,
    IncidentPatchRequest,
    IncidentPatchResponse,
    QueryRequest,
    QueryResponse,
)
from backend.app.services.chroma_client import ChromaClient
from backend.app.services.gemini_client import AIOrchestrator

logger = logging.getLogger("crisisai.incident_router")

router = APIRouter(
    prefix="/api/v1",
    tags=["incidents"],
)

# ---------------------------------------------------------------------------
# Firebase / Firestore Initialization
# ---------------------------------------------------------------------------

_firestore_db = None

def get_firestore_db():
    """
    Initializes Firebase and returns a Firestore client.
    Handles re-initialization safely.
    """
    global _firestore_db
    if _firestore_db is None:
        try:
            if not firebase_admin._apps:
                # Resolve path to service account
                ROOT_DIR = Path(__file__).resolve().parents[3]
                sa_path = os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH", "./firebase_service_account.json")
                if not os.path.isabs(sa_path):
                    sa_full_path = str(ROOT_DIR / sa_path)
                else:
                    sa_full_path = sa_path
                
                if not os.path.exists(sa_full_path):
                    logger.warning(f"Firestore service account not found at {sa_full_path}. Using MockFirestore.")
                    from backend.app.services.mock_firestore import MockFirestore
                    _firestore_db = MockFirestore()
                    return _firestore_db

                cred = credentials.Certificate(sa_full_path)
                firebase_admin.initialize_app(cred)
                logger.info("Firebase Admin initialized successfully.")
            
            _firestore_db = firestore.client()
        except Exception as e:
            logger.error(f"Failed to initialize Firestore: {e}. Falling back to MockFirestore.")
            from backend.app.services.mock_firestore import MockFirestore
            _firestore_db = MockFirestore()
            
    return _firestore_db

# ---------------------------------------------------------------------------
# Lazy singletons
# ---------------------------------------------------------------------------

_chroma: Optional[ChromaClient] = None
_gemini: Optional[AIOrchestrator] = None


def get_chroma() -> ChromaClient:
    global _chroma
    if _chroma is None:
        logger.info("Lazily initializing ChromaClient...")
        _chroma = ChromaClient()
    return _chroma


def get_gemini() -> AIOrchestrator:
    global _gemini
    if _gemini is None:
        logger.info("Lazily initializing AIOrchestrator for query endpoint...")
        _gemini = AIOrchestrator()
    return _gemini


# ---------------------------------------------------------------------------
# GET /api/v1/incidents
# ---------------------------------------------------------------------------

@router.get("/incidents", response_model=IncidentListResponse)
async def list_incidents(
    severity: Optional[str] = Query(None, description="Filter by severity: LOW | MEDIUM | HIGH | CRITICAL"),
    type: Optional[str] = Query(None, description="Filter by crisis type"),
    area: Optional[str] = Query(None, description="Filter by area name"),
    status: Optional[str] = Query(None, description="Filter by status: open | responded | resolved"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    """
    Returns a list of incidents from Firestore.
    """
    logger.info(f"GET /incidents severity={severity} type={type} area={area} status={status}")

    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
        
    query = db.collection("incidents")
    
    if severity: query = query.where("severity", "==", severity.upper())
    if type and type.lower() != "all": query = query.where("type", "==", type.lower())
    if status: query = query.where("status", "==", status.lower())
    
    # Exclude deleted incidents by default
    if not status:
        # Simplest way to exclude 'deleted' without complex inequality queries 
        # is to fetch all and filter in memory, or just trust the active status filters
        pass

    docs = query.stream()
    
    incidents = []
    for doc in docs:
        data = doc.to_dict()
        if not data: continue
        
        # Soft-delete filter (in memory if query didn't catch it)
        if not status and data.get("status") == "deleted":
            continue
            
        # Area filter (in memory due to firestore limitations with text search)
        if area and area.lower() not in str(data.get("location", {}).get("area_name", "")).lower():
            continue
            
        data["id"] = doc.id
        try:
            incidents.append(Incident(**data))
        except Exception as e:
            logger.warning(f"Skipping malformed incident doc {doc.id}: {e}")

    # Sort by classified_at descending (newest first)
    incidents.sort(key=lambda x: getattr(x, 'classified_at', ''), reverse=True)
    
    # Pagination
    paginated = incidents[offset:offset+limit]

    high_count = sum(1 for i in incidents if i.severity in ("HIGH", "CRITICAL"))

    return IncidentListResponse(
        incidents=paginated,
        total=len(incidents),
        high_severity_count=high_count,
    )


# ---------------------------------------------------------------------------
# POST /api/v1/query
# ---------------------------------------------------------------------------

@router.post("/query", response_model=QueryResponse)
async def authority_query(request: QueryRequest):
    """
    Authority chatbot with semantic search.
    """
    logger.info(f"POST /query question='{request.question[:60]}...'")

    chroma = get_chroma()
    search_filters = {}
    if request.filters:
        if request.filters.area: search_filters["area_name"] = request.filters.area
        if request.filters.type: search_filters["type"] = request.filters.type.lower()
        if request.filters.severity: search_filters["severity"] = request.filters.severity.upper()

    results = chroma.semantic_search(
        question=request.question,
        n_results=10,
        filters=search_filters or None,
    )
    supporting_ids = [r["id"] for r in results]
    data_freshness = datetime.now(timezone.utc).isoformat()

    # Build context summary
    context_lines = []
    for i, r in enumerate(results[:5], 1):
        loc = r.get("location", {})
        area = loc.get("area_name", "Unknown")
        context_lines.append(
            f"{i}. [{r.get('type','?').upper()} / {r.get('severity','?')}] {area} — {r.get('source_text','')[:120]}"
        )
    context_block = "\n".join(context_lines) if context_lines else "No matching incidents found."

    if request.use_grounding:
        prompt = (
            "You are CrisisAI Authority Assistant. Answer using ONLY the data below.\n\n"
            f"### INCIDENT DATA:\n{context_block}\n\n"
            f"### QUESTION:\n{request.question}\n\n"
            "Provide a direct answer and a recommended action."
        )
        try:
            gemini = get_gemini()
            llm_answer = gemini.generate(prompt)
        except Exception:
            llm_answer = f"Based on {len(results)} matching incidents:\n{context_block}"

        recommended = ""
        if "recommended" in llm_answer.lower():
            for p in llm_answer.split("\n"):
                if "recommend" in p.lower():
                    recommended = p.strip().lstrip("0123456789.-) ")
                    break
        
        return QueryResponse(
            answer=llm_answer,
            supporting_incidents=supporting_ids,
            recommended_action=recommended or f"Review {len(results)} incidents.",
            data_freshness=data_freshness,
        )
    else:
        return QueryResponse(
            answer=f"Found {len(results)} incident(s).\n\n{context_block}",
            supporting_incidents=supporting_ids,
            recommended_action=f"Review {len(results)} incidents.",
            data_freshness=data_freshness,
        )


# ---------------------------------------------------------------------------
# PATCH /api/v1/incidents/{id}
# ---------------------------------------------------------------------------

@router.patch("/incidents/{incident_id}")
async def patch_incident(incident_id: str, request: Request):
    """
    Updates status in Firestore and broadcasts via WebSocket.
    """
    try:
        body_data = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")

    status = body_data.get("status")
    authority_note = body_data.get("authority_note") or body_data.get("notes", "")

    if not status:
        raise HTTPException(status_code=400, detail="Field 'status' is required")

    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")

    doc_ref = db.collection("incidents").document(incident_id)
    doc = doc_ref.get()
    
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Incident not found in Firestore")
        
    data = doc.to_dict()
    updates = {"status": status}
    if authority_note:
        updates["authority_note"] = authority_note
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    doc_ref.update(updates)

    # If resolving/deleting, notify citizen (if they have session_id)
    session_id = data.get("session_id")
    citizen_notified = False
    if session_id and status in ("responded", "resolved", "deleted"):
        try:
            notification_ref = db.collection("notifications").document(session_id)
            notification_ref.set({
                "incident_id": incident_id,
                "status": status,
                "message": f"Update: {authority_note}" if authority_note else f"Your incident is marked as {status}.",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "read": False
            })
            citizen_notified = True
        except Exception as e:
            logger.warning(f"Failed to notify citizen {session_id}: {e}")

    try:
        from backend.app.services.websocket_manager import ws_manager
        import asyncio
        asyncio.create_task(ws_manager.broadcast("incident_updated", {"id": incident_id, **updates}))
    except Exception as e:
        logger.warning(f"Failed to broadcast update: {e}")

    return {
        "id": incident_id,
        "status": status,
        "updated": True,
        "firestore_updated": True,
        "citizen_notified": citizen_notified
    }
