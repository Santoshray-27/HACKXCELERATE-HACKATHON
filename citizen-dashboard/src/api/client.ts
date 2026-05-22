import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000/api/v1';

export interface ChatLocation {
  lat: number | null;
  lng: number | null;
}

export interface ChatRequest {
  session_id: string;
  query: string;
  mode: 'online' | 'offline';
  location: ChatLocation;
  conversation_state: 'INTAKE' | 'TRIAGE' | 'IMMEDIATE_ACTION' | 'MONITORING' | 'ESCALATION' | 'POST_CRISIS';
  language_hint?: string | null;
}

export interface ChatResponse {
  session_id: string;
  response: string;
  crisis_type: string;
  severity: string;
  emergency_numbers: string[];
  sources: string[];
  confidence: number;
  next_state: string;
  stream: boolean;
}

export interface Volunteer {
  id?: string;
  name: string;
  phone: string;
  email: string;
  skills: string[];
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  status?: string;
}

export interface VolunteerTask {
  id: string;
  title: string;
  description: string;
  latitude: number;
  longitude: number;
  required_volunteers: number;
  assigned_volunteers: string[];
  status: 'open' | 'in_progress' | 'completed';
  created_at?: string;
}

class ApiClient {
  private client = axios.create({
    baseURL: BACKEND_URL,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  async sendChat(request: ChatRequest): Promise<ChatResponse> {
    const response = await this.client.post<ChatResponse>('/chat', request);
    return response.data;
  }

  async *streamChat(request: ChatRequest): AsyncIterableIterator<string> {
    const url = `${BACKEND_URL}/chat/stream`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok || !response.body) {
      throw new Error(`Failed to stream chat: ${response.statusText}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine) continue;

          if (trimmedLine.startsWith('data: ')) {
            const data = trimmedLine.substring(6);
            if (data === '[DONE]') return;

            try {
              const parsed = JSON.parse(data);
              if (parsed.chunk) {
                yield parsed.chunk;
              }
            } catch (e) {
              console.error('Error parsing SSE chunk', e);
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  async fetchActiveAlerts(): Promise<any[]> {
    const response = await this.client.get('/alerts/active');
    return response.data;
  }

  async fetchNearbyShelters(lat: number, lng: number): Promise<any[]> {
    const response = await this.client.get(`/shelters/nearby?lat=${lat}&lng=${lng}&radius_km=15`);
    return response.data;
  }

  async registerVolunteer(volunteer: Volunteer): Promise<Volunteer> {
    const response = await this.client.post<Volunteer>('/volunteers', volunteer);
    return response.data;
  }

  async deregisterVolunteer(volunteerId: string): Promise<any> {
    const response = await this.client.delete(`/volunteers/${volunteerId}`);
    return response.data;
  }

  async fetchNearbyTasks(lat: number, lng: number, radiusKm: number = 5): Promise<VolunteerTask[]> {
    const response = await this.client.get<VolunteerTask[]>(`/volunteers/nearby_tasks?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`);
    return response.data;
  }

  async updateTaskStatus(taskId: string, action: 'accept' | 'complete', volunteerId: string): Promise<VolunteerTask> {
    const response = await this.client.patch<VolunteerTask>(`/volunteers/tasks/${taskId}?action=${action}&volunteer_id=${volunteerId}`);
    return response.data;
  }
}

export const apiClient = new ApiClient();
