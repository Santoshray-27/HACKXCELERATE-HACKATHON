from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import json
import logging
from backend.app.services.websocket_manager import ws_manager

logger = logging.getLogger("crisisai.ws_router")
router = APIRouter(prefix="/api/v1", tags=["websockets"])

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            try:
                message = json.loads(data)
                # Check if it's a subscription filter update
                if message.get("type") == "subscribe" and "filters" in message:
                    ws_manager.set_filters(websocket, message["filters"])
                    await websocket.send_json({"status": "subscribed", "filters": message["filters"]})
            except Exception as e:
                logger.error(f"Error processing websocket message: {e}")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
