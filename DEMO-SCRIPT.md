# WhatsBot Pro — Demo Script

## Setup (one-time)

1. Start services: `docker-compose up -d`
2. Open dashboard: http://localhost:3000
3. Start ngrok: `ngrok http 8000`
4. Configure Twilio sandbox webhook: `https://YOUR-NGROK.ngrok.io/webhook/whatsapp`

## Demo Flow

### 1. Upload Knowledge Base (30s)
- Go to Knowledge tab
- Upload a sample FAQ document (e.g., business hours, pricing, services)
- Show chunk count and "ready" status

### 2. Customer Support (60s)
- Send WhatsApp message: "What are your hours?"
- Show bot response with confidence score in dashboard
- Send Arabic: "ما هي أسعاركم؟"
- Show auto-language detection and Arabic response
- Send Urdu: "آپ کی سروسز کیا ہیں؟"

### 3. Booking Flow (60s)
- Send: "I want to book an appointment"
- Bot asks for details naturally
- Reply with name, service, date, time
- Show booking appear in Bookings tab

### 4. Human Takeover (30s)
- Send a vague question the bot can't answer
- Show escalation alert in dashboard
- Click "Take Over"
- Reply manually from dashboard
- Click "Release to AI"

### 5. Analytics (20s)
- Show Analytics page with live metrics
- Point out language pie chart, response times, escalation rate
