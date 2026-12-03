/**
 * agent.js — Aura rule-based agent + intent detection
 *
 * Responsibilities:
 *   1. detectIntent(message)      → intent string
 *   2. detectLang(message)        → 'en' | 'es'
 *   3. processMessage(message, conversationState, bookingModule) → { reply, state }
 *
 * The agent is STATELESS per turn: all conversation state lives in the
 * `conversationState` object the caller keeps and passes back each turn.
 * This makes it usable in both the browser and Node backend without shared globals.
 *
 * Used by: browser (script tag, after catalog.js + booking.js) and Node (require).
 * No ES module syntax.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    var catalog = require('./catalog.js');
    module.exports = factory(catalog);
  } else {
    root.AuraAgent = factory(root.AuraCatalog);
  }
}(typeof self !== 'undefined' ? self : this, function (catalog) {

  'use strict';

  // ── Intent patterns ───────────────────────────────────────────────────────
  // Each entry: { intent, patterns: [regex] }
  // Evaluated in order; first match wins.

  var INTENT_RULES = [
    {
      intent: 'cancel',
      patterns: [
        /\bcancell?\b/i,
        /\bcancelar\b/i,
        /\bcancel(ar)?\s+(mi|my|la|the)?\s*(cita|appointment|reserva|booking)/i,
        // Conjugated verb + object ("cancela mi reserva", "cancelo mi
        // cita", "cancel my booking"): the infinitive patterns above
        // never match these, so lookup's "mi reserva" used to steal
        // them (re-QA 3 dic 09:49, tercera vuelta).
        /\bcancel\w*\s+(mi|my|la|el|the)?\s*(cita|reserva|turno|appointment|booking)/i,
        /\b(cancela|cancelo|cancele|cancelen|anular|anula|anulo|anule)\b/i,
        /\beliminar\s+(mi|la)?\s*(cita|reserva)/i,
        /\bdelete\s+(my\s+)?(appointment|booking)/i,
        /\bquiero\s+cancelar/i,
        /\bi\s+want\s+to\s+cancel/i,
        /\bneed\s+to\s+cancel/i,
        /\bnecesito\s+cancelar/i,
      ],
    },
    {
      intent: 'reschedule',
      patterns: [
        /\breschedul/i,
        /\bcambiar\s+(la\s+)?(fecha|hora|cita|reserva)/i,
        /\bmover\s+(la\s+)?(cita|reserva)/i,
        /\bcambio\s+de\s+(hora|fecha)/i,
        /\bmove\s+(my\s+)?(appointment|booking)/i,
        /\bchange\s+(my\s+)?(appointment|booking|date|time)/i,
        /\bquiero\s+cambiar\s+(mi\s+)?(cita|reserva)/i,
        /\bi\s+need\s+to\s+(move|change|reschedule)/i,
        /\bnecesito\s+(cambiar|mover)\s+(mi\s+)?(cita|reserva)/i,
      ],
    },
    {
      intent: 'lookup',
      patterns: [
        /\b(do\s+i\s+have|have\s+i|check\s+my|show\s+my|see\s+my|find\s+my|look\s+up\s+my)\b/i,
        /\bany\s+booking(s)?\s+(under|for|for\s+me)\b/i,
        /\b(tengo\s+(una\s+)?(cita|reserva)|tienes?\s+mi\s+(cita|reserva)|ver\s+mi\s+(cita|reserva)|consultar\s+mi\s+(cita|reserva)|revisar\s+mi\s+(cita|reserva)|mi\s+(cita|reserva))\b/i,
      ],
    },
    {
      intent: 'book',
      patterns: [
        /\b(book|reserve|schedule|make)\s+an?\s+(appointment|booking|reserv)/i,
        /\b(book|reserve|schedule)\b/i,
        /\bmake\s+an?\s+appointment/i,
        /\bi\s+(want|would like|need|'d like)\s+to\s+(book|schedule|reserve|get)/i,
        /\b(reservar|agendar|hacer|pedir)\s+(una?\s+)?(cita|reserva|turno)/i,
        /\bquiero\s+(una?\s+)?(cita|reserva|turno|corte|color|manicura|pedicura|facial|peinado|limpieza|blanqueamiento|examen)/i,
        /\bme\s+gustar[íi]a\s+(reservar|agendar|una?\s+cita)/i,
        /\bnecesito\s+(una?\s+)?(cita|turno)/i,
        /\bpuedo\s+(reservar|agendar|hacer\s+una\s+cita)/i,
        /\bcan\s+i\s+(book|schedule|reserve|get\s+an\s+appointment)/i,
        /\bturno\b/i,
        /\bappointment\b/i,
      ],
    },
    {
      intent: 'human',
      patterns: [
        /\b(speak|talk|chat)\s+(to|with)\s+(a\s+)?(human|person|someone|agent|staff|employee)/i,
        /\b(hablar|habla)\s+con\s+(una?\s+)?(persona|humano|empleado|encargado|dueño)/i,
        /\btransfer(ir)?\s+(me\s+)?(to\s+a\s+human|con\s+alguien)/i,
        /\bquiero\s+hablar\s+con\s+(alguien|una\s+persona)/i,
        /\bneed\s+(a\s+)?(human|person|someone)\b/i,
        /\bcomunicarme\s+con\s+alguien/i,
        /\bpas[ae](rme|me)\s+(con\s+alguien|a\s+un\s+humano)/i,
        /\bcontact\s+(the\s+)?(salon|staff|owner)\b/i,
      ],
    },
    {
      intent: 'faq',
      patterns: [
        // prices
        /\b(how much|what('s| is|'s the)\s+the?\s+price|cost|precio|cuánto\s+(cuesta|vale|cobran))/i,
        /\bprice(s)?\b/i,
        /\bprecios?\b/i,
        // services
        /\b(what\s+(services?|do\s+you\s+offer|do\s+you\s+have)|servicios?|qué\s+(hacen|ofrecen|tienen))/i,
        /\bdo\s+you\s+(do|offer|have)\b/i,
        // duration
        /\b(how long|cuánto\s+tiempo|duración|dura|takes?|tarda)/i,
        // hours
        /\b(hours?|horario|hora(s)?\s+de\s+atención|open|cierra|abre|schedule|when\s+(are\s+you\s+open|do\s+you\s+open))/i,
        /\b(what\s+time|a\s+qué\s+hora)\b/i,
        // location
        /\b(where|address|ubicación|dirección|cómo\s+llegar|how\s+to\s+get\s+there)\b/i,
        /\b(location|dónde\s+(están|quedan|queda|es))\b/i,
        // phone
        /\b(phone|teléfono|número|llamar|contact\s+(info|number))\b/i,
        // staff
        /\b(who\s+(does|works|is)|quién\s+(hace|trabaja|atiende))\b/i,
        // specific services by name
        /\b(haircut|corte|color|highlights?|mechas|manicure|manicura|pedicure|pedicura|facial|blowout|peinado|cleaning|limpieza|whitening|blanqueamiento|checkup|examen|dental)\b/i,
      ],
    },
    {
      intent: 'other',
      patterns: [/.*/],   // catch-all — always last
    },
  ];

  // ── Language detection ────────────────────────────────────────────────────

  var ES_MARKERS = [
    /\b(hola|gracias|por\s+favor|buenos?\s+(días|tardes|noches)|quiero|necesito|puedo|cómo|cuándo|dónde|qué|cuánto|tengo|hacer|me\s+gustaría|hay|están|tienen)\b/i,
    /[áéíóúüñ¿¡]/,
    /\b(una?|el|la|los|las|de|del|con|para|que|se|mi|tu|su)\b/i,
  ];

  /**
   * Detect the language of a message.
   * Returns 'es' if two or more Spanish markers match, otherwise 'en'.
   */
  function detectLang(message) {
    var hits = ES_MARKERS.filter(function (re) { return re.test(message); }).length;
    return hits >= 2 ? 'es' : 'en';
  }

  // ── Intent detection ──────────────────────────────────────────────────────

  /**
   * Detect intent from a user message.
   * Returns one of: 'faq' | 'book' | 'reschedule' | 'cancel' | 'human' | 'lookup' | 'other'
   */
  function detectIntent(message) {
    var msg = (message || '').trim();
    for (var i = 0; i < INTENT_RULES.length; i++) {
      var rule = INTENT_RULES[i];
      for (var j = 0; j < rule.patterns.length; j++) {
        if (rule.patterns[j].test(msg)) {
          return rule.intent;
        }
      }
    }
    return 'other';
  }

  // ── Service extraction helpers ────────────────────────────────────────────

  // Static aliases optimised for Salón Aura (kept for backwards compat and speed)
  var SERVICE_ALIASES = {
    haircut:  [/\b(haircut|corte|cut|pelo|cabello|hair)\b/i],
    color:    [/\b(color(ing)?|colour|highlights?|mechas|balayage|tinte|tint|dye)\b/i],
    manicure: [/\b(manicure|manicura|nails?|uñas)\b/i],
    pedicure: [/\b(pedicure|pedicura|feet|foot|pies)\b/i],
    facial:   [/\b(facial|face|rostro|cara|skin)\b/i],
    blowout:  [/\b(blowout|blow.?dry|blow|peinado|secado|style|styling)\b/i],
    // Clínica Sonrisa
    cleaning: [/\b(cleaning|limpieza|clean)\b/i],
    whitening:[/\b(whitening|blanqueamiento|blanche|whiten)\b/i],
    checkup:  [/\b(checkup|check.?up|exam|examen|x.?ray|radiograf|diagnos)/i],
  };

  function extractService(message) {
    var msg = message || '';
    // 1. Try static aliases first (fast, handles common synonyms)
    var ids = Object.keys(SERVICE_ALIASES);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      // Only match alias if that service ID exists in the current catalog
      if (!catalog.getService(id)) continue;
      var aliases = SERVICE_ALIASES[id];
      for (var j = 0; j < aliases.length; j++) {
        if (aliases[j].test(msg)) return id;
      }
    }
    // 2. Dynamic fallback: match against catalog service names (EN + ES)
    for (var k = 0; k < catalog.SERVICES.length; k++) {
      var svc = catalog.SERVICES[k];
      var nameEn = svc.name.en.toLowerCase();
      var nameEs = svc.name.es.toLowerCase();
      var msgLow = msg.toLowerCase();
      if (msgLow.indexOf(nameEn) !== -1 || msgLow.indexOf(nameEs) !== -1) {
        return svc.id;
      }
      // Also match the first word of each name (e.g. "dental" for "Dental Cleaning")
      var firstWordEn = nameEn.split(' ')[0];
      var firstWordEs = nameEs.split(' ')[0];
      if (firstWordEn.length > 3 && msgLow.indexOf(firstWordEn) !== -1) return svc.id;
      if (firstWordEs.length > 3 && msgLow.indexOf(firstWordEs) !== -1) return svc.id;
    }
    return null;
  }

  // Date/time extraction helpers (simple patterns for demo)
  function extractDate(message) {
    // ISO date YYYY-MM-DD
    var iso = message.match(/(\d{4}-\d{2}-\d{2})/);
    if (iso) return iso[1];
    return null;
  }

  function extractTime(message) {
    // HH:MM or H:MM or "10 am" / "10am"
    var t1 = message.match(/\b(\d{1,2}):(\d{2})\b/);
    if (t1) {
      return pad(parseInt(t1[1], 10)) + ':' + t1[2];
    }
    var t2 = message.match(/\b(\d{1,2})\s*(am|pm)\b/i);
    if (t2) {
      var h = parseInt(t2[1], 10);
      if (t2[2].toLowerCase() === 'pm' && h < 12) h += 12;
      if (t2[2].toLowerCase() === 'am' && h === 12) h = 0;
      return pad(h) + ':00';
    }
    return null;
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /**
   * Extract a client name from a message that may also contain a date
   * and intent words ("Please cancel my booking for QA Test on
   * 2026-12-08", "Cancel booking: QA Test, 2026-12-08").
   * The booking lookup matches by substring, so a date — or the intent
   * scaffold ("cancel my booking for", "Cancel booking:") or a trailing
   * comma — left inside the name never matches. Strip ISO dates
   * (YYYY-MM-DD), punctuation and a leading intent scaffold first.
   * Name particles (de, del, la…) inside the name are kept.
   * Returns '' when nothing is left (no details given, or date-only —
   * lookup then matches by date).
   */
  function extractName(message) {
    var s = (message || '')
      .replace(/\d{4}-\d{2}-\d{2}/g, ' ')   // ISO dates
      .replace(/[,;:]/g, ' ')                // punctuation
      .replace(/\s+/g, ' ')
      .trim();
    // Strip a leading intent scaffold, one layer at a time, so only the
    // client name is left ("Please cancel my booking for QA Test on"
    // → "QA Test"; "Cancel booking: QA Test" → "QA Test").
    s = s
      .replace(/^(please|por favor)\s+/i, '')
      .replace(/^(i\s+want\s+to|i\s+need\s+to|quiero|necesito|me\s+gustar[ií]a)\s+/i, '')
      .replace(/^(cancel|cancela|cancelo|cancele|cancelen|cancelar|cancelling|delete|eliminar|anular|anula|anulo|anule|reschedule|reprogramar|cambiar|mover|move|change)\s+/i, '')
      .replace(/^(my|mi|the|la|el|a|an)\s+/i, '')
      .replace(/^(booking|appointment|cita|reserva|turno)\s+/i, '')
      .replace(/^(for|para|on|en|under|de|del|a\s+nombre\s+de)\s+/i, '')
      .replace(/\s+(for|para|on|en|under)$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    return s;
  }

  // ── Reply builders ────────────────────────────────────────────────────────

  /** Build a service list string from the catalog at call time (catalog-agnostic). */
  function _serviceListEn() {
    return catalog.SERVICES.map(function (s) {
      return '**' + s.name.en + '** ($' + s.priceUSD + ' · ' + s.durationMin + ' min)';
    }).join(', ');
  }
  function _serviceListEs() {
    return catalog.SERVICES.map(function (s) {
      return '**' + s.name.es + '** ($' + s.priceUSD + ' · ' + s.durationMin + ' min)';
    }).join(', ');
  }
  function _serviceNamesEn() {
    return catalog.SERVICES.map(function (s) { return s.name.en; }).join(', ');
  }
  function _serviceNamesEs() {
    return catalog.SERVICES.map(function (s) { return s.name.es; }).join(', ');
  }

  var R = {
    en: {
      greeting:        function () { return "Hi! I'm **Aura** ✨, the AI receptionist of **" + catalog.BUSINESS.name + "**. How can I help you today?"; },
      faqServices:     function () { return "We offer: " + _serviceListEn() + "."; },
      faqHours:        function () { return "We're open **" + catalog.HOURS.label.en + "**."; },
      faqAddress:      function () { return "You'll find us at **" + catalog.BUSINESS.address + "**. Phone: " + catalog.BUSINESS.phone + "."; },
      faqPhone:        function () { return "Our number is **" + catalog.BUSINESS.phone + "**. You can also book right here in the chat!"; },
      askService:      function () { return "I'd love to help you book! Which service would you like? " + _serviceNamesEn() + "?"; },
      askDate:         "What date works for you? (e.g. 2026-12-05)",
      askTime:         "What time would you prefer? Available slots are every 30 minutes from " + catalog.HOURS.openTime + " to " + catalog.HOURS.closeTime + ".",
      askName:         "Almost there! What name should I put the booking under?",
      confirmBooking:  function (b, svc, lang) {
        return '✅ **Booking confirmed!**\n\n' +
          '- **Service:** ' + svc.name.en + '\n' +
          '- **Date:** ' + b.date + '\n' +
          '- **Time:** ' + b.time + '\n' +
          '- **Staff:** ' + b.staffId.charAt(0).toUpperCase() + b.staffId.slice(1) + '\n' +
          '- **Name:** ' + b.clientName + '\n\n' +
          'See you then! 💜';
      },
      slotTaken:       "That slot is already taken. Here are the nearest available options:",
      slotTakenNone:   function () { return "Sorry, no slots are available in the next 7 days for that service. Please call us at " + catalog.BUSINESS.phone + "."; },
      cancelAskName:   "Sure! What name and date is the appointment under?",
      cancelDone:      function (b, svc) {
        return '✅ Your **' + svc.name.en + '** appointment on **' + b.date + ' at ' + b.time + '** has been cancelled.';
      },
      cancelNotFound:  "I couldn't find an active booking under that name. Could you double-check the name or date?",
      rescheduleAskNew:"What new date and time would you like? (e.g. 2026-12-06 at 11:00)",
      rescheduleDone:  function (b, svc) {
        return '✅ Rescheduled! Your new **' + svc.name.en + '** appointment:\n\n' +
          '- **Date:** ' + b.date + '\n- **Time:** ' + b.time + '\n- **Staff:** ' + b.staffId.charAt(0).toUpperCase() + b.staffId.slice(1);
      },
      humanHandoff:    "Of course! I'm flagging this conversation for one of our team members. We'll be with you shortly. 🧡",
      dontKnow:        "I'm not sure about that — it's outside what I can help with. Would you like me to connect you with one of our staff members?",
      closed:          function () { return "We're closed on that day (" + catalog.HOURS.label.en.split('.')[0] + "). Would you like to pick another date?"; },
      svcNotFound:     function () { return "I didn't catch which service you'd like. We offer: " + _serviceNamesEn() + "."; },
      altSlots:        function (slots) {
        return slots.map(function (s) {
          return '• ' + s.date + ' at ' + s.time + ' with ' + s.staffName;
        }).join('\n');
      },
    },
    es: {
      greeting:        function () { return "¡Hola! Soy **Aura** ✨, la recepcionista de **" + catalog.BUSINESS.name + "**. ¿En qué te puedo ayudar hoy?"; },
      faqServices:     function () { return "Ofrecemos: " + _serviceListEs() + "."; },
      faqHours:        function () { return "Atendemos **" + catalog.HOURS.label.es + "**."; },
      faqAddress:      function () { return "Estamos en **" + catalog.BUSINESS.address + "**. Teléfono: " + catalog.BUSINESS.phone + "."; },
      faqPhone:        function () { return "Nuestro número es **" + catalog.BUSINESS.phone + "**. ¡También puedes reservar aquí mismo en el chat!"; },
      askService:      function () { return "¡Con gusto te ayudo a reservar! ¿Qué servicio deseas? " + _serviceNamesEs() + "."; },
      askDate:         "¿Qué fecha te queda bien? (ej. 2026-12-05)",
      askTime:         function () { return "¿A qué hora prefieres? Los turnos están disponibles cada 30 minutos de " + catalog.HOURS.openTime + " a " + catalog.HOURS.closeTime + "."; },
      askName:         "¡Ya casi! ¿A nombre de quién hago la reserva?",
      confirmBooking:  function (b, svc) {
        return '✅ **¡Cita confirmada!**\n\n' +
          '- **Servicio:** ' + svc.name.es + '\n' +
          '- **Fecha:** ' + b.date + '\n' +
          '- **Hora:** ' + b.time + '\n' +
          '- **Estilista:** ' + b.staffId.charAt(0).toUpperCase() + b.staffId.slice(1) + '\n' +
          '- **Nombre:** ' + b.clientName + '\n\n' +
          '¡Te esperamos! 💜';
      },
      slotTaken:       "Ese turno ya está ocupado. Aquí tienes las opciones más próximas disponibles:",
      slotTakenNone:   function () { return "Lo sentimos, no hay turnos disponibles en los próximos 7 días para ese servicio. Por favor llámanos al " + catalog.BUSINESS.phone + "."; },
      cancelAskName:   "¡Claro! ¿A nombre de quién y en qué fecha está la cita?",
      cancelDone:      function (b, svc) {
        return '✅ Tu cita de **' + svc.name.es + '** del **' + b.date + ' a las ' + b.time + '** ha sido cancelada.';
      },
      cancelNotFound:  "No encontré una cita activa con ese nombre. ¿Podrías verificar el nombre o la fecha?",
      rescheduleAskNew:"¿A qué nueva fecha y hora quieres cambiarla? (ej. 2026-12-06 a las 11:00)",
      rescheduleDone:  function (b, svc) {
        return '✅ ¡Reagendado! Tu nueva cita de **' + svc.name.es + '**:\n\n' +
          '- **Fecha:** ' + b.date + '\n- **Hora:** ' + b.time + '\n- **Profesional:** ' + b.staffId.charAt(0).toUpperCase() + b.staffId.slice(1);
      },
      humanHandoff:    "¡Por supuesto! Voy a marcar esta conversación para que uno de nuestros colaboradores te atienda. Estaremos contigo en breve. 🧡",
      dontKnow:        "No tengo información sobre eso. ¿Te gustaría que te comunique con uno de nuestros colaboradores?",
      closed:          function () { return "Estamos cerrados ese día (" + catalog.HOURS.label.es.split('.')[0] + "). ¿Deseas elegir otra fecha?"; },
      svcNotFound:     function () { return "No entendí qué servicio deseas. Ofrecemos: " + _serviceNamesEs() + "."; },
      altSlots:        function (slots) {
        return slots.map(function (s) {
          return '• ' + s.date + ' a las ' + s.time + ' con ' + s.staffName;
        }).join('\n');
      },
    },
  };

  // ── FAQ handler ───────────────────────────────────────────────────────────

  function handleFaq(message, lang) {
    var msg = message.toLowerCase();
    var t = R[lang];

    // Price / services list
    if (/price|cost|how much|cuánto|precio|vale|cobra/.test(msg) ||
        /service|what do you|qué (hacen|ofrecen|tienen|servicios)/.test(msg)) {
      return t.faqServices();
    }

    // Specific service info
    var svcId = extractService(message);
    if (svcId) {
      var svc = catalog.getService(svcId);
      if (svc) {
        if (lang === 'es') {
          return '**' + svc.name.es + '**: ' + svc.description.es +
            ' — $' + svc.priceUSD + ' USD, ' + svc.durationMin + ' min.';
        }
        return '**' + svc.name.en + '**: ' + svc.description.en +
          ' — $' + svc.priceUSD + ' USD, ' + svc.durationMin + ' min.';
      }
    }

    // Hours
    if (/hour|horario|open|cierra|abre|schedule|when|a qué hora|what time/.test(msg)) {
      return t.faqHours();
    }

    // Location / address
    if (/where|address|ubicación|dirección|cómo llegar|location|dónde/.test(msg)) {
      return t.faqAddress();
    }

    // Phone
    if (/phone|teléfono|número|llamar|contact/.test(msg)) {
      return t.faqPhone();
    }

    // Duration
    if (/how long|cuánto tiempo|dura|duración|takes|tarda/.test(msg)) {
      return t.faqServices();
    }

    // General fallback for FAQ
    return t.faqServices();
  }

  // ── Booking flow ──────────────────────────────────────────────────────────
  // State machine stages for multi-turn booking:
  //   idle → ask_service → ask_date → ask_time → ask_name → confirming → done

  function handleBook(message, state, bookingModule, lang) {
    var t   = R[lang];
    var msg = message || '';

    // ── Stage: need service ──
    if (!state.bookingFlow.serviceId) {
      var svcId = extractService(msg);
      if (!svcId) {
        return { reply: t.svcNotFound(), state: state };
      }
      state.bookingFlow.serviceId = svcId;
    }

    // ── Stage: need date ──
    if (!state.bookingFlow.date) {
      var date = extractDate(msg);
      if (!date) {
        return { reply: t.askDate, state: state };
      }
      if (!catalog.isSalonOpen(date)) {
        return { reply: t.closed(), state: state };
      }
      state.bookingFlow.date = date;
    }

    // ── Stage: need time ──
    if (!state.bookingFlow.time) {
      var time = extractTime(msg);
      if (!time) {
        return { reply: (typeof t.askTime === 'function' ? t.askTime() : t.askTime), state: state };
      }

      // Try to find a free staff member for that slot
      var svcId2 = state.bookingFlow.serviceId;
      var date2  = state.bookingFlow.date;
      var freeSlots = bookingModule.getFreeSlots(svcId2, date2);
      var match = freeSlots.find(function (s) { return s.time === time; });

      if (!match) {
        // Slot is taken — offer alternatives
        var alts = bookingModule.getNearestFreeSlots(svcId2, date2, 7, 3);
        if (alts.length === 0) {
          return { reply: (typeof t.slotTakenNone === 'function' ? t.slotTakenNone() : t.slotTakenNone), state: resetFlow(state) };
        }
        var altMsg = t.slotTaken + '\n' + t.altSlots(alts) + '\n\n' +
          (lang === 'es' ? '¿Alguna de estas opciones te funciona?' : 'Would any of these work for you?');
        // Reset time so the user can pick one of the alternatives
        state.bookingFlow.date = null;
        state.bookingFlow.time = null;
        return { reply: altMsg, state: state };
      }

      state.bookingFlow.time    = time;
      state.bookingFlow.staffId = match.staffId;
      // Name must come in a separate turn — ask for it now
      return { reply: t.askName, state: state };
    }

    // ── Stage: need name ──
    if (!state.bookingFlow.clientName) {
      // Accept the current message as the client name directly —
      // intent detection was bypassed upstream when we're in this stage.
      var trimmedName = msg.trim();
      if (trimmedName) {
        state.bookingFlow.clientName = trimmedName;
      } else {
        return { reply: t.askName, state: state };
      }
    }

    // ── All data collected — create booking ──
    if (state.bookingFlow.serviceId &&
        state.bookingFlow.date &&
        state.bookingFlow.time &&
        state.bookingFlow.clientName) {

      var result = bookingModule.createBooking({
        clientName: state.bookingFlow.clientName,
        serviceId:  state.bookingFlow.serviceId,
        staffId:    state.bookingFlow.staffId,
        date:       state.bookingFlow.date,
        time:       state.bookingFlow.time,
        channel:    state.channel || 'web',
        createdBy:  'aura',
      });

      if (result.ok) {
        var svc = catalog.getService(state.bookingFlow.serviceId);
        var reply = t.confirmBooking(result.booking, svc, lang);
        return { reply: reply, state: resetFlow(state), booking: result.booking };
      } else {
        // Validation failed (closed day, overlap after earlier check, etc.)
        return { reply: (lang === 'es' ? 'No pude confirmar la cita: ' : 'Could not confirm booking: ') + result.error, state: resetFlow(state) };
      }
    }

    // Ask for next missing piece
    if (!state.bookingFlow.serviceId) return { reply: t.askService(), state: state };
    if (!state.bookingFlow.date)      return { reply: t.askDate,    state: state };
    if (!state.bookingFlow.time)      return { reply: (typeof t.askTime === 'function' ? t.askTime() : t.askTime), state: state };
    return { reply: t.askName, state: state };
  }

  // ── Cancel flow ───────────────────────────────────────────────────────────

  function handleCancel(message, state, bookingModule, lang) {
    var t = R[lang];

    // The details may already be in this message — first turn or later
    // ("Please cancel my booking for QA Test on 2026-12-08"). Try the
    // lookup first instead of discarding them and asking again.
    var name = extractName(message);
    var date = extractDate(message);
    if (name || date) {
      var matches = bookingModule.findBookings(name, date || undefined);
      if (matches.length > 0) {
        var target = matches[0];
        var cr = bookingModule.cancelBooking(target.id);
        if (cr.ok) {
          var svc = catalog.getService(target.serviceId);
          return {
            reply: t.cancelDone(cr.booking, svc),
            state: resetCancelFlow(state),
            cancelledBooking: cr.booking,
          };
        }
      }
      // Details given but nothing matched: if we already asked once,
      // say so; otherwise ask now (the user may have given a partial
      // name, e.g. "Quiero cancelar mi cita para otro día").
      if (state.cancelFlow.awaitingDetails) {
        return { reply: t.cancelNotFound, state: resetCancelFlow(state) };
      }
      state.cancelFlow.awaitingDetails = true;
      return { reply: t.cancelAskName, state: state };
    }

    if (!state.cancelFlow.awaitingDetails) {
      state.cancelFlow.awaitingDetails = true;
      return { reply: t.cancelAskName, state: state };
    }

    return { reply: t.cancelNotFound, state: resetCancelFlow(state) };
  }

  // ── Reschedule flow ───────────────────────────────────────────────────────

  function handleReschedule(message, state, bookingModule, lang) {
    var t = R[lang];

    // Step 1: find the booking to move. The name/date may already be in
    // this message — try the lookup first instead of discarding them.
    if (!state.rescheduleFlow.targetId) {
      var name = extractName(message);
      var date = extractDate(message);
      if (name || date) {
        var matches = bookingModule.findBookings(name, date || undefined);
        if (matches.length > 0) {
          state.rescheduleFlow.targetId = matches[0].id;
          return { reply: t.rescheduleAskNew, state: state };
        }
        // Nothing matched: if we already asked once, say so; otherwise
        // ask now (the user may not have given a name yet).
        if (state.rescheduleFlow.awaitingName) {
          return { reply: t.cancelNotFound, state: resetRescheduleFlow(state) };
        }
      }

      if (!state.rescheduleFlow.awaitingName) {
        state.rescheduleFlow.awaitingName = true;
        return { reply: t.cancelAskName, state: state }; // reuse "what name & date?"
      }

      return { reply: t.cancelNotFound, state: resetRescheduleFlow(state) };
    }

    // Step 2: get new date + time
    var newDate = extractDate(message);
    var newTime = extractTime(message);

    if (!newDate || !newTime) {
      return { reply: t.rescheduleAskNew, state: state };
    }

    var rs = bookingModule.rescheduleBooking(state.rescheduleFlow.targetId, {
      date: newDate,
      time: newTime,
    });

    if (!rs.ok) {
      // Slot taken — offer alternatives
      var targetBooking = bookingModule.getAllBookings().find(function (b) {
        return b.id === state.rescheduleFlow.targetId;
      });
      var svcIdForAlts = targetBooking ? targetBooking.serviceId : null;
      var alts = svcIdForAlts
        ? bookingModule.getNearestFreeSlots(svcIdForAlts, newDate, 7, 3)
        : [];

      var errMsg = (lang === 'es'
        ? 'No pude reagendar: ' + rs.error
        : 'Could not reschedule: ' + rs.error);

      if (alts.length > 0) {
        errMsg += '\n\n' + (lang === 'es' ? 'Opciones disponibles:\n' : 'Available options:\n') + t.altSlots(alts);
      }

      return { reply: errMsg, state: resetRescheduleFlow(state) };
    }

    var svc = catalog.getService(
      bookingModule.getAllBookings().find(function (b) { return b.id === rs.booking.id; }).serviceId
    );
    return {
      reply: t.rescheduleDone(rs.booking, svc),
      state: resetRescheduleFlow(state),
      rescheduledBooking: rs.booking,
    };
  }

  // ── Lookup flow ("Do I have a booking?") ───────────────────────────────
  // Answers from the local store, so the widget can confirm a booking
  // even when the live-AI backend is awake (Gemini never sees the store).
  // Returns the booking so the caller can render its card.

  function handleLookup(message, state, bookingModule, lang) {
    var t = R[lang];
    var name = extractName(message);
    var date = extractDate(message);

    // A bare question ("Do I have a booking?", "¿Tengo una cita?")
    // carries no name: strip the question words and, if nothing is
    // left, treat it as a list-all request.
    var nameKey = name
      .replace(/\b(do|does|did|i|have|has|a|an|the|my|booking|appointment|reservation|tengo|tienes|tiene|hay|una|un|cita|reserva|mi|nombre|de|del)\b/gi, ' ')
      .replace(/[^a-z0-9áéíóúüñ ]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // No name and no date: list every active booking.
    if (!nameKey && !date) {
      var all = bookingModule.getAllBookings().filter(function (b) { return b.status === 'confirmed'; });
      if (all.length === 0) {
        return { reply: (lang === 'es'
          ? 'No tienes ninguna cita activa en este momento. ¿Te gustaría reservar una?'
          : 'You have no active bookings right now. Would you like to book one?'), state: state };
      }
      var latest = all[all.length - 1];
      var svcAll = catalog.getService(latest.serviceId);
      var list = all.map(function (b) {
        var s = catalog.getService(b.serviceId);
        return '• ' + (s ? s.name[lang] : b.serviceId) + ' — ' + b.date + ' ' + b.time + ' (' + b.clientName + ')';
      }).join('\n');
      var replyAll = (lang === 'es'
        ? '✅ Sí, tienes ' + all.length + (all.length === 1 ? ' cita activa:\n\n' : ' citas activas:\n\n')
        : '✅ Yes, you have ' + all.length + (all.length === 1 ? ' active booking:\n\n' : ' active bookings:\n\n')) + list;
      return { reply: replyAll, state: state, booking: latest };
    }

    var matches = bookingModule.findBookings(name, date || undefined);
    if (matches.length === 0) {
      return { reply: t.cancelNotFound, state: state };
    }

    var b = matches[0];
    var svc = catalog.getService(b.serviceId);
    var reply = (lang === 'es'
      ? '✅ Sí, tienes una cita activa:\n\n- **Servicio:** ' + svc.name.es + '\n- **Fecha:** ' + b.date + '\n- **Hora:** ' + b.time + '\n- **Estilista:** ' + b.staffId.charAt(0).toUpperCase() + b.staffId.slice(1) + '\n- **Nombre:** ' + b.clientName
      : '✅ Yes, you have an active booking:\n\n- **Service:** ' + svc.name.en + '\n- **Date:** ' + b.date + '\n- **Time:** ' + b.time + '\n- **Staff:** ' + b.staffId.charAt(0).toUpperCase() + b.staffId.slice(1) + '\n- **Name:** ' + b.clientName);
    return { reply: reply, state: state, booking: b };
  }

  // ── State helpers ─────────────────────────────────────────────────────────

  function freshState(channel) {
    return {
      lang:            null,   // set on first message
      intent:          null,
      channel:         channel || 'web',
      bookingFlow:     emptyBookingFlow(),
      cancelFlow:      { awaitingDetails: false },
      rescheduleFlow:  { awaitingName: false, targetId: null },
      needsHuman:      false,
    };
  }

  function emptyBookingFlow() {
    return { serviceId: null, date: null, time: null, staffId: null, clientName: null };
  }

  function resetFlow(state) {
    state.bookingFlow    = emptyBookingFlow();
    state.intent         = null;
    return state;
  }

  function resetCancelFlow(state) {
    state.cancelFlow = { awaitingDetails: false };
    state.intent     = null;
    return state;
  }

  function resetRescheduleFlow(state) {
    state.rescheduleFlow = { awaitingName: false, targetId: null };
    state.intent         = null;
    return state;
  }

  // ── Main entry point ──────────────────────────────────────────────────────

  /**
   * Process one user message.
   *
   * @param {string}        message        — raw user text
   * @param {object}        state          — conversation state (from freshState() or previous turn)
   * @param {object}        bookingModule  — AuraBooking instance
   * @param {string}        [langHint]     — site language ('en' | 'es') passed by
   *   the widget (chat.js reads it from AuraI18n). The user toggled it
   *   explicitly, so it wins over the language locked on the first
   *   message: without it, a session that started in English keeps
   *   answering booking questions in English even after the site is
   *   switched to Spanish (re-QA 3 dic 09:49, tercera vuelta).
   *   Without a hint (Node/backend), the language is detected from the
   *   message and locked as before.
   * @returns {{ reply: string, state: object, intent: string, lang: string, booking?: object }}
   */
  function processMessage(message, state, bookingModule, langHint) {
    var msg = (message || '').trim();

    // Detect / lock language on first message — or follow the site
    // language when the widget passes it.
    var lang;
    if (langHint === 'en' || langHint === 'es') {
      lang = langHint;
      state.lang = lang;
    } else {
      lang = state.lang || detectLang(msg);
      state.lang = lang;
    }

    var t = R[lang];

    // Empty message → greeting
    if (!msg) {
      return { reply: t.greeting(), state: state, intent: 'other', lang: lang };
    }

    // Detect intent (unless we're mid-flow, where intent is already locked)
    var intent = state.intent;

    // If we are mid booking-flow waiting for a name, treat the message as a name
    // without re-running intent detection (names look like 'other' to the classifier).
    var midBookingAwaitingName = (
      intent === 'book' &&
      state.bookingFlow.serviceId &&
      state.bookingFlow.date &&
      state.bookingFlow.time &&
      !state.bookingFlow.clientName
    );

    // Similarly, mid-cancel waiting for a name
    var midCancelAwaitingName = (
      intent === 'cancel' &&
      state.cancelFlow.awaitingDetails
    );

    // Mid-reschedule waiting for a name
    var midRescheduleAwaitingName = (
      intent === 'reschedule' &&
      state.rescheduleFlow.awaitingName &&
      !state.rescheduleFlow.targetId
    );

    if (!midBookingAwaitingName && !midCancelAwaitingName && !midRescheduleAwaitingName) {
      // Mid booking flow: keep intent locked, but watch for explicit cancel/human
      var freshIntent = detectIntent(msg);
      if (freshIntent === 'cancel' || freshIntent === 'human') {
        intent = freshIntent;
        state.intent = intent;
        state.bookingFlow    = emptyBookingFlow();
        state.rescheduleFlow = { awaitingName: false, targetId: null };
      } else if (!intent || intent === 'other') {
        intent = freshIntent;
        state.intent = intent;
      }
    }

    // ── Route ──────────────────────────────────────────────────────────────
    var result;

    if (intent === 'human') {
      state.needsHuman = true;
      result = { reply: t.humanHandoff, state: state, intent: intent, lang: lang };
    }

    else if (intent === 'faq') {
      var faqReply = handleFaq(msg, lang);
      state.intent = null; // reset after one-shot FAQ
      result = { reply: faqReply, state: state, intent: intent, lang: lang };
    }

    else if (intent === 'book') {
      // Start booking flow if not already started
      if (!state.bookingFlow.serviceId) {
        var svcId = extractService(msg);
        if (svcId) state.bookingFlow.serviceId = svcId;
      }
      result = handleBook(msg, state, bookingModule, lang);
      result.intent = intent;
      result.lang   = lang;
    }

    else if (intent === 'cancel') {
      result = handleCancel(msg, state, bookingModule, lang);
      result.intent = intent;
      result.lang   = lang;
    }

    else if (intent === 'reschedule') {
      result = handleReschedule(msg, state, bookingModule, lang);
      result.intent = intent;
      result.lang   = lang;
    }

    else if (intent === 'lookup') {
      result = handleLookup(msg, state, bookingModule, lang);
      state.intent = null; // one-shot, like FAQ
      result.intent = intent;
      result.lang   = lang;
    }

    else {
      // 'other' — honest "I don't know"
      state.intent = null;
      result = { reply: t.dontKnow, state: state, intent: intent, lang: lang };
    }

    return result;
  }

  /**
   * Is this message booking-related — i.e. must it be answered by the
   * local rule engine (which owns the booking store) instead of the
   * live-AI backend (which never sees local bookings)?
   * Used by chat.js to route before trying the backend (Sesión 8,
   * segunda vuelta): with the backend awake, cancel/lookup/persistence
   * break when Gemini answers. A message is booking-related when its
   * fresh intent is book/cancel/reschedule/lookup, or when the
   * conversation is mid-flow (booking, cancel or reschedule in
   * progress — the next message is a flow datum, not a fresh intent).
   */
  function isBookingRelated(message, state) {
    var intent = detectIntent(message || '');
    if (intent === 'book' || intent === 'cancel' || intent === 'reschedule' || intent === 'lookup') return true;
    if (state) {
      var bf = state.bookingFlow;
      if (bf && (bf.serviceId || bf.date || bf.time || bf.clientName)) return true;
      if (state.cancelFlow && state.cancelFlow.awaitingDetails) return true;
      if (state.rescheduleFlow && (state.rescheduleFlow.awaitingName || state.rescheduleFlow.targetId)) return true;
    }
    return false;
  }

  // ── Public API ────────────────────────────────────────────────────────────
  return {
    detectIntent:    detectIntent,
    detectLang:      detectLang,
    isBookingRelated: isBookingRelated,
    processMessage:  processMessage,
    freshState:      freshState,
    // Expose sample messages for tests
    SAMPLE_MESSAGES: [
      // EN — book
      { message: "I'd like to book a haircut",             intent: 'book',       lang: 'en' },
      { message: "Can I schedule an appointment?",          intent: 'book',       lang: 'en' },
      { message: "I want to book a manicure for Saturday", intent: 'book',       lang: 'en' },
      // EN — faq
      { message: "What are your hours?",                   intent: 'faq',        lang: 'en' },
      { message: "How much does a haircut cost?",          intent: 'faq',        lang: 'en' },
      { message: "Where are you located?",                 intent: 'faq',        lang: 'en' },
      { message: "What services do you offer?",            intent: 'faq',        lang: 'en' },
      // EN — cancel
      { message: "I need to cancel my appointment",        intent: 'cancel',     lang: 'en' },
      { message: "Please cancel my booking",               intent: 'cancel',     lang: 'en' },
      { message: "I want to cancel",                       intent: 'cancel',     lang: 'en' },
      // EN — reschedule
      { message: "I need to reschedule my appointment",    intent: 'reschedule', lang: 'en' },
      { message: "Can I change my booking to Friday?",     intent: 'reschedule', lang: 'en' },
      // EN — lookup
      { message: "Do I have a booking?",                   intent: 'lookup',     lang: 'en' },
      { message: "Do I have an appointment on Friday?",    intent: 'lookup',     lang: 'en' },
      { message: "Check my booking for QA Test",           intent: 'lookup',     lang: 'en' },
      // EN — human
      { message: "I want to speak to a person",            intent: 'human',      lang: 'en' },
      // ES — book
      { message: "Quiero reservar un corte de cabello",   intent: 'book',       lang: 'es' },
      { message: "¿Puedo agendar una cita para el sábado?", intent: 'book',     lang: 'es' },
      { message: "Me gustaría reservar una manicura",     intent: 'book',       lang: 'es' },
      // ES — faq
      { message: "¿Cuáles son los horarios?",             intent: 'faq',        lang: 'es' },
      { message: "¿Cuánto cuesta el corte?",              intent: 'faq',        lang: 'es' },
      // ES — cancel
      { message: "Necesito cancelar mi cita",             intent: 'cancel',     lang: 'es' },
      // ES — reschedule
      { message: "Quiero cambiar mi cita para otro día",  intent: 'reschedule', lang: 'es' },
      // ES — lookup
      { message: "¿Tengo una cita?",                      intent: 'lookup',     lang: 'es' },
      { message: "¿Tengo una reserva a mi nombre?",       intent: 'lookup',     lang: 'es' },
      // ES — cancel in natural phrasing (tercera vuelta: these used to
      // be read as lookup because "mi reserva" matched the lookup rule
      // before any cancel pattern matched "cancela").
      { message: "Por favor cancela mi reserva de Prueba QA 3 el 2026-12-10", intent: 'cancel', lang: 'es' },
      { message: "Cancela mi cita, por favor",           intent: 'cancel',     lang: 'es' },
    ],
  };

}));
