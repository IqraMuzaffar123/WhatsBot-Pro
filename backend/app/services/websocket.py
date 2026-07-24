from fastapi import WebSocket
import json

connected_clients: list[WebSocket] = []


async def connect(ws: WebSocket):
    await ws.accept()
    connected_clients.append(ws)


async def disconnect(ws: WebSocket):
    if ws in connected_clients:
        connected_clients.remove(ws)


async def broadcast(message: dict):
    dead = []
    for ws in connected_clients:
        try:
            await ws.send_text(json.dumps(message, default=str))
        except Exception:
            dead.append(ws)
    for ws in dead:
        connected_clients.remove(ws)
