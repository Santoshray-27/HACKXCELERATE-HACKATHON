from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class Shelter(BaseModel):
    id: Optional[str] = None
    name: str
    type: str  # flood, medical, general, relief
    latitude: float
    longitude: float
    address: str
    district: str
    state: str
    total_capacity: int
    current_occupancy: int
    available_capacity: Optional[int] = None
    contact_person: str
    contact_phone: str
    status: str = "pending" # pending, open, full, closed
    facilities: List[str] = []
    urgent_needs: List[str] = [] # E.g., "Water", "Blankets", "First Aid"
    updated_at: Optional[str] = None

class VolunteerTask(BaseModel):
    id: Optional[str] = None
    title: str
    description: str
    latitude: float
    longitude: float
    required_volunteers: int
    assigned_volunteers: List[str] = [] # list of volunteer uids
    status: str = "open" # open, in_progress, completed
    created_at: Optional[str] = None

class Volunteer(BaseModel):
    id: Optional[str] = None
    name: str
    phone: str
    email: str
    skills: List[str] = []
    district: str
    state: str
    latitude: float
    longitude: float
    status: str = "available" # available, assigned, active, offline
    assigned_incident_id: Optional[str] = None
    registered_at: Optional[str] = None
    updated_at: Optional[str] = None

class Alert(BaseModel):
    id: Optional[str] = None
    title: str
    message: str
    disaster_type: str
    severity: str # LOW, MEDIUM, HIGH, CRITICAL
    target_district: Optional[str] = None
    target_state: Optional[str] = None
    broadcast_by: str = "system"
    broadcast_at: Optional[str] = None
    is_active: bool = True
    languages: dict = {} # {"en": "...", "hi": "...", "hinglish": "..."}
