# Requirements — Aura, Especialista Digital (DOMINUS)

**Proyecto Kiroween 2026 · Categoría: Frankenstein · Premios: Frankenstein (USD 5.000) + Best Demo (USD 1.000), objetivo 1.º general (USD 30.000) · Best Startup Project NO aplicable (LinkedIn rechazado)**
**Producto:** Aura es la recepcionista digital de un salón de belleza de Miami ("Salón Aura", negocio ficticio). Atiende a las clientas por chat, responde preguntas, agenda citas y avisa a la operadora humana cuando hace falta. Es el producto real de DOMINUS ("WhatsApp atendido y con seguimiento") convertido en demo viva. Aura es la especialista digital nº 1 del catálogo DOMINUS: la misma plantilla (catálogo + agente + panel) se convierte en recepcionista de cualquier pyme cambiando solo los datos del catálogo; la demo lo prueba con un segundo negocio (clínica ficticia).
**Idioma:** interfaz bilingüe (EN por defecto para el jurado + interruptor ES). El agente responde en el idioma de la clienta.
**Alcance:** una vertical (salón de belleza) construida completa, un solo negocio ficticio, datos simulados. El catálogo es puro dato: el mismo agente atiende un segundo negocio (clínica ficticia) cambiando solo el archivo del catálogo, como prueba de la plantilla. Sin API real de WhatsApp (canal simulado con etiqueta "demo"), sin pagos, sin envío real de SMS/email.

## Requisitos

### Requirement 1 — Web del salón con chat
**User Story:** As a potential client, I want to see the salon's services, prices and hours and open a chat, so that I can ask questions without calling.

#### Acceptance Criteria
1. WHEN the visitor opens the site THEN the system SHALL show services with name, duration, price and a "Book" button, plus hours, address and phone.
2. WHEN the visitor clicks the chat button THEN the system SHALL open the chat widget with a greeting from Aura in the visitor's language.
3. WHEN the visitor switches language (EN/ES) THEN the system SHALL translate the whole interface immediately.

### Requirement 2 — Aura responde preguntas frecuentes
**User Story:** As a client, I want to ask about services, prices, hours and location and get a correct answer, so that I do not have to wait for a human.

#### Acceptance Criteria
1. WHEN the client asks about a service, price, duration, hours or location THEN the system SHALL answer with the exact data from the salon catalogue (never invent prices or hours).
2. WHEN the client asks in Spanish THEN the system SHALL answer in Spanish; WHEN in English THEN in English.
3. WHEN the client asks something outside the catalogue THEN the system SHALL say so honestly and offer to pass the question to a human.

### Requirement 3 — Aura agenda, cambia y cancela citas
**User Story:** As a client, I want to book, reschedule or cancel an appointment by chat, so that I can do it at any hour without calling.

#### Acceptance Criteria
1. WHEN the client asks to book THEN the system SHALL ask for service, date, time and name, show only free slots and confirm with a summary.
2. WHEN the requested slot is taken THEN the system SHALL offer the nearest free alternatives.
3. WHEN the client asks to reschedule or cancel THEN the system SHALL find the booking by name/date and apply the change with confirmation.
4. WHEN a booking is created THEN the system SHALL store it (name, service, date, time, staff, status) and show it in the operator dashboard.

### Requirement 4 — Escalado a humano
**User Story:** As the salon owner, I want Aura to pass to me the conversations it cannot solve, so that no client is left without an answer.

#### Acceptance Criteria
1. WHEN Aura cannot answer with confidence OR the client asks for a human THEN the system SHALL mark the conversation "needs human" and tell the client a human will reply.
2. WHEN a conversation is marked "needs human" THEN the system SHALL show it at the top of the operator dashboard queue.

### Requirement 5 — Panel de la operadora
**User Story:** As the salon operator, I want one screen with conversations, bookings and follow-ups, so that I can run the day without switching tools.

#### Acceptance Criteria
1. WHEN the operator opens the dashboard THEN the system SHALL show today's bookings, the conversation inbox and the "needs human" queue.
2. WHEN the operator clicks a conversation THEN the system SHALL show the full history and allow replying as a human.
3. WHEN a booking is for tomorrow THEN the system SHALL show a reminder to send (simulated: marked as "reminder ready", no real SMS/email is sent).

### Requirement 6 — Canal WhatsApp (modo demo)
**User Story:** As a judge, I want to see that the product covers the WhatsApp channel, so that I understand the full DOMINUS service.

#### Acceptance Criteria
1. WHEN the operator opens the dashboard THEN the system SHALL show a WhatsApp-style thread labelled "demo mode — simulated channel, no live WhatsApp API".
2. WHEN a message arrives in the simulated thread THEN the system SHALL route it through the same Aura agent as the web chat.

### Requirement 7 — Modo IA en vivo obligatorio (con respaldo por reglas)
**User Story:** As a judge, I want to see the live AI answering, so that I know the agent is real and not a script.

#### Acceptance Criteria
1. WHEN the demo runs THEN the system SHALL answer through the live Gemini model (free key from Google AI Studio), with the catalogue as ground truth.
2. WHEN the backend is down THEN the system SHALL fall back to the rule-based agent (Requirements 2–3) so the demo never breaks — the fallback is resilience only, and the submitted video and QA MUST show the live-AI path.
3. WHEN the app runs THEN the system SHALL never expose an API key in the browser or in the public repository.

### Requirement 8 — Repo y entrega Kiroween
**User Story:** As an entrant, I want the repository to meet every Kiroween rule, so that the submission is not disqualified.

#### Acceptance Criteria
1. WHEN the repository is inspected THEN the system SHALL have a public GitHub repo with an MIT license file, all source code and a README with run instructions.
2. WHEN the repository is inspected THEN the system SHALL contain a `/.kiro` directory at the root with specs, steering docs and hooks (never gitignored).
3. WHEN the submission is made THEN the system SHALL have a working public URL, a text description, a demo video under 3 minutes on public YouTube, and a write-up of how Kiro was used.
4. WHEN the repository is inspected THEN it SHALL contain at least one Kiro agent hook (`.kiro/hooks/run-tests.json`, runs tests on save) and one MCP server (`.kiro/settings/mcp.json`, catalogue tools), both documented in the how-Kiro-was-used write-up.

### Requirement 9 — La plantilla se reutiliza y la evidencia es real
**User Story:** As a judge, I want to see that this is a reusable product for real small businesses, not a one-off demo, so that I believe its impact.

#### Acceptance Criteria
1. WHEN the catalogue data file is swapped for a second business (fictional clinic, 3 services) THEN the system SHALL answer and book with the new data without code changes.
2. WHEN the demo video plays THEN it SHALL show the same agent serving the second business (clinic) in a short segment.
3. WHEN the submission text is written THEN it SHALL include either one quotable line from a real business owner who tried the demo, or the verified real DOMINUS case (Welcome Beauty: no way to book online). Never invent a testimonial.
