#!/usr/bin/env node
/**
 * mcp-aura.js — Aura MCP server (stdio transport)
 *
 * Exposes two read-only tools for Kiro and other MCP clients:
 *   list_services  — returns the full Salón Aura service catalogue
 *   free_slots     — returns free booking slots for a service on a date
 *
 * Protocol: JSON-RPC 2.0 over stdio (MCP spec 2024-11-05).
 *
 * Run:
 *   node server/mcp-aura.js
 */

'use strict';

const path    = require('path');
const catalog = require('../public/js/catalog.js');
const booking = require('../public/js/booking.js');

// ── Seed demo bookings so free_slots is accurate ──────────────────────────────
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
  { id:1, clientName:'Jennifer Perez',  serviceId:'haircut',  staffId:'ana',  date:TODAY,    time:'10:00', durationMin:60,  status:'confirmed', channel:'web', createdBy:'aura', createdAt:'2026-01-01T10:00:00Z' },
  { id:2, clientName:'Carlos Castillo', serviceId:'color',    staffId:'luis', date:TODAY,    time:'14:00', durationMin:120, status:'confirmed', channel:'web', createdBy:'aura', createdAt:'2026-01-01T09:30:00Z' },
  { id:3, clientName:'Ana García',      serviceId:'facial',   staffId:'ana',  date:TODAY,    time:'11:00', durationMin:75,  status:'confirmed', channel:'web', createdBy:'aura', createdAt:'2026-01-01T08:50:00Z' },
  { id:4, clientName:'Laura Martínez',  serviceId:'manicure', staffId:'ana',  date:TOMORROW, time:'09:00', durationMin:45,  status:'confirmed', channel:'whatsapp-demo', createdBy:'aura', createdAt:'2026-01-01T11:00:00Z' },
  { id:5, clientName:'Roberto Silva',   serviceId:'blowout',  staffId:'luis', date:TOMORROW, time:'13:00', durationMin:45,  status:'confirmed', channel:'web', createdBy:'aura', createdAt:'2026-01-01T10:15:00Z' },
]);

// ── MCP tool definitions ──────────────────────────────────────────────────────

const TOOLS = [
  {
    name:        'list_services',
    description: 'Return the full Salón Aura service catalogue with names (EN/ES), prices, and durations.',
    inputSchema: {
      type:       'object',
      properties: {},
      required:   [],
    },
  },
  {
    name:        'free_slots',
    description: 'Return available booking slots for a given service and date.',
    inputSchema: {
      type:       'object',
      properties: {
        serviceId: {
          type:        'string',
          description: 'Service ID: haircut | color | manicure | pedicure | facial | blowout',
          enum:        ['haircut', 'color', 'manicure', 'pedicure', 'facial', 'blowout'],
        },
        date: {
          type:        'string',
          description: 'Date in YYYY-MM-DD format',
          pattern:     '^\\d{4}-\\d{2}-\\d{2}$',
        },
      },
      required: ['serviceId', 'date'],
    },
  },
];

// ── Tool handlers ─────────────────────────────────────────────────────────────

function handleListServices() {
  const services = catalog.SERVICES.map(function (s) {
    return {
      id:          s.id,
      icon:        s.icon,
      name:        s.name,
      description: s.description,
      priceUSD:    s.priceUSD,
      durationMin: s.durationMin,
    };
  });
  return {
    business: catalog.BUSINESS,
    hours:    catalog.HOURS.label,
    services: services,
  };
}

function handleFreeSlots(args) {
  const { serviceId, date } = args || {};

  if (!serviceId || !date) {
    throw new Error('serviceId and date are required');
  }

  const svc = catalog.getService(serviceId);
  if (!svc) {
    throw new Error('Unknown serviceId: ' + serviceId);
  }

  const open  = catalog.isSalonOpen(date);
  const slots = open ? booking.getFreeSlots(serviceId, date) : [];

  return {
    serviceId,
    serviceName: svc.name,
    date,
    open,
    slots: slots.map(function (s) {
      return { time: s.time, staffId: s.staffId, staffName: s.staffName };
    }),
  };
}

// ── JSON-RPC over stdio ───────────────────────────────────────────────────────

function sendResponse(obj) {
  const json = JSON.stringify(obj);
  process.stdout.write(json + '\n');
}

function sendError(id, code, message) {
  sendResponse({ jsonrpc: '2.0', id: id, error: { code, message } });
}

function handleRequest(raw) {
  let req;
  try {
    req = JSON.parse(raw);
  } catch (e) {
    sendError(null, -32700, 'Parse error');
    return;
  }

  const { jsonrpc, id, method, params } = req;

  if (jsonrpc !== '2.0') {
    sendError(id, -32600, 'Invalid Request');
    return;
  }

  // ── initialize ──────────────────────────────────────────────
  if (method === 'initialize') {
    sendResponse({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities:    { tools: {} },
        serverInfo:      { name: 'mcp-aura', version: '1.0.0' },
      },
    });
    return;
  }

  // ── notifications/initialized (no response needed) ──────────
  if (method === 'notifications/initialized') return;

  // ── tools/list ──────────────────────────────────────────────
  if (method === 'tools/list') {
    sendResponse({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    return;
  }

  // ── tools/call ──────────────────────────────────────────────
  if (method === 'tools/call') {
    const toolName = (params && params.name) || '';
    const toolArgs = (params && params.arguments) || {};

    let content;
    try {
      if (toolName === 'list_services') {
        content = handleListServices();
      } else if (toolName === 'free_slots') {
        content = handleFreeSlots(toolArgs);
      } else {
        sendError(id, -32601, 'Unknown tool: ' + toolName);
        return;
      }
    } catch (err) {
      sendResponse({
        jsonrpc: '2.0', id,
        result: {
          content:   [{ type: 'text', text: 'Error: ' + err.message }],
          isError:   true,
        },
      });
      return;
    }

    sendResponse({
      jsonrpc: '2.0', id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(content, null, 2) }],
      },
    });
    return;
  }

  sendError(id, -32601, 'Method not found: ' + method);
}

// ── Wire stdin ────────────────────────────────────────────────────────────────
let _buf = '';

process.stdin.setEncoding('utf8');

process.stdin.on('data', function (chunk) {
  _buf += chunk;
  const lines = _buf.split('\n');
  _buf = lines.pop(); // keep incomplete line
  lines.forEach(function (line) {
    const trimmed = line.trim();
    if (trimmed) handleRequest(trimmed);
  });
});

process.stdin.on('end', function () {
  if (_buf.trim()) handleRequest(_buf.trim());
  process.exit(0);
});

process.on('SIGTERM', function () { process.exit(0); });
process.on('SIGINT',  function () { process.exit(0); });
