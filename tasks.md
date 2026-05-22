# CrisisAI Ecosystem: Remaining Tasks & Handover

This document outlines the remaining tasks required to bring the CrisisAI disaster management ecosystem to full production readiness. 

---

## 👨‍💻 Web Ecosystem & Backend (Santosh)

### 1. Citizen Dashboard: Volunteer Network Integration
Currently, the "Join Volunteer Network" toggle is only available in the Flutter mobile application. 
- **Task:** Create a Profile section or floating widget in the Citizen Dashboard (`citizen-dashboard/src/components`) where users can toggle their volunteer status.
- **API Wiring:** When toggled on, execute an HTTP POST to `/api/v1/volunteers` to register the citizen as a volunteer in Firestore.
- **Tasks UI:** Create a "Local Tasks" view for web volunteers that hits the `volunteer_router.py` endpoint `GET /api/v1/volunteers/nearby_tasks` and allows them to accept tasks from their browser.

### 2. Authority Dashboard: Real-Time WebSocket Implementation
The backend `websocket_manager.py` is configured to broadcast events (like `new_incident` or `shelter_update`). 
- **Task:** Update the React Authority Dashboard (`dashboard/src/App.tsx` or individual pages) to establish a persistent WebSocket connection to `ws://localhost:8000/api/v1/ws`.
- **Goal:** When the AI scraper finds a new incident or the Chatbot registers a flood, the Authority Dashboard's incident map and tables should update instantly without requiring a page refresh.

### 3. Backend Authentication & Hardening
- **Task:** The lightweight Shelter Operator Portal (`/operator/:id`) is currently completely public. Implement a simple PIN-based or JWT authentication layer so that only verified shelter managers can update occupancy numbers.
- **Task:** Add the `GOOGLE_PLACES_API_KEY` to the `.env` file and test the fallback logic in `places_service.py` to ensure the chatbot is returning 100% accurate safe zones.

---

## 👩‍💻 Flutter Mobile Application (Saanvi)

### 1. End-to-End Chatbot Testing
The backend has been upgraded with a new proactive shelter pipeline. 
- **Task:** Test the chat flow inside the Flutter app. When you type "My house is flooded", verify that the Chatbot's response now automatically includes a list of 3 nearby safe zones extracted dynamically based on the mobile device's GPS coordinates.

### 2. Volunteer Task State Management
The API to accept tasks is wired up, but the mobile UI needs polish.
- **Task:** Update `volunteer_tasks_screen.dart`. When a user clicks "Accept" on a micro-task (like Food Delivery), the UI button should locally update to "In Progress".
- **Task:** Add a "Mark as Completed" button that fires a PATCH request to the backend so the Central Authority Dashboard can see the task is fulfilled.

### 3. Native Push Notifications (Critical)
The Authority Dashboard has a "Broadcast Center" that can dispatch tasks to specific 2km geofences.
- **Task:** Integrate Firebase Cloud Messaging (FCM) into the Flutter project.
- **Goal:** When the Authority dispatches an emergency broadcast or volunteer task from the web, the backend will trigger an FCM payload, and the Flutter app must receive a native lock-screen push notification alerting the citizen immediately.

### 4. Offline Mode Validation
- **Task:** Test the app with WiFi and Mobile Data turned off. Ensure that the core UI loads and the user can still read cached First-Aid and disaster survival protocols using the local SQLite database.
