# Aura — Especialista Digital #1

**Aura** es la recepcionista digital con IA de Salón Aura, un salón de belleza ficticio en Miami. Responde preguntas, agenda citas y escala al humano cuando es necesario — todo por chat, en inglés o español.

Es el Especialista Digital #1 del catálogo **DOMINUS**: la misma plantilla (catálogo + agente + panel) se convierte en recepcionista de cualquier pyme cambiando solo el archivo de datos.

> Proyecto presentado a **Kiroween 2026** — categoría Frankenstein.

---

## Demo

🌐 **URL pública:** `https://dominusaurelio24-a11y.github.io/aura-especialista-digital/` _(disponible desde la Sesión 6)_

📹 **Video demo:** https://youtu.be/mqz_wu7WHuE _(publicado en la Sesión 7, canal DOMINUS)_

---

## ¿Qué hace Aura?

| Función | Descripción |
|---|---|
| Catálogo | 6 servicios con precio USD y duración |
| Chat con IA | Responde por Gemini (free tier) con el catálogo como fuente de verdad |
| Reservas | Agenda, cambia y cancela citas por chat |
| Bilingüe | Responde en el idioma de la clienta (EN/ES) |
| Panel operadora | Conversaciones, reservas del día, cola "necesita humano" |
| WhatsApp demo | Canal simulado etiquetado "modo demo" |
| Fallback | Agente por reglas si el backend no está disponible |

---

## Cómo correrlo localmente

### Solo frontend (sin IA en vivo)

```bash
# No requiere instalación — abre directamente en el navegador
open public/index.html
```

### Con backend (IA en vivo via Gemini)

```bash
cd server
npm install
cp .env.example .env
# Agrega tu GEMINI_API_KEY de Google AI Studio en .env
node server.js
```

Luego abre `public/index.html` en el navegador. El frontend detecta el backend y usa Gemini automáticamente.

### Variables de entorno

| Variable | Descripción |
|---|---|
| `GEMINI_API_KEY` | Clave gratuita de [Google AI Studio](https://aistudio.google.com) |
| `PORT` | Puerto del servidor (default: 3000) |

---

## Estructura del proyecto

```
aura-especialista-digital/
├── .kiro/
│   ├── specs/aura-especialista-digital/   # requirements, design, tasks
│   ├── steering/                           # product.md, tech.md, structure.md
│   ├── hooks/                              # run-tests.json
│   └── settings/mcp.json                  # MCP server aura-catalogue
├── public/
│   ├── index.html                          # Sitio del salón
│   ├── dashboard.html                      # Panel de la operadora
│   ├── css/                                # Estilos (plum + amber)
│   ├── js/                                 # catalog, booking, agent, chat, i18n
│   └── i18n/                               # Diccionarios EN/ES
├── server/
│   ├── server.js                           # Express + Gemini
│   └── mcp-aura.js                         # MCP server (stdio)
├── tests/
│   ├── booking.test.js
│   ├── intents.test.js
│   └── chat-css.test.js
├── LICENSE
└── README.md
```

---

## Cómo se usó Kiro

Este proyecto se construyó en **6 sesiones de Kiro IDE** (sesiones 1–7: Kiro hizo el grueso, incluidos specs, steering, hooks y MCP), más una **Sesión 8 de revisión final** (3 dic 2026) realizada por Muse como asistencia técnica permitida por las reglas de Kiroween: 3 correcciones con tests (cancelar con nombre + fecha, persistencia de reservas en localStorage, tarjeta de reserva dentro del widget), QA completo en EN/ES (ruta de IA viva y fallback) y revisión final del repo — sin cambiar precios, servicios ni horarios. El producto sigue siendo del participante.

| Herramienta Kiro | Uso |
|---|---|
| **Specs** (`.kiro/specs/`) | `requirements.md`, `design.md` y `tasks.md` guiaron cada sesión. Kiro los leyó al inicio de cada chat y trabajó contra los criterios de aceptación. |
| **Steering** (`.kiro/steering/`) | `product.md`, `tech.md` y `structure.md` mantuvieron a Kiro alineado con la visión del producto, las decisiones técnicas (sin framework, sin build step) y el layout del repo en cada sesión. |
| **Hook** (`.kiro/hooks/run-tests.json`) | Se dispara al guardar cualquier archivo en `public/js/` o `tests/` y corre la suite de tests, reportando pass/fail en la sesión activa. |
| **MCP server** (`.kiro/settings/mcp.json`) | `aura-catalogue` expone `list_services` y `free_slots` como herramientas que Kiro puede llamar directamente para verificar el catálogo sin leer el código. |

La diferencia respecto al vibe coding: Kiro no solo generó código — leyó los specs, respetó las decisiones de arquitectura del steering, y cada cambio fue verificado contra los criterios de aceptación antes de marcarse como completo.
