import logging
import json
import asyncio
from typing import List, Dict, Any
from fastapi import WebSocket

logger = logging.getLogger("crisisai.websocket_manager")

class ConnectionManager:
    """
    Manages active WebSocket connections for the React dashboard.
    Each connection may optionally subscribe with filters (severity, area).
    """

    def __init__(self):
        # Each entry: {"ws": WebSocket, "filters": {"severity": ..., "area": ...}}
        self.active_connections: List[Dict[str, Any]] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append({"ws": websocket, "filters": {}})
        logger.info(f"WebSocket connected. Total clients: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        self.active_connections = [
            c for c in self.active_connections if c["ws"] is not websocket
        ]
        logger.info(f"WebSocket disconnected. Total clients: {len(self.active_connections)}")

    def set_filters(self, websocket: WebSocket, filters: Dict[str, str]):
        for conn in self.active_connections:
            if conn["ws"] is websocket:
                conn["filters"] = filters
                logger.info(f"WebSocket filters updated: {filters}")
                break

    def _matches(self, conn: Dict[str, Any], incident: Dict[str, Any]) -> bool:
        """Returns True if the incident matches the client's subscription filters."""
        filters = conn.get("filters", {})
        if not filters:
            return True  # No filters = receive everything

        sev = filters.get("severity")
        if sev and incident.get("severity", "").upper() != sev.upper():
            return False

        area = filters.get("area")
        if area and area.lower() not in incident.get("area_name", "").lower():
            return False

        return True

    async def broadcast(self, event: str, data: Dict[str, Any]):
        """Sends an event to ALL connected clients (no filtering)."""
        message = json.dumps({"event": event, "data": data})
        stale: List[WebSocket] = []
        for conn in self.active_connections:
            try:
                await conn["ws"].send_text(message)
            except Exception:
                stale.append(conn["ws"])
        # Clean up dead connections
        for ws in stale:
            self.disconnect(ws)

    async def broadcast_filtered(self, event: str, data: Dict[str, Any]):
        """Sends an event only to clients whose filters match the incident."""
        message = json.dumps({"event": event, "data": data})
        stale: List[WebSocket] = []
        for conn in self.active_connections:
            if self._matches(conn, data):
                try:
                    await conn["ws"].send_text(message)
                except Exception:
                    stale.append(conn["ws"])
        for ws in stale:
            self.disconnect(ws)

# Module-level manager instance
ws_manager = ConnectionManager()

async def broadcast_new_incident(incident: dict):
    """
    Broadcasts a new incident to all matching WebSocket subscribers.
    Event format: {"event": "new_incident", "data": {incident object}}
    """
    logger.info(f"Broadcasting new_incident: {incident.get('id', '?')}")
    await ws_manager.broadcast_filtered("new_incident", incident)

async def broadcast_status_update(incident_id: str, new_status: str):
    """
    Broadcasts a status change to all WebSocket subscribers.
    Event format: {"event": "status_updated", "data": {"id": "...", "status": "responded"}}
    """
    logger.info(f"Broadcasting status_updated: {incident_id} → {new_status}")
    await ws_manager.broadcast("status_updated", {"id": incident_id, "status": new_status})
