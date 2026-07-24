export function createWebSocket(onMessage: (data: any) => void): WebSocket | null {
  const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";
  try {
    const ws = new WebSocket(`${WS_URL}/ws/live`);
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      onMessage(data);
    };
    ws.onerror = () => console.error("WebSocket error");
    return ws;
  } catch {
    return null;
  }
}
