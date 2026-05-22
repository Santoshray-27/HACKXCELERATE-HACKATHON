import logging
import uuid
from typing import List, Optional
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query
from backend.app.models.ps4_models import VolunteerTask, Volunteer
from backend.app.routers.incident_router import get_firestore_db
from backend.app.routers.shelter_router import haversine

logger = logging.getLogger("crisisai.volunteer_router")

router = APIRouter(
    prefix="/api/v1/volunteers",
    tags=["volunteers"],
)

@router.post("/tasks/dispatch", response_model=VolunteerTask)
async def dispatch_task(task: VolunteerTask):
    """Authority creates a geofenced micro-task."""
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    task_id = str(uuid.uuid4())
    task.id = task_id
    task.created_at = datetime.now(timezone.utc).isoformat()
    task.status = "open"
    
    db.collection("tasks").document(task_id).set(task.dict(exclude_none=True))
    
    # Broadcast to websocket if needed
    try:
        from backend.app.services.websocket_manager import ws_manager
        import asyncio
        asyncio.create_task(ws_manager.broadcast("new_task", task.dict()))
    except Exception as e:
        logger.warning(f"Failed to broadcast task: {e}")
        
    return task

@router.get("/tasks/nearby", response_model=List[VolunteerTask])
async def get_nearby_tasks(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(2.0)
):
    """Mobile app fetches nearby active tasks."""
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
        
    # Get only open tasks
    docs = db.collection("tasks").where("status", "in", ["open", "in_progress"]).stream()
    
    nearby_tasks = []
    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        
        t_lat = data.get("latitude")
        t_lng = data.get("longitude")
        if t_lat is None or t_lng is None:
            continue
            
        dist = haversine(lat, lng, t_lat, t_lng)
        if dist <= radius_km:
            nearby_tasks.append((dist, VolunteerTask(**data)))
            
    nearby_tasks.sort(key=lambda x: x[0])
    return [t[1] for t in nearby_tasks]

@router.patch("/tasks/{task_id}")
async def accept_complete_task(task_id: str, action: str = Query(...), volunteer_id: str = Query(...)):
    """Volunteer accepts or completes a task. Action: 'accept' or 'complete'."""
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
        
    doc_ref = db.collection("tasks").document(task_id)
    doc = doc_ref.get()
    
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Task not found")
        
    data = doc.to_dict()
    assigned = data.get("assigned_volunteers", [])
    current_status = data.get("status", "open")
    
    if action == "accept":
        if volunteer_id not in assigned:
            assigned.append(volunteer_id)
        # If enough volunteers, change to in_progress
        if len(assigned) >= data.get("required_volunteers", 1):
            new_status = "in_progress"
        else:
            new_status = current_status
            
        doc_ref.update({
            "assigned_volunteers": assigned,
            "status": new_status,
            "updated_at": datetime.now(timezone.utc).isoformat()
        })
        
    elif action == "complete":
        doc_ref.update({
            "status": "completed",
            "updated_at": datetime.now(timezone.utc).isoformat()
        })
    else:
        raise HTTPException(status_code=400, detail="Invalid action")
        
    updated = doc_ref.get().to_dict()
    updated["id"] = task_id
    return VolunteerTask(**updated)

@router.post("", response_model=Volunteer)
async def register_volunteer(volunteer: Volunteer):
    """Register a new volunteer or update their location/status."""
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    if not volunteer.id:
        volunteer.id = str(uuid.uuid4())
    
    volunteer.registered_at = datetime.now(timezone.utc).isoformat()
    volunteer.updated_at = datetime.now(timezone.utc).isoformat()
    
    db.collection("volunteers").document(volunteer.id).set(volunteer.dict(exclude_none=True))
    return volunteer

@router.delete("/{volunteer_id}")
async def deregister_volunteer(volunteer_id: str):
    """Deregister a volunteer."""
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    db.collection("volunteers").document(volunteer_id).delete()
    return {"status": "success"}

@router.get("", response_model=List[Volunteer])
async def list_volunteers():
    """Retrieve all volunteers for the authority side."""
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    docs = db.collection("volunteers").stream()
    volunteers = []
    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        volunteers.append(Volunteer(**data))
    return volunteers

@router.get("/nearby_tasks", response_model=List[VolunteerTask])
async def get_nearby_tasks_alias(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(2.0)
):
    """Alias endpoint hitting /tasks/nearby."""
    return await get_nearby_tasks(lat, lng, radius_km)

@router.patch("/{volunteer_id}/assign", response_model=Volunteer)
async def assign_volunteer_to_incident(volunteer_id: str, incident_id: str = Query(...)):
    """Assign a volunteer to an active incident."""
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
        
    doc_ref = db.collection("volunteers").document(volunteer_id)
    doc = doc_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Volunteer not found")
        
    doc_ref.update({
        "status": "assigned",
        "assigned_incident_id": incident_id,
        "updated_at": datetime.now(timezone.utc).isoformat()
    })
    
    updated = doc_ref.get().to_dict()
    updated["id"] = volunteer_id
    return Volunteer(**updated)
