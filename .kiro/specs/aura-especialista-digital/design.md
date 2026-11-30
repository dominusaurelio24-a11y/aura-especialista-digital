# Design — Aura, Especialista Digital (DOMINUS)

## Overview
Aura is a small full-stack demo with two parts: a static salon website with a chat widget and an operator dashboard (frontend), and a tiny backend that gives the agent a live model (Gemini free tier). The live-AI path is the submitted demo: judges see the real model answering. The rule-based agent remains as a fallback if the backend is down, so the demo never breaks — but the video and the QA show the live path.

## Architecture

```
Visitor ──▶ Static site (GitHub Pages) ──▶ Chat widget ──▶ Agent router
                                                    │            ├─▶ Rule-based agent (no key needed)
                                                    │            └─▶ Gemini API (free key, via backend)
Operator ──▶ Dashboard (same site, /dashboard) ──▶ Inbox + bookings + follow-ups
Backend (Node.js, Render free tier — live AI, required for the demo) ──▶ /api/chat, /api/book, /api/availability
Kiro tooling: `.kiro/hooks/run-tests.json` (tests on save) + MCP server `aura-catalogue` (`.kiro/settings/mcp.json`, stdio, catalogue tools)
Data: in-memory + localStorage (demo). No database, no accounts, no payments.
```

## Components

### 1. Frontend (static, HTML/CSS/JS, no framework)
- `index.html` — salon site: hero, services (6: corte, color, manicura, pedicura, facial, peinado), prices in USD, durations, hours (Tue–Sat 9:00–19:00), address (fictional, Miami), phone.
- `chat.js` — chat widget: opens, sends messages, shows typing state, language detection (first message language sets the reply language).
- `i18n.js` — EN/ES dictionary + toggle. EN is the default (judges); ES is one click away.
- `dashboard.html` — operator view: today's bookings list, inbox with full histories, "needs human" queue on top, simulated WhatsApp thread (labelled demo), reminders list.
- `booking.js` — slot logic: services have durations; staff: 2 (Ana, Luis); slots every 30 min within hours; a slot is free if no overlapping booking exists.
- Style: warm, polished, Halloween-elegant accent for the season (dark plum + amber) without hurting readability. This is the product's face, so it must look finished, not like a prototype.

### 2. Agent router (`agent.js`, shared by frontend and backend)
- Input: user message + conversation history + salon catalogue (services, prices, hours, policies).
- Step 1: detect intent — `faq` (service/price/hours/location), `book`, `reschedule`, `cancel`, `human`, `other`.
- Step 2: if a live model is available, call it with a system prompt that contains ONLY the catalogue as ground truth and the rule "never invent prices, hours or availability; if unsure, escalate".
- Step 3: if no model is available, use the rule-based agent: keyword + catalogue lookup, slot picker, confirmation flow.
- Step 4: every answer that books, changes or escalates writes to the booking store and/or the inbox state.
- Guardrails: the agent never claims to be human; it introduces itself as Aura, the salon's digital receptionist; it never asks for payment data.

### 3. Backend (required for the demo, Node.js + Express, ~150 lines)
- `POST /api/chat` — receives message + history, returns agent reply (Gemini free tier via Google AI Studio key from `process.env.GEMINI_API_KEY`).
- `GET /api/availability?service=&date=` — returns free slots.
- `POST /api/book` — creates a booking (validated against the slot logic).
- If the backend is down, the frontend silently uses the rule-based agent so the demo never breaks. The submitted video, the QA checklist and the judges' first run MUST use the live-AI path.

### 4. Data (demo, in-memory + localStorage)
- `services`: id, name EN/ES, durationMin, priceUSD, description.
- `staff`: Ana, Luis (with days off: Ana off Monday, Luis off Wednesday — salon closed Monday).
- `bookings`: id, clientName, serviceId, staffId, date, time, status (`confirmed` | `cancelled`), channel (`web` | `whatsapp-demo`), createdBy (`aura` | `human`).
- Seed data: 3 confirmed bookings today, 2 for tomorrow, 1 conversation "needs human", 1 simulated WhatsApp thread.

### 5. Kiro tooling (hooks + MCP) — what judges inspect in `.kiro/`
- `.kiro/hooks/run-tests.json` — agent hook, fires on file save under `public/js/` or `tests/`, runs the unit tests and reports pass/fail in the session. Created in Session 3.
- `.kiro/settings/mcp.json` — registers the MCP server `aura-catalogue` (stdio, `server/mcp-aura.js`): read-only tools `list_services` and `free_slots`, against the same catalogue and slot logic as the backend. Created in Session 5.
- The how-Kiro-was-used write-up names all four: specs, steering, the hook and the MCP server.

## Key decisions (for the Kiro write-up)
1. **No framework, no build step.** The site must run from GitHub Pages with zero install so judges test it instantly.
2. **Rule-based fallback is resilience, not the demo.** The live model is the submitted experience; the fallback only guarantees the demo never breaks if the backend is down.
3. **One vertical built completely; the catalogue is pure data.** The same agent serves a second business (clinic) by swapping only the catalogue file — the video proves the template, without building a second app.
4. **Bilingual from day one.** EN default for judges, ES toggle because the real market is Hispanic Miami — and it shows the product understands its customer.
5. **Honest demo labels.** The WhatsApp thread says "demo mode" and the agent says it is AI. No fake integrations.
6. **Show the Kiro depth.** Specs + steering are the baseline every entrant has; the hook and the MCP server are what the judges inspect to score how thoroughly Kiro was used.

## Testing strategy
- Unit tests (Node, no framework): slot overlap logic, booking create/cancel/reschedule, intent detection on 20 sample messages EN/ES.
- Manual QA checklist (in `tasks.md`): book a slot, try a taken slot, cancel, ask an out-of-catalogue question, switch language, open the dashboard, check the "needs human" queue.
- Definition of done: every acceptance criterion in `requirements.md` passes on the public URL, in both languages, on the live-AI path first; the rule-based fallback is tested as resilience (backend down). The second-business swap (clinic catalogue) is verified before the video is recorded.

## Repo layout (to be created by Kiro in the first session)
```
aura-especialista-digital/
├── .kiro/
│   ├── specs/aura-especialista-digital/ (requirements.md, design.md, tasks.md)
│   ├── steering/ (product.md, tech.md, structure.md)
│   ├── hooks/ (run-tests.json)
│   └── settings/mcp.json
├── public/ (index.html, dashboard.html, css/, js/, i18n/)
├── public/js/catalog-clinic.js (second-business demo data)
├── server/ (server.js, mcp-aura.js, package.json)
├── tests/ (booking.test.js, intents.test.js)
├── LICENSE (MIT)
└── README.md (what it is, how to run, demo URL, how Kiro was used)
```
