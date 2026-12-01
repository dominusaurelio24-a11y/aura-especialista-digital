/**
 * server.js — Aura backend
 *
 * Routes:
 *   POST /api/chat        — Gemini-powered chat; returns { reply, intent, lang }
 *   GET  /api/availability — free slots for a service on a date
 *   POST /api/book         — create a booking
 *
 * The Gemini API key is read from GEMINI_API_KEY in process.env (server/.env).
 * It is NEVER sent to the browser.
 *
 * Run:
 *   cd server && npm install && node server.js
 */

'use strict';

require('dotenv').config();

const express     = require('express');
const cors        = require('cors');
const path        = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// ── Load shared modules from public/js ───────────────────────────────────────
const catalog = require('../public/js/catalog.js');
const booking = require('../public/js/booking.js');
const agent   = require('../public/js/agent.js');

// ── Seed demo data (same as dashboard.html) ───────────────────────────────────
function todayISO() {
  const d = new Date();
  while ([0, 1].includes(d.getDay())) d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}
function tomorrowISO(today) {
  const d = new Date(today + 'T12:00:00');
  d.setDate(d.getDate() + 1);
  while ([0, 1].includes(d.getDay())) d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}
const TODAY    = todayISO();
const TOMORROW = tomorrowISO(TODAY);

booking.seedBookings([
  { id:1, clientName:'Jennifer Perez',  serviceId:'haircut',  staffId:'ana',  date:TODAY,    time:'10:00', durationMin:60,  status:'confirmed', channel:'web',           createdBy:'aura', createdAt:'2026-01-01T10:00:00Z' },
  { id:2, clientName:'Carlos Castillo', serviceId:'color',    staffId:'luis', date:TODAY,    time:'14:00', durationMin:120, status:'confirmed', channel:'web',           createdBy:'aura', createdAt:'2026-01-01T09:30:00Z' },
  { id:3, clientName:'Ana García',      serviceId:'facial',   staffId:'ana',  date:TODAY,    time:'11:00', durationMin:75,  status:'confirmed', channel:'web',           createdBy:'aura', createdAt:'2026-01-01T08:50:00Z' },
  { id:4, clientName:'Laura Martínez',  serviceId:'manicure', staffId:'ana',  date:TOMORROW, time:'09:00', durationMin:45,  status:'confirmed', channel:'whatsapp-demo', createdBy:'aura', createdAt:'2026-01-01T11:00:00Z' },
  { id:5, clientName:'Roberto Silva',   serviceId:'blowout',  staffId:'luis', date:TOMORROW, time:'13:00', durationMin:45,  status:'confirmed', channel:'web',           createdBy:'aura', createdAt:'2026-01-01T10:15:00Z' },
]);

// ── System prompt ─────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are Aura, the AI receptionist of Salón Aura, a beauty salon in Miami, FL.

Business details:
- Address: 2847 SW 8th Street, Miami, FL 33135
- Phone: (305) 555-0192
- Hours: Tuesday–Saturday, 9:00 AM–7:00 PM. Closed Sunday and Monday.
- Staff: Ana (off Monday) and Luis (off Wednesday).

Services (id | name EN | name ES | price USD | duration):
- haircut   | Haircut            | Corte de Cabello | $55  | 60 min
- color     | Color & Highlights | Color y Mechas   | $95  | 120 min
- manicure  | Manicure           | Manicura         | $35  | 45 min
- pedicure  | Pedicure           | Pedicura         | $45  | 60 min
- facial    | Facial             | Facial           | $70  | 75 min
- blowout   | Blowout & Style    | Peinado          | $40  | 45 min

Behaviour rules:
1. Always be warm, professional, and brief.
2. Detect the client's language (Spanish or English) from their message and reply in the same language.
3. When a client wants to book, collect: service, date (YYYY-MM-DD), time (HH:MM), and name. Confirm with a summary.
4. For unavailable slots, suggest the nearest free time.
5. For questions outside the salon (politics, general knowledge, etc.), politely decline and redirect to the salon.
6. If the client requests a human, say you are flagging the conversation and a team member will follow up.
7. Never invent bookings; say you are "noting the request" and a staff member will confirm if you are unsure.
8. Keep replies under 120 words. Use markdown sparingly (**bold** only for key facts).`;

// ── Gemini setup ─────────────────────────────────────────────────────────────
const GEMINI_KEY = process.env.GEMINI_API_KEY;
let   geminiModel = null;

if (GEMINI_KEY) {
  try {
    const genAI  = new GoogleGenerativeAI(GEMINI_KEY);
    geminiModel  = genAI.getGenerativeModel({
      model: 'gemini-flash-lite-latest',
      systemInstruction: SYSTEM_PROMPT,
    });
    console.log('[Aura] Gemini model loaded: gemini-flash-lite-latest');
  } catch (err) {
    console.error('[Aura] Failed to init Gemini:', err.message);
  }
} else {
  console.warn('[Aura] GEMINI_API_KEY not set — /api/chat will return 503');
}

// ── Express ───────────────────────────────────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve the public folder so the same Node process can serve the full site
app.use(express.static(path.join(__dirname, '..', 'public')));

// ── In-memory conversation history store ─────────────────────────────────────
// Key: sessionId string; Value: Gemini history array
const _chatSessions = new Map();
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 min inactivity

function getSession(sessionId) {
  return _chatSessions.get(sessionId) || { history: [], ts: Date.now() };
}
function saveSession(sessionId, session) {
  session.ts = Date.now();
  _chatSessions.set(sessionId, session);
}

// Prune stale sessions every 10 min
setInterval(function () {
  const now = Date.now();
  for (const [id, s] of _chatSessions) {
    if (now - s.ts > SESSION_TTL_MS) _chatSessions.delete(id);
  }
}, 10 * 60 * 1000);

// ── POST /api/chat ────────────────────────────────────────────────────────────
app.post('/api/chat', async function (req, res) {
  const { message, sessionId } = req.body || {};

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'message is required' });
  }
  if (!geminiModel) {
    return res.status(503).json({ error: 'AI backend not configured — missing GEMINI_API_KEY' });
  }

  const sid     = (typeof sessionId === 'string' && sessionId) ? sessionId : 'default';
  const session = getSession(sid);

  try {
    // Build Gemini chat with history
    const chat = geminiModel.startChat({
      history: session.history,
    });

    const result = await chat.sendMessage(message);
    const reply  = result.response.text().trim();

    // Append to history (Gemini format: role user/model)
    session.history.push({ role: 'user',  parts: [{ text: message }] });
    session.history.push({ role: 'model', parts: [{ text: reply }] });
    saveSession(sid, session);

    // Detect intent and lang for the frontend's awareness
    const intent = agent.detectIntent(message);
    const lang   = agent.detectLang(message);

    return res.json({ reply, intent, lang, source: 'gemini' });
  } catch (err) {
    console.error('[Aura] /api/chat error:', err.message);
    return res.status(500).json({ error: 'Gemini request failed: ' + err.message });
  }
});

// ── GET /api/availability ─────────────────────────────────────────────────────
// Query params: serviceId, date (YYYY-MM-DD)
app.get('/api/availability', function (req, res) {
  const { serviceId, date } = req.query;

  if (!serviceId || !date) {
    return res.status(400).json({ error: 'serviceId and date are required' });
  }

  const svc = catalog.getService(serviceId);
  if (!svc) {
    return res.status(404).json({ error: 'Unknown serviceId: ' + serviceId });
  }

  if (!catalog.isSalonOpen(date)) {
    return res.json({ date, serviceId, open: false, slots: [] });
  }

  const slots = booking.getFreeSlots(serviceId, date);
  return res.json({ date, serviceId, open: true, slots });
});

// ── POST /api/book ────────────────────────────────────────────────────────────
app.post('/api/book', function (req, res) {
  const { clientName, serviceId, date, time, staffId, channel } = req.body || {};

  if (!clientName || !serviceId || !date || !time) {
    return res.status(400).json({ error: 'clientName, serviceId, date and time are required' });
  }

  // If no staffId provided, pick the first available staff for that slot
  let resolvedStaff = staffId;
  if (!resolvedStaff) {
    const freeSlots = booking.getFreeSlots(serviceId, date);
    const match = freeSlots.find(function (s) { return s.time === time; });
    if (!match) {
      return res.status(409).json({ error: 'No available staff for that slot' });
    }
    resolvedStaff = match.staffId;
  }

  const result = booking.createBooking({
    clientName,
    serviceId,
    staffId:   resolvedStaff,
    date,
    time,
    channel:   channel || 'web',
    createdBy: 'aura',
  });

  if (!result.ok) {
    return res.status(409).json({ error: result.error });
  }
  return res.status(201).json(result.booking);
});

// ── GET /api/health ───────────────────────────────────────────────────────────
app.get('/api/health', function (_req, res) {
  res.json({
    status: 'ok',
    gemini: !!geminiModel,
    today:  TODAY,
  });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, function () {
  console.log('[Aura] Server listening on http://localhost:' + PORT);
  if (!geminiModel) {
    console.warn('[Aura] WARNING: Gemini not configured. Add GEMINI_API_KEY to server/.env');
  }
});

module.exports = app; // for testing
