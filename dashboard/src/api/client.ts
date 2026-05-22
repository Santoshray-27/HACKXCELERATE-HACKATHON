import axios from 'axios'

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type IncidentStatus = 'open' | 'responded' | 'resolved'

export interface IncidentLocation {
  lat: number
  lng: number
  area_name: string
}

export interface CitizenProfileInfo {
  name: string
  phone: string
  email: string
  address: string
}

export interface VolunteerTask {
  id: string
  title: string
  description: string
  latitude: number
  longitude: number
  required_volunteers: number
  assigned_volunteers: string[]
  status: string
  created_at: string
}

export interface Shelter {
  id: string
  name: string
  type: string
  latitude: number
  longitude: number
  address: string
  district: string
  state: string
  total_capacity: number
  current_occupancy: number
  available_capacity: number
  contact_person: string
  contact_phone: string
  status: string
  facilities: string[]
  urgent_needs: string[]
  updated_at?: string
}
export interface Incident {
  id: string
  type: string
  severity: Severity
  location: IncidentLocation
  citizen_profile?: CitizenProfileInfo
  source_text: string
  source_platform: string
  classified_at: string
  status: IncidentStatus
  confidence: number
}

export interface IncidentListResponse {
  incidents: Incident[]
  total: number
  high_severity_count: number
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL || '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
})

export const fetchIncidents = (params?: {
  severity?: string
  type?: string
  area?: string
  limit?: number
  offset?: number
}) => apiClient.get<IncidentListResponse>('/incidents', { params })

export const markResponded = (id: string, note: string) =>
  apiClient.patch(`/incidents/${id}`, {
    status: 'responded',
    authority_note: note,
  })

export const getShelters = (status?: string) =>
  apiClient.get<Shelter[]>('/shelters', { params: { status } })

export const approveShelter = (id: string) =>
  apiClient.patch(`/shelters/${id}`, { status: 'open' })

export const dispatchTask = (task: Partial<VolunteerTask>) =>
  apiClient.post<VolunteerTask>('/volunteers/tasks/dispatch', task)

export const queryBot = (
  question: string,
  filters?: { area?: string; type?: string; severity?: string | null },
  use_grounding?: boolean,
) =>
  apiClient.post('/query', {
    question,
    filters: filters || {},
    use_grounding: use_grounding ?? false,
    stream: false,
  })

// --- PS4 Endpoints ---

// Old Shelter Interface Removed

export interface Volunteer {
  id: string
  name: string
  phone: string
  email: string
  skills: string[]
  district: string
  state: string
  latitude: number
  longitude: number
  status: string
  assigned_incident_id?: string
  registered_at: string
  updated_at: string
}

export interface Alert {
  id: string
  title: string
  message: string
  disaster_type: string
  severity: string
  target_district?: string
  target_state?: string
  broadcast_by: string
  broadcast_at: string
  is_active: boolean
  languages: Record<string, string>
}

export const fetchShelters = () => apiClient.get<Shelter[]>('/shelters')
export const createShelter = (shelter: Partial<Shelter>) =>
  apiClient.post<Shelter>('/shelters', shelter)
export const updateShelterCapacity = (id: string, occupancy: number) =>
  apiClient.patch<Shelter>(`/shelters/${id}`, { current_occupancy: occupancy })

export const fetchVolunteers = () => apiClient.get<Volunteer[]>('/volunteers')
export const registerVolunteer = (volunteer: Partial<Volunteer>) =>
  apiClient.post<Volunteer>('/volunteers', volunteer)
export const assignVolunteer = (id: string, incident_id: string) =>
  apiClient.patch<Volunteer>(`/volunteers/${id}/assign?incident_id=${incident_id}`)

export const fetchActiveAlerts = () => apiClient.get<Alert[]>('/alerts/active')
export const broadcastAlert = (alertData: Partial<Alert>) =>
  apiClient.post<Alert>('/alerts/broadcast', alertData)

export default apiClient
