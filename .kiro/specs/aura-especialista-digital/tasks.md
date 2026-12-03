# Tasks — Aura, Especialista Digital (DOMINUS)

**How to use:** one Kiro session per numbered task (or per group). Mark `- [x]` when the task passes its requirement checks. Do not skip the QA tasks at the end. Tasks with a letter suffix (11a, 16a, 18a, 21a, 23a) were added 27 nov to compete for 1st place overall; the original numbering is unchanged.

## Sesión 1 — Repo y base (jue 26 nov)
- [x] 1. Create the public GitHub repo `aura-especialista-digital` with MIT LICENSE and README skeleton
  - _Requirements: 8.1, 8.2_
- [x] 2. Create the `/.kiro` structure: copy `requirements.md`, `design.md`, `tasks.md` into `.kiro/specs/aura-especialista-digital/`
  - _Requirements: 8.2_
- [x] 3. Create steering docs: `product.md` (what Aura is, who it serves), `tech.md` (static frontend + Node backend, no framework), `structure.md` (repo layout from design.md)
  - _Requirements: 8.2_
- [x] 4. Scaffold `public/` with `index.html` (hero, services, hours, contact) and `css/` with the visual system (plum + amber, clean, polished)
  - _Requirements: 1.1_

## Sesión 2 — Catálogo y reservas (vie 27 nov)
- [x] 5. Implement the salon catalogue in `js/catalog.js`: 6 services EN/ES with duration and price, staff Ana/Luis with days off, hours Tue–Sat 9:00–19:00, closed Monday
  - _Requirements: 1.1, 2.1_
- [x] 6. Implement slot logic in `js/booking.js`: 30-min slots, overlap check, free-slot query, create/cancel/reschedule with validation
  - _Requirements: 3.1, 3.2, 3.3_
- [x] 7. Write unit tests in `tests/booking.test.js`: overlap, taken slot, reschedule to a free slot, cancel frees the slot
  - _Requirements: 3.1, 3.2, 3.3_

## Sesión 3 — Agente (vie 28 nov)
- [x] 8. Implement intent detection in `js/agent.js`: `faq`, `book`, `reschedule`, `cancel`, `human`, `other` (20 sample messages EN/ES as tests)
  - _Requirements: 2.1, 2.2, 2.3_
- [x] 9. Implement the rule-based agent: catalogue lookup answers, booking conversation flow (service → date → time → name → confirm), nearest-free-slot alternatives, honest "I don't know" + human offer
  - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 4.1_
- [x] 10. Implement language detection + reply in the client's language
  - _Requirements: 2.2_
- [x] 11. Write unit tests in `tests/intents.test.js` (20 messages EN/ES)
  - _Requirements: 2.1_
- [x] 11a. Create the Kiro agent hook `.kiro/hooks/run-tests.json` (added 27 nov): fires on file save under `public/js/` or `tests/` and runs the unit tests, reporting pass/fail in the session
  - _Requirements: 8.2_

## Sesión 4 — Chat y panel (sáb 29 nov)
- [x] 12. Build the chat widget (`chat.js`): open/close, greeting from Aura, typing state, message history, booking confirmations rendered as cards
  - _Requirements: 1.2_
- [x] 13. Build the operator dashboard (`dashboard.html`): today's bookings, inbox with full history, "needs human" queue on top, human reply box, reminders list for tomorrow
  - _Requirements: 5.1, 5.2, 5.3_
- [x] 14. Build the simulated WhatsApp thread in the dashboard, labelled "demo mode — simulated channel, no live WhatsApp API", routed through the same agent
  - _Requirements: 6.1, 6.2_
- [x] 15. Seed demo data: 3 bookings today, 2 tomorrow, 1 "needs human" conversation, 1 WhatsApp thread
  - _Requirements: 5.1_

## Sesión 5 — Bilingüe y backend en vivo + MCP (dom 30 nov)
- [x] 16. Implement `i18n.js` EN/ES toggle for the whole interface
  - _Requirements: 1.3_
- [x] 16a. Verify the free Gemini key works from Colombia (added 27 nov): get the key in Google AI Studio (no card), one live call from `server.js`; Colombia is on the Gemini API regions list. If the key fails, stop and tell Titi before building the rest
  - _Requirements: 7.1_
- [x] 17. Implement `server/server.js` (Node + Express): `POST /api/chat`, `GET /api/availability`, `POST /api/book`, Gemini free-tier key from env, never exposed to the browser — OBLIGATORIO (added 27 nov): the demo video and the QA use the live-AI path; the rule-based agent is only a fallback if the backend is down
  - _Requirements: 7.1, 7.3_
- [x] 18. Wire the frontend to prefer the backend when reachable and fall back to the rule-based agent silently when it is not — the fallback is resilience only; the submitted demo MUST show the live-AI path
  - _Requirements: 7.1, 7.2_
- [x] 18a. Create the MCP server for the salon catalogue (added 27 nov): `server/mcp-aura.js` (stdio) with read-only tools `list_services` and `free_slots` against the same catalogue and slot logic; register it in `.kiro/settings/mcp.json`; verify Kiro lists it in the MCP panel
  - _Requirements: 8.2_

## Sesión 6 — Publicación, pulido y segundo negocio (lun 1 dic)
- [x] 19. Deploy the frontend to GitHub Pages; verify the public URL works with no install
  - _Requirements: 8.3_
- [x] 20. Deploy the backend to Render free tier (OBLIGATORIO — added 27 nov: the public demo URL must serve the live-AI path); verify the live-AI path with a free Gemini key — verified live 3 dic (Sesión 8): health `{"status":"ok","gemini":true}`, 11/11 API checks pass
  - _Status 1 dic: `render.yaml` creado (web service `aura-backend`, free, rootDir `server`); pendiente la confirmación de David para conectar la cuenta de Render — paso manual en el dashboard, no se crea ninguna cuenta desde aquí._
  - _Requirements: 7.1_
- [x] 21. Polish pass: visual review on mobile + desktop, fix contrast and spacing, Halloween-elegant accents
  - _Requirements: 1.1_
- [x] 21a. Create the second-business demo data (added 27 nov): `public/js/catalog-clinic.js` — a fictional clinic ("Clínica Sonrisa", Miami) with 3 services (EN/ES, duration, price) in the same shape as `catalog.js`; verify the agent answers and books with the clinic data by swapping only the catalogue file
  - _Requirements: 9.1_

## Sesión 7 — QA y vídeo (mar 2 dic)
- [x] 22. Run the full manual QA checklist (book a slot, taken slot alternatives, cancel, out-of-catalogue question, language switch, dashboard queue, WhatsApp demo thread) in EN and ES, on the live-AI path first, then with the backend down (fallback check)
  - _Re-QA visual vivo 3 dic 09:49 — 7/7 PASS (cancel en un mensaje, tarjeta tras recargar, lookup «Do I have a booking?», flujo EN y ES, panel demo). Las 3 reservas de prueba quedaron canceladas; ninguna activa. Matices ES (bot responde en inglés con el sitio en ES; «Por favor cancela…» se lee como consulta) quedan como limitaciones conocidas. Evidencia: QA-SESION8-RONDA2.md §7._
  - _Sesión 8 (3 dic): engine + live API verified — unit tests 106/106, engine QA 14/14, live Render API 11/11 (see QA evidence in workspace). Interactive widget items NOT VERIFIED: typing in the widget, card visual, i18n toggle click, dashboard clicks, WhatsApp thread clicks — need a live browser. Dashboard queue + WhatsApp thread + fallback wiring verified in code only._
  - _Requirements: 1–9_
- [x] 23. Record the demo video (screen recording, under 3 minutes): 1) the problem, 2) client books by chat, 3) Aura answers + escalates, 4) operator dashboard, 5) what it is for DOMINUS, 6) the same agent serving the second business (clinic) by swapping only the catalogue data (30 s) — the catalogue pitch. Voiceover or captions only — no face needed — video 2:50 publicado: https://youtu.be/mqz_wu7WHuE (canal DOMINUS)
  - _Requirements: 8.3_
- [ ] 23a. Real evidence (added 27 nov, David, before 2 Dec): ask one real salon owner to try the public demo and give one quotable line for the submission text; if none, the video uses the verified real DOMINUS case (Welcome Beauty: no way to book online). Never invent a testimonial
  - _Requirements: 9.3_
- [x] 24. Upload the video as public on YouTube; write the submission text + "how Kiro was used" write-up (specs, hooks, MCP, steering, what changed vs vibe coding) — video público en YouTube; texto de envío en Devpost; "how Kiro was used" en README + Devpost
  - _Requirements: 8.3, 9.3_

## Sesión 8 — Envío (mié 3 – jue 4 dic)
- [x] 25. Final review of the repo (license visible, `/.kiro` present and not gitignored, README with run instructions) — Sesión 8 (3 dic): LICENSE MIT visible, `/.kiro` presente (hooks/settings/specs/steering) y NO en .gitignore, README con instrucciones de ejecución + enlace al video demo
  - _Requirements: 8.1, 8.2_
- [x] 26. Submit on Devpost before **Thu 4 Dec, 17:00 Bogotá**: category Frankenstein + Best Demo; Best Startup Project NOT applicable (LinkedIn rejected). Submission text pitches Aura as specialist #1 of the DOMINUS catalogue, with the live-AI demo, the hook + MCP, and the real-business evidence — enviado 1 dic 18:41 EST, Devpost ID 1329871, categoría Frankenstein; editable hasta 4 dic 17:00 Bogotá
  - _Requirements: 8.3, 9.3_
