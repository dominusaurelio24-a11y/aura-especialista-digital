# Tech — Decisiones de arquitectura

## Stack

| Capa | Tecnología | Razón |
|---|---|---|
| Frontend | HTML + CSS + JS vanilla | Sin framework, sin build step — corre en GitHub Pages con cero instalación |
| Backend | Node.js + Express (~150 líneas) | Solo para proteger la API key de Gemini; sin ORM, sin base de datos |
| IA en vivo | Gemini free tier (Google AI Studio) | Gratuito, no requiere tarjeta, disponible desde Colombia |
| Datos | In-memory + localStorage | Demo; no requiere base de datos |
| Deploy frontend | GitHub Pages | Gratis, URL pública inmediata |
| Deploy backend | Render free tier | Gratis, suficiente para el demo |

## Reglas que no cambian

1. **Sin framework de JS** (no React, no Vue, no Svelte). El jurado debe poder abrir `index.html` y ver el sitio funcionar.
2. **Sin build step**. No hay webpack, vite ni compiladores. Los archivos `.js` y `.css` se sirven directamente.
3. **La API key de Gemini nunca toca el browser ni el repositorio.** Vive en `process.env.GEMINI_API_KEY` en el backend (Render). En desarrollo local, en un archivo `.env` que está en `.gitignore`.
4. **El agente por reglas es el fallback, no el demo.** El path principal usa Gemini. El fallback garantiza que la demo no se rompa si el backend está caído.
5. **Un solo catálogo de datos.** `catalog.js` es el único archivo que cambia para servir un segundo negocio. El agente, el booking y el panel no cambian.

## Estructura de archivos relevante para tech

```
public/
  index.html          ← sin scripts de build, sin imports de módulos externos
  css/
    main.css          ← variables CSS para el sistema visual (plum + amber)
    components.css    ← estilos de componentes reutilizables
  js/
    catalog.js        ← datos del salón (el único archivo que cambia por negocio)
    booking.js        ← lógica de slots (pura, sin DOM)
    agent.js          ← router de intents + agente por reglas
    chat.js           ← widget de chat (DOM)
    i18n.js           ← diccionario EN/ES + toggle
  i18n/
    en.json
    es.json
server/
  server.js           ← Express: /api/chat, /api/availability, /api/book
  mcp-aura.js         ← MCP server stdio (list_services, free_slots)
  package.json
  .env.example        ← GEMINI_API_KEY=your_key_here
tests/
  booking.test.js
  intents.test.js
```

## Convenciones de código

- Vanilla JS: funciones nombradas, sin clases innecesarias, sin `this` si se puede evitar.
- CSS: variables en `:root`, BEM para nombres de clases.
- Sin comentarios obvios. Comentar solo decisiones no evidentes.
- Accesibilidad básica: contraste WCAG AA, `alt` en imágenes, `aria-label` en botones de icono.
