import logging
import uuid
from typing import List, Optional
from datetime import datetime, timezone
import math
import httpx
import asyncio

from fastapi import APIRouter, HTTPException, Query
from backend.app.models.ps4_models import Shelter
from backend.app.routers.incident_router import get_firestore_db

logger = logging.getLogger("crisisai.shelter_router")

router = APIRouter(
    prefix="/api/v1",
    tags=["shelters"],
)

def haversine(lat1, lon1, lat2, lon2):
    R = 6371.0 # Earth radius in km
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c

@router.get("/shelters", response_model=List[Shelter])
async def list_shelters(status: Optional[str] = Query(None, description="Filter by status (pending, open, closed)")):
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    query = db.collection("shelters")
    if status:
        query = query.where("status", "==", status.lower())
    
    docs = query.stream()
    shelters = []
    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        shelters.append(Shelter(**data))
    return shelters

@router.post("/shelters", response_model=Shelter)
async def create_shelter(shelter: Shelter):
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    shelter_id = shelter.id or str(uuid.uuid4())
    shelter.id = shelter_id
    shelter.updated_at = datetime.now(timezone.utc).isoformat()
    shelter.available_capacity = shelter.total_capacity - shelter.current_occupancy
    
    db.collection("shelters").document(shelter_id).set(shelter.dict(exclude_none=True))
    return shelter

@router.patch("/shelters/{shelter_id}", response_model=Shelter)
async def update_shelter(shelter_id: str, updates: dict):
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    doc_ref = db.collection("shelters").document(shelter_id)
    doc = doc_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Shelter not found")
    
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    # Handle capacity recalculation
    current_data = doc.to_dict()
    new_total = updates.get("total_capacity", current_data.get("total_capacity", 0))
    new_occ = updates.get("current_occupancy", current_data.get("current_occupancy", 0))
    updates["available_capacity"] = new_total - new_occ

    doc_ref.update(updates)
    
    # Return updated
    updated_doc = doc_ref.get().to_dict()
    updated_doc["id"] = shelter_id
    return Shelter(**updated_doc)

@router.patch("/shelters/{shelter_id}/inventory", response_model=Shelter)
async def update_shelter_inventory(shelter_id: str, payload: dict):
    """Special endpoint for operators to quickly update occupancy and urgent needs."""
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    doc_ref = db.collection("shelters").document(shelter_id)
    doc = doc_ref.get()
    if not doc.exists:
        raise HTTPException(status_code=404, detail="Shelter not found")
        
    updates = {"updated_at": datetime.now(timezone.utc).isoformat()}
    current_data = doc.to_dict()
    
    if "current_occupancy" in payload:
        new_occ = payload["current_occupancy"]
        total = current_data.get("total_capacity", 0)
        updates["current_occupancy"] = new_occ
        updates["available_capacity"] = max(0, total - new_occ)
        
    if "urgent_needs" in payload:
        updates["urgent_needs"] = payload["urgent_needs"]
        
    doc_ref.update(updates)
    
    updated_doc = doc_ref.get().to_dict()
    updated_doc["id"] = shelter_id
    return Shelter(**updated_doc)

@router.get("/shelters/nearby", response_model=List[Shelter])
async def get_nearby_shelters(
    lat: float = Query(...), 
    lng: float = Query(...), 
    radius_km: float = Query(15.0)
):
    db = get_firestore_db()
    if not db:
        raise HTTPException(status_code=500, detail="Firestore not initialized")
    
    docs = db.collection("shelters").where("status", "==", "open").stream()
    nearby = []
    
    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        s_lat = data.get("latitude")
        s_lng = data.get("longitude")
        
        if s_lat is None or s_lng is None:
            continue
            
        dist = haversine(lat, lng, s_lat, s_lng)
        if dist <= radius_km:
            shelter_obj = Shelter(**data)
            nearby.append((dist, shelter_obj))
            
    # Approach 1: Overpass API (OpenStreetMap) Dynamic Fetching
    # We will look for schools, hospitals, and community centres within the radius
    radius_meters = int(radius_km * 1000)
    overpass_query = f"""
    [out:json][timeout:10];
    (
      node["amenity"~"school|hospital|community_centre"](around:{radius_meters},{lat},{lng});
    );
    out body;
    """
    
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": overpass_query},
                timeout=15.0
            )
            if resp.status_code == 200:
                osm_data = resp.json()
                for element in osm_data.get("elements", []):
                    # Filter out ones without names
                    tags = element.get("tags", {})
                    name = tags.get("name")
                    if not name:
                        continue
                        
                    o_lat = element.get("lat")
                    o_lon = element.get("lon")
                    amenity_type = tags.get("amenity", "facility")
                    
                    dist = haversine(lat, lng, o_lat, o_lon)
                    if dist <= radius_km:
                        # Map to our Shelter Pydantic Model
                        dynamic_shelter = Shelter(
                            id=f"osm_{element['id']}",
                            name=f"{name} (Public {amenity_type.capitalize()})",
                            type="public_facility",
                            latitude=o_lat,
                            longitude=o_lon,
                            address=tags.get("addr:full", "Local Area"),
                            district="Local",
                            state="State",
                            total_capacity=100, # Mocked generic capacity
                            current_occupancy=0,
                            available_capacity=100,
                            contact_person="Local Admin",
                            contact_phone="112",
                            status="open",
                            facilities=[amenity_type],
                            updated_at=datetime.now(timezone.utc).isoformat()
                        )
                        nearby.append((dist, dynamic_shelter))
    except Exception as e:
        logger.warning(f"Overpass API fetch failed: {e}")

    # Sort by distance
    nearby.sort(key=lambda x: x[0])
    return [s[1] for s in nearby]
