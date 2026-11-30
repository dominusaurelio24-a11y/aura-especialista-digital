# Structure — Layout del repositorio

Referencia canónica del layout de archivos. Toda sesión de Kiro debe respetar esta estructura y no crear archivos fuera de ella sin actualizar este documento.

```
aura-especialista-digital/
│
├── .kiro/
│   ├── specs/
│   │   └── aura-especialista-digital/
│   │       ├── requirements.md        ← criterios de aceptación por requisito
│   │       ├── design.md              ← arquitectura, componentes, decisiones
│   │       └── tasks.md               ← tareas por sesión con estado [x]/[ ]
│   ├── steering/
│   │   ├── product.md                 ← qué es Aura, a quién sirve, tono
│   │   ├── tech.md                    ← stack, reglas que no cambian, convenciones
│   │   └── structure.md               ← este archivo
│   ├── hooks/
│   │   └── run-tests.json             ← hook: corre tests al guardar js/tests
│   └── settings/
│       └── mcp.json                   ← MCP server aura-catalogue
│
├── public/
│   ├── index.html                     ← sitio del salón (hero, servicios, horario, contacto)
│   ├── dashboard.html                 ← panel de la operadora
│   ├── css/
│   │   ├── main.css                   ← variables, reset, tipografía, layout
│   │   └── components.css             ← tarjetas, botones, widget de chat, dashboard
│   ├── js/
│   │   ├── catalog.js                 ← datos del salón (el único archivo que cambia por negocio)
│   │   ├── catalog-clinic.js          ← datos de la clínica (segundo negocio demo)
│   │   ├── booking.js                 ← lógica de slots (sin DOM)
│   │   ├── agent.js                   ← router de intents + agente por reglas
│   │   ├── chat.js                    ← widget de chat (DOM)
│   │   └── i18n.js                    ← toggle EN/ES + diccionario
│   └── i18n/
│       ├── en.json                    ← strings EN
│       └── es.json                    ← strings ES
│
├── server/
│   ├── server.js                      ← Express: /api/chat, /api/availability, /api/book
│   ├── mcp-aura.js                    ← MCP server stdio
│   ├── package.json
│   └── .env.example                   ← GEMINI_API_KEY=your_key_here
│
├── tests/
│   ├── booking.test.js                ← overlap, taken slot, reschedule, cancel
│   └── intents.test.js                ← 20 mensajes EN/ES → intent esperado
│
├── .gitignore                         ← node_modules, .env — NUNCA .kiro
├── LICENSE                            ← MIT
└── README.md                          ← qué es, cómo correr, URL demo, cómo se usó Kiro
```

## Reglas de estructura

- `.kiro/` **nunca** va en `.gitignore`. Es parte de la entrega Kiroween.
- `server/.env` **siempre** va en `.gitignore`. La key de Gemini no toca el repo.
- `public/js/catalog.js` es el único archivo de datos del negocio. El agente lo importa; el backend también lo usa (mismo módulo). Para el segundo negocio se usa `catalog-clinic.js` en su lugar — sin tocar nada más.
- Todos los archivos JS del frontend son scripts clásicos (no ES modules), cargados con `<script src="...">` en orden en el HTML. Sin `import`/`export` en el browser.
