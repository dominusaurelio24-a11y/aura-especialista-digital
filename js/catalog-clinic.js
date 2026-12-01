/**
 * catalog-clinic.js — Clínica Sonrisa data
 *
 * Second-business demo: a fictional dental clinic in Miami.
 * Drop-in replacement for catalog.js — same public API shape.
 * To activate: swap the <script src="js/catalog.js"> tag in
 * index.html to <script src="js/catalog-clinic.js">
 * No other file changes are needed.
 *
 * Used by: browser (script tag) and Node backend (require).
 * No ES module syntax — classic script for GitHub Pages compatibility.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();          // Node / tests
  } else {
    root.AuraCatalog = factory();        // Browser (same global as catalog.js)
  }
}(typeof self !== 'undefined' ? self : this, function () {

  // ── Business info ────────────────────────────────────────────
  var BUSINESS = {
    name:    'Clínica Sonrisa',
    nameEs:  'Clínica Sonrisa',
    address: '7340 Biscayne Blvd, Miami, FL 33138',
    phone:   '(305) 555-0247',
    city:    'Miami, FL',
    type:    'dental_clinic',
  };

  // ── Hours ────────────────────────────────────────────────────
  // openDays: 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  var HOURS = {
    openDays:  [1, 2, 3, 4, 5],   // Mon–Fri
    closedDays:[0, 6],             // Sun, Sat
    openTime:  '08:00',
    closeTime: '18:00',
    label: {
      en: 'Monday – Friday, 8:00 AM – 6:00 PM. Closed Saturday and Sunday.',
      es: 'Lunes – Viernes, 8:00 AM – 6:00 PM. Cerrado sábados y domingos.',
    },
  };

  // ── Staff ────────────────────────────────────────────────────
  var STAFF = [
    { id: 'dr-reyes',  name: 'Dr. Reyes',  daysOff: [3] },   // off Wednesday
    { id: 'dr-santos', name: 'Dr. Santos', daysOff: [5] },   // off Friday
  ];

  // ── Services ─────────────────────────────────────────────────
  // durationMin must be a multiple of 30 (slot size).
  var SERVICES = [
    {
      id:          'cleaning',
      icon:        '🦷',
      durationMin: 60,
      priceUSD:    120,
      name: {
        en: 'Dental Cleaning',
        es: 'Limpieza Dental',
      },
      description: {
        en: 'Professional teeth cleaning, plaque removal, and oral health check. Recommended every 6 months.',
        es: 'Limpieza profesional de dientes, eliminación de sarro y chequeo de salud bucal. Recomendada cada 6 meses.',
      },
    },
    {
      id:          'whitening',
      icon:        '✨',
      durationMin: 90,
      priceUSD:    280,
      name: {
        en: 'Teeth Whitening',
        es: 'Blanqueamiento Dental',
      },
      description: {
        en: 'In-office LED whitening treatment — up to 8 shades lighter in a single session.',
        es: 'Blanqueamiento LED en consultorio — hasta 8 tonos más claro en una sola sesión.',
      },
    },
    {
      id:          'checkup',
      icon:        '🔬',
      durationMin: 30,
      priceUSD:    85,
      name: {
        en: 'Exam & X-Rays',
        es: 'Examen y Radiografías',
      },
      description: {
        en: 'Full oral exam with digital X-rays. Detect cavities and gum issues early.',
        es: 'Examen bucal completo con radiografías digitales. Detección temprana de caries y problemas de encías.',
      },
    },
  ];

  // ── Helpers ──────────────────────────────────────────────────

  function getService(id) {
    return SERVICES.find(function (s) { return s.id === id; }) || null;
  }

  function getStaff(id) {
    return STAFF.find(function (s) { return s.id === id; }) || null;
  }

  function isSalonOpen(date) {
    var d = (date instanceof Date) ? date : new Date(date + 'T12:00:00');
    return HOURS.openDays.indexOf(d.getDay()) !== -1;
  }

  function isStaffAvailable(staffId, date) {
    if (!isSalonOpen(date)) return false;
    var member = getStaff(staffId);
    if (!member) return false;
    var d = (date instanceof Date) ? date : new Date(date + 'T12:00:00');
    return member.daysOff.indexOf(d.getDay()) === -1;
  }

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

  // ── Public API — identical shape to catalog.js ───────────────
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
