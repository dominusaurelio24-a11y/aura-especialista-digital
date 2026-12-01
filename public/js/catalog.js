/**
 * catalog.js — Salón Aura data
 *
 * This is the ONLY file that changes when the template is used
 * for a different business. The agent, booking logic and dashboard
 * never import business-specific data from anywhere else.
 *
 * Used by: browser (script tag) and Node backend (require).
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.AuraCatalog = factory();        // Browser
  }
}(typeof self !== 'undefined' ? self : this, function () {

  // ── Business info ────────────────────────────────────────────
  var BUSINESS = {
    name:    'Salón Aura',
    nameEs:  'Salón Aura',
    address: '2847 SW 8th Street, Miami, FL 33135',
    phone:   '(305) 555-0192',
    city:    'Miami, FL',
    type:    'beauty_salon',
  };

  // ── Hours ────────────────────────────────────────────────────
  // openDays: 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  var HOURS = {
    openDays:  [2, 3, 4, 5, 6],   // Tue–Sat
    closedDays:[0, 1],             // Sun, Mon
    openTime:  '09:00',
    closeTime: '19:00',
    // Human-readable labels
    label: {
      en: 'Tuesday – Saturday, 9:00 AM – 7:00 PM. Closed Sunday and Monday.',
      es: 'Martes – Sábado, 9:00 AM – 7:00 PM. Cerrado domingo y lunes.',
    },
  };

  // ── Staff ────────────────────────────────────────────────────
  // daysOff: day-of-week numbers (same convention as openDays)
  var STAFF = [
    { id: 'ana',  name: 'Ana',  daysOff: [1] },   // off Monday (salon closed anyway — for future use)
    { id: 'luis', name: 'Luis', daysOff: [3] },   // off Wednesday
  ];

  // ── Services ─────────────────────────────────────────────────
  // durationMin must be a multiple of 30 (slot size).
  // priceUSD is the "from" price shown on the site.
  var SERVICES = [
    {
      id:          'haircut',
      icon:        '✂️',
      durationMin: 60,
      priceUSD:    55,
      name: {
        en: 'Haircut',
        es: 'Corte de Cabello',
      },
      description: {
        en: 'Precision cut tailored to your face shape and style. Includes wash and blow-dry.',
        es: 'Corte de precisión adaptado a la forma de tu rostro y tu estilo. Incluye lavado y secado.',
      },
    },
    {
      id:          'color',
      icon:        '🎨',
      durationMin: 120,
      priceUSD:    95,
      name: {
        en: 'Color & Highlights',
        es: 'Color y Mechas',
      },
      description: {
        en: 'Full color, balayage or highlights using ammonia-free professional products.',
        es: 'Color completo, balayage o mechas con productos profesionales sin amoníaco.',
      },
    },
    {
      id:          'manicure',
      icon:        '💅',
      durationMin: 45,
      priceUSD:    35,
      name: {
        en: 'Manicure',
        es: 'Manicura',
      },
      description: {
        en: 'Classic or gel manicure with cuticle care, shaping and your choice of polish.',
        es: 'Manicura clásica o de gel con cuidado de cutículas, lima y esmalte a tu elección.',
      },
    },
    {
      id:          'pedicure',
      icon:        '🦶',
      durationMin: 60,
      priceUSD:    45,
      name: {
        en: 'Pedicure',
        es: 'Pedicura',
      },
      description: {
        en: 'Relaxing foot soak, exfoliation, massage and polish. Pure self-care.',
        es: 'Baño relajante de pies, exfoliación, masaje y esmalte. Puro autocuidado.',
      },
    },
    {
      id:          'facial',
      icon:        '🌿',
      durationMin: 75,
      priceUSD:    70,
      name: {
        en: 'Facial',
        es: 'Facial',
      },
      description: {
        en: 'Deep cleansing facial with steam, extraction and hydrating mask. Glowing results.',
        es: 'Limpieza facial profunda con vapor, extracción y mascarilla hidratante. Resultado luminoso.',
      },
    },
    {
      id:          'blowout',
      icon:        '💫',
      durationMin: 45,
      priceUSD:    40,
      name: {
        en: 'Blowout & Style',
        es: 'Peinado',
      },
      description: {
        en: 'Wash, blow-dry and style for any occasion — straight, wavy or curly.',
        es: 'Lavado, secado y peinado para cualquier ocasión — liso, ondulado o rizado.',
      },
    },
  ];

  // ── Helpers ──────────────────────────────────────────────────

  /** Return a service by id, or null. */
  function getService(id) {
    return SERVICES.find(function (s) { return s.id === id; }) || null;
  }

  /** Return a staff member by id, or null. */
  function getStaff(id) {
    return STAFF.find(function (s) { return s.id === id; }) || null;
  }

  /**
   * Is the salon open on a given Date (or date string YYYY-MM-DD)?
   * Returns true if the day-of-week is in HOURS.openDays.
   */
  function isSalonOpen(date) {
    var d = (date instanceof Date) ? date : new Date(date + 'T12:00:00');
    return HOURS.openDays.indexOf(d.getDay()) !== -1;
  }

  /**
   * Is a given staff member available on a given Date?
   * The salon being closed takes precedence.
   */
  function isStaffAvailable(staffId, date) {
    if (!isSalonOpen(date)) return false;
    var member = getStaff(staffId);
    if (!member) return false;
    var d = (date instanceof Date) ? date : new Date(date + 'T12:00:00');
    return member.daysOff.indexOf(d.getDay()) === -1;
  }

  /**
   * Return all 30-min slot start times for a given date as HH:MM strings.
   * Returns empty array if salon is closed that day.
   */
  function getSlotsForDay(date) {
    if (!isSalonOpen(date)) return [];
    var slots = [];
    var parts = HOURS.openTime.split(':');
    var h = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var closeParts = HOURS.closeTime.split(':');
    var closeH = parseInt(closeParts[0], 10);
    var closeM = parseInt(closeParts[1], 10);
    while (h < closeH || (h === closeH && m < closeM)) {
      slots.push(pad(h) + ':' + pad(m));
      m += 30;
      if (m >= 60) { h += 1; m -= 60; }
    }
    return slots;
  }

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  // ── Public API ───────────────────────────────────────────────
  return {
    BUSINESS:          BUSINESS,
    HOURS:             HOURS,
    STAFF:             STAFF,
    SERVICES:          SERVICES,
    getService:        getService,
    getStaff:          getStaff,
    isSalonOpen:       isSalonOpen,
    isStaffAvailable:  isStaffAvailable,
    getSlotsForDay:    getSlotsForDay,
  };

}));
