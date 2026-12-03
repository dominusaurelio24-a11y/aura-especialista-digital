/**
 * booking.js — Slot logic for Salón Aura
 *
 * Pure functions — no DOM, no fetch, no side effects outside the store,
 * except the explicit persistence helpers below (persist/loadPersisted),
 * which the browser layer (chat.js / dashboard.js) calls so bookings
 * survive a page reload (localStorage). The Node backend keeps bookings
 * in process memory and never calls them.
 *
 * Used by: browser (script tag, after catalog.js) and Node backend (require).
 * No ES module syntax.
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    var catalog = require('./catalog.js');
    module.exports = factory(catalog);
  } else {
    root.AuraBooking = factory(root.AuraCatalog);
  }
}(typeof self !== 'undefined' ? self : this, function (catalog) {

  // ── In-memory store ──────────────────────────────────────────
  var _bookings = [];
  var _nextId   = 1;

  // ── Persistence (browser localStorage) ───────────────────────
  // Bookings used to live only in memory and were lost on reload
  // (Sesión 8, defecto b). The browser layer calls persist() after
  // every mutation and loadPersisted() on start. An optional storage
  // object can be injected (tests pass a fake); otherwise the global
  // localStorage is used when available, and the calls are no-ops.
  var STORAGE_KEY = 'aura_bookings_v1';

  function _storage(customStorage) {
    if (customStorage) return customStorage;
    try {
      if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
    } catch (e) { /* storage unavailable (private mode, SSR) */ }
    return null;
  }

  function _isValidBooking(b) {
    if (!b || typeof b !== 'object') return false;
    if (typeof b.id !== 'number') return false;
    var strFields = ['serviceId', 'staffId', 'date', 'time', 'clientName', 'status'];
    for (var i = 0; i < strFields.length; i++) {
      if (typeof b[strFields[i]] !== 'string' || !b[strFields[i]]) return false;
    }
    return b.status === 'confirmed' || b.status === 'cancelled';
  }

  /**
   * Save the current store to localStorage. Returns true on success.
   * @param {object} [customStorage] — storage-like { setItem } (tests)
   */
  function persist(customStorage) {
    var store = _storage(customStorage);
    if (!store) return false;
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(_bookings));
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Restore the store from localStorage (replaces the current store).
   * Returns true if valid data was found and loaded, false otherwise
   * (nothing stored, corrupt JSON, or invalid entries — store untouched).
   * @param {object} [customStorage] — storage-like { getItem } (tests)
   */
  function loadPersisted(customStorage) {
    var store = _storage(customStorage);
    if (!store) return false;
    var raw;
    try {
      raw = store.getItem(STORAGE_KEY);
    } catch (e) {
      return false;
    }
    if (!raw) return false;
    var data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return false;
    }
    if (!Array.isArray(data)) return false;
    for (var i = 0; i < data.length; i++) {
      if (!_isValidBooking(data[i])) return false;
    }
    seedBookings(data);
    return true;
  }

  /**
   * Remove the persisted store from localStorage. Returns true on success.
   */
  function clearPersisted(customStorage) {
    var store = _storage(customStorage);
    if (!store) return false;
    try {
      store.removeItem(STORAGE_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  // ── Internal helpers ─────────────────────────────────────────

  /**
   * Parse a time string "HH:MM" to total minutes from midnight.
   */
  function toMinutes(hhmm) {
    var parts = hhmm.split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  /**
   * Check whether two bookings overlap on the same date and staff.
   * Overlap = [startA, startA+durA) ∩ [startB, startB+durB) ≠ ∅
   */
  function overlaps(a, b) {
    if (a.date !== b.date) return false;
    if (a.staffId !== b.staffId) return false;
    var aStart = toMinutes(a.time);
    var aEnd   = aStart + a.durationMin;
    var bStart = toMinutes(b.time);
    var bEnd   = bStart + b.durationMin;
    return aStart < bEnd && bStart < aEnd;
  }

  /**
   * Return active (non-cancelled) bookings that conflict with a candidate.
   */
  function getConflicts(candidate) {
    return _bookings.filter(function (b) {
      return b.status !== 'cancelled' && overlaps(b, candidate);
    });
  }

  /**
   * Validate a booking candidate against business rules.
   * Returns { ok: true } or { ok: false, error: string }.
   */
  function validate(candidate) {
    var svc = catalog.getService(candidate.serviceId);
    if (!svc) {
      return { ok: false, error: 'Unknown service: ' + candidate.serviceId };
    }

    if (!catalog.isSalonOpen(candidate.date)) {
      return { ok: false, error: 'Salon is closed on ' + candidate.date + ' (Monday or Sunday).' };
    }

    if (!catalog.isStaffAvailable(candidate.staffId, candidate.date)) {
      return { ok: false, error: 'Staff member ' + candidate.staffId + ' is not available on ' + candidate.date + '.' };
    }

    // Time within hours
    var openMin  = toMinutes(catalog.HOURS.openTime);
    var closeMin = toMinutes(catalog.HOURS.closeTime);
    var startMin = toMinutes(candidate.time);
    var endMin   = startMin + svc.durationMin;

    if (startMin < openMin || endMin > closeMin) {
      return {
        ok: false,
        error: 'Time ' + candidate.time + ' (+ ' + svc.durationMin + ' min) is outside salon hours (' +
          catalog.HOURS.openTime + '–' + catalog.HOURS.closeTime + ').',
      };
    }

    // Slot must be on a 30-min boundary
    if ((startMin - openMin) % 30 !== 0) {
      return { ok: false, error: 'Time ' + candidate.time + ' is not on a 30-minute slot boundary.' };
    }

    var conflicts = getConflicts(candidate);
    if (conflicts.length > 0) {
      return {
        ok: false,
        error: 'Slot ' + candidate.date + ' ' + candidate.time + ' is already taken for ' + candidate.staffId + '.',
        conflicts: conflicts,
      };
    }

    return { ok: true };
  }

  // ── Public API ───────────────────────────────────────────────

  /**
   * Create a booking.
   * @param {object} params
   *   - clientName  {string}
   *   - serviceId   {string}  — must exist in catalog
   *   - staffId     {string}  — 'ana' | 'luis'
   *   - date        {string}  — 'YYYY-MM-DD'
   *   - time        {string}  — 'HH:MM'
   *   - channel     {string}  — 'web' | 'whatsapp-demo'  (optional, default 'web')
   *   - createdBy   {string}  — 'aura' | 'human'          (optional, default 'aura')
   * @returns {{ ok: boolean, booking?: object, error?: string }}
   */
  function createBooking(params) {
    var svc = catalog.getService(params.serviceId);
    if (!svc) return { ok: false, error: 'Unknown service: ' + params.serviceId };

    var candidate = {
      date:        params.date,
      time:        params.time,
      staffId:     params.staffId,
      serviceId:   params.serviceId,
      durationMin: svc.durationMin,
    };

    var v = validate(candidate);
    if (!v.ok) return v;

    var booking = {
      id:          _nextId++,
      clientName:  params.clientName || 'Guest',
      serviceId:   params.serviceId,
      staffId:     params.staffId,
      date:        params.date,
      time:        params.time,
      durationMin: svc.durationMin,
      status:      'confirmed',
      channel:     params.channel   || 'web',
      createdBy:   params.createdBy || 'aura',
      createdAt:   new Date().toISOString(),
    };

    _bookings.push(booking);
    return { ok: true, booking: booking };
  }

  /**
   * Cancel a booking by id.
   * @returns {{ ok: boolean, booking?: object, error?: string }}
   */
  function cancelBooking(id) {
    var booking = _bookings.find(function (b) { return b.id === id; });
    if (!booking) return { ok: false, error: 'Booking #' + id + ' not found.' };
    if (booking.status === 'cancelled') {
      return { ok: false, error: 'Booking #' + id + ' is already cancelled.' };
    }
    booking.status = 'cancelled';
    return { ok: true, booking: booking };
  }

  /**
   * Reschedule a booking to a new date/time (and optionally new staff).
   * The original booking is cancelled and a new one created atomically.
   * @param {number} id — booking id
   * @param {object} newParams — { date, time, staffId? }
   * @returns {{ ok: boolean, booking?: object, error?: string }}
   */
  function rescheduleBooking(id, newParams) {
    var original = _bookings.find(function (b) { return b.id === id; });
    if (!original) return { ok: false, error: 'Booking #' + id + ' not found.' };
    if (original.status === 'cancelled') {
      return { ok: false, error: 'Cannot reschedule a cancelled booking.' };
    }

    var newDate    = newParams.date    || original.date;
    var newTime    = newParams.time    || original.time;
    var newStaffId = newParams.staffId || original.staffId;

    // Validate before mutating anything
    var svc = catalog.getService(original.serviceId);
    var candidate = {
      date:        newDate,
      time:        newTime,
      staffId:     newStaffId,
      serviceId:   original.serviceId,
      durationMin: svc.durationMin,
    };

    // Temporarily mark original as cancelled so it doesn't conflict with itself
    original.status = 'cancelled';
    var v = validate(candidate);
    if (!v.ok) {
      // Rollback
      original.status = 'confirmed';
      return v;
    }

    // Commit: original stays cancelled, create new booking
    var result = createBooking({
      clientName: original.clientName,
      serviceId:  original.serviceId,
      staffId:    newStaffId,
      date:       newDate,
      time:       newTime,
      channel:    original.channel,
      createdBy:  original.createdBy,
    });

    if (!result.ok) {
      original.status = 'confirmed'; // rollback
      return result;
    }

    result.rescheduledFrom = id;
    return result;
  }

  /**
   * Query free slots for a service on a given date.
   * Returns array of { time, staffId } objects.
   * Optionally filter by staffId.
   *
   * @param {string} serviceId
   * @param {string} date       — 'YYYY-MM-DD'
   * @param {string} [staffId]  — if given, only check that staff member
   * @returns {Array<{ time: string, staffId: string }>}
   */
  function getFreeSlots(serviceId, date, staffId) {
    var svc = catalog.getService(serviceId);
    if (!svc) return [];
    if (!catalog.isSalonOpen(date)) return [];

    var allSlots = catalog.getSlotsForDay(date);
    var openMin  = toMinutes(catalog.HOURS.openTime);
    var closeMin = toMinutes(catalog.HOURS.closeTime);

    var staffToCheck = staffId
      ? catalog.STAFF.filter(function (s) { return s.id === staffId; })
      : catalog.STAFF;

    var free = [];

    staffToCheck.forEach(function (member) {
      if (!catalog.isStaffAvailable(member.id, date)) return;

      allSlots.forEach(function (slot) {
        var startMin = toMinutes(slot);
        var endMin   = startMin + svc.durationMin;
        if (endMin > closeMin) return; // service wouldn't finish before closing

        var candidate = {
          date:        date,
          time:        slot,
          staffId:     member.id,
          serviceId:   serviceId,
          durationMin: svc.durationMin,
        };
        if (getConflicts(candidate).length === 0) {
          free.push({ time: slot, staffId: member.id, staffName: member.name });
        }
      });
    });

    // Sort by time
    free.sort(function (a, b) {
      return toMinutes(a.time) - toMinutes(b.time);
    });

    return free;
  }

  /**
   * Find the nearest free slots across multiple days.
   * Useful when a requested slot is taken — offer alternatives.
   *
   * @param {string} serviceId
   * @param {string} startDate  — 'YYYY-MM-DD' — search from this date
   * @param {number} [maxDays]  — how many calendar days ahead to search (default 7)
   * @param {number} [maxSlots] — max slots to return (default 3)
   * @returns {Array<{ date, time, staffId, staffName }>}
   */
  function getNearestFreeSlots(serviceId, startDate, maxDays, maxSlots) {
    maxDays  = maxDays  || 7;
    maxSlots = maxSlots || 3;

    var results = [];
    var d = new Date(startDate + 'T12:00:00');

    for (var i = 0; i < maxDays && results.length < maxSlots; i++) {
      var dateStr = d.toISOString().slice(0, 10);
      var slots = getFreeSlots(serviceId, dateStr);
      slots.forEach(function (s) {
        if (results.length < maxSlots) {
          results.push({ date: dateStr, time: s.time, staffId: s.staffId, staffName: s.staffName });
        }
      });
      d.setDate(d.getDate() + 1);
    }

    return results;
  }

  /**
   * Normalize a name for comparison: lowercase, punctuation → space,
   * collapsed whitespace. ("QA Test," and "QA Test" become the same.)
   */
  function normalizeName(s) {
    return (s || '').toLowerCase().replace(/[^a-z0-9áéíóúüñ ]/gi, ' ').replace(/\s+/g, ' ').trim();
  }

  /**
   * Find a booking by client name and optional date.
   * Returns array of matching confirmed bookings.
   * Matches when the search text appears as whole word(s) in the stored
   * name (e.g. first name only — "Maria" matches "Maria Lopez" but
   * "Ana" does NOT match "Diana Prince") OR when every word of the
   * stored name appears in the search text (the name arrived inside a
   * sentence, e.g. "Cancel booking: QA Test" — the extra words don't
   * matter).
   */
  function findBookings(clientName, date) {
    var name = normalizeName(clientName);
    var nameTokens = name ? name.split(' ') : [];
    return _bookings.filter(function (b) {
      if (b.status === 'cancelled') return false;
      var stored = normalizeName(b.clientName);
      var storedTokens = stored ? stored.split(' ') : [];
      var nameMatch = !name ||
        (' ' + stored + ' ').indexOf(' ' + name + ' ') !== -1 ||
        storedTokens.every(function (tok) { return nameTokens.indexOf(tok) !== -1; });
      var dateMatch = date ? b.date === date : true;
      return nameMatch && dateMatch;
    });
  }

  /** Return all bookings (for dashboard / tests). */
  function getAllBookings() {
    return _bookings.slice(); // defensive copy
  }

  /** Return bookings for a specific date. */
  function getBookingsForDate(date) {
    return _bookings.filter(function (b) {
      return b.date === date && b.status !== 'cancelled';
    });
  }

  /**
   * Seed the store with pre-built bookings (for demo data / tests).
   * Existing bookings are cleared first.
   */
  function seedBookings(bookingsArray) {
    _bookings = bookingsArray.slice();
    _nextId   = _bookings.reduce(function (max, b) {
      return b.id > max ? b.id : max;
    }, 0) + 1;
  }

  /** Reset the store (used in tests). */
  function reset() {
    _bookings = [];
    _nextId   = 1;
  }

  return {
    createBooking:       createBooking,
    cancelBooking:       cancelBooking,
    rescheduleBooking:   rescheduleBooking,
    getFreeSlots:        getFreeSlots,
    getNearestFreeSlots: getNearestFreeSlots,
    findBookings:        findBookings,
    getAllBookings:       getAllBookings,
    getBookingsForDate:  getBookingsForDate,
    seedBookings:        seedBookings,
    reset:               reset,
    persist:             persist,
    loadPersisted:       loadPersisted,
    clearPersisted:      clearPersisted,
    STORAGE_KEY:         STORAGE_KEY,
    // exposed for tests
    _store: function () { return _bookings; },
  };

}));
