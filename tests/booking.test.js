/**
 * tests/booking.test.js
 *
 * Unit tests for the slot / booking logic.
 * No test framework — plain Node.js assertions.
 * Run: node tests/booking.test.js
 */

'use strict';

var assert  = require('assert');
var catalog = require('../public/js/catalog.js');
var booking = require('../public/js/booking.js');

// ── Helpers ──────────────────────────────────────────────────────────────────

var PASS = 0;
var FAIL = 0;

function test(description, fn) {
  booking.reset(); // fresh store before every test
  try {
    fn();
    console.log('  ✅ ' + description);
    PASS++;
  } catch (err) {
    console.log('  ❌ ' + description);
    console.log('     ' + err.message);
    FAIL++;
  }
}

function eq(actual, expected, msg) {
  assert.strictEqual(actual, expected, msg || ('Expected ' + expected + ' got ' + actual));
}

function ok(value, msg) {
  assert.ok(value, msg || 'Expected truthy, got ' + value);
}

// A Tuesday in the future — salon is open
var OPEN_DATE  = '2026-12-01'; // Tuesday
var CLOSED_DATE= '2026-12-07'; // Monday
var WED_DATE   = '2026-12-02'; // Wednesday (Luis off)

// ── Suite 1: catalog helpers ──────────────────────────────────────────────────
console.log('\n── Catalog helpers ──────────────────────────────────────────────');

test('salon is open on Tuesday', function () {
  ok(catalog.isSalonOpen(OPEN_DATE));
});

test('salon is closed on Monday', function () {
  ok(!catalog.isSalonOpen(CLOSED_DATE));
});

test('Ana is available on Tuesday', function () {
  ok(catalog.isStaffAvailable('ana', OPEN_DATE));
});

test('Luis is NOT available on Wednesday (his day off)', function () {
  ok(!catalog.isStaffAvailable('luis', WED_DATE));
});

test('Ana is available on Wednesday', function () {
  ok(catalog.isStaffAvailable('ana', WED_DATE));
});

test('getSlotsForDay returns slots on open day', function () {
  var slots = catalog.getSlotsForDay(OPEN_DATE);
  ok(slots.length > 0, 'Expected slots on Tuesday');
  eq(slots[0], '09:00');
  // 9:00–19:00 = 10 h = 20 slots
  eq(slots.length, 20, 'Expected 20 thirty-minute slots');
});

test('getSlotsForDay returns empty on closed day', function () {
  var slots = catalog.getSlotsForDay(CLOSED_DATE);
  eq(slots.length, 0);
});

test('getService returns correct data for haircut', function () {
  var svc = catalog.getService('haircut');
  ok(svc !== null);
  eq(svc.durationMin, 60);
  eq(svc.priceUSD, 55);
  eq(svc.name.en, 'Haircut');
  eq(svc.name.es, 'Corte de Cabello');
});

test('getService returns null for unknown id', function () {
  eq(catalog.getService('unknown'), null);
});

test('all 6 services are present', function () {
  var ids = ['haircut','color','manicure','pedicure','facial','blowout'];
  ids.forEach(function (id) {
    ok(catalog.getService(id) !== null, 'Missing service: ' + id);
  });
});

// ── Suite 2: createBooking ────────────────────────────────────────────────────
console.log('\n── createBooking ────────────────────────────────────────────────');

test('creates a valid booking', function () {
  var r = booking.createBooking({
    clientName: 'Maria', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '09:00',
  });
  ok(r.ok, r.error);
  eq(r.booking.clientName, 'Maria');
  eq(r.booking.status, 'confirmed');
  eq(r.booking.durationMin, 60);
});

test('rejects booking on a closed day (Monday)', function () {
  var r = booking.createBooking({
    clientName: 'Rosa', serviceId: 'haircut',
    staffId: 'ana', date: CLOSED_DATE, time: '09:00',
  });
  ok(!r.ok);
  ok(r.error.indexOf('closed') !== -1 || r.error.indexOf('Monday') !== -1, r.error);
});

test('rejects booking outside salon hours (before open)', function () {
  var r = booking.createBooking({
    clientName: 'Rosa', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '08:00',
  });
  ok(!r.ok);
  ok(r.error.indexOf('outside') !== -1 || r.error.indexOf('hours') !== -1, r.error);
});

test('rejects booking that would end after closing (color at 18:30 = 120 min → ends 20:30)', function () {
  var r = booking.createBooking({
    clientName: 'Rosa', serviceId: 'color',
    staffId: 'ana', date: OPEN_DATE, time: '18:30',
  });
  ok(!r.ok, 'Should have rejected booking ending after 19:00');
});

test('rejects booking for staff on their day off', function () {
  var r = booking.createBooking({
    clientName: 'Rosa', serviceId: 'haircut',
    staffId: 'luis', date: WED_DATE, time: '09:00',
  });
  ok(!r.ok);
});

test('rejects booking on a non-30-min boundary', function () {
  var r = booking.createBooking({
    clientName: 'Rosa', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '09:15',
  });
  ok(!r.ok);
  ok(r.error.indexOf('boundary') !== -1, r.error);
});

test('rejects unknown service', function () {
  var r = booking.createBooking({
    clientName: 'Rosa', serviceId: 'massage',
    staffId: 'ana', date: OPEN_DATE, time: '09:00',
  });
  ok(!r.ok);
});

// ── Suite 3: overlap detection ────────────────────────────────────────────────
console.log('\n── Overlap detection ────────────────────────────────────────────');

test('same slot same staff is rejected (double booking)', function () {
  var r1 = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  ok(r1.ok, 'First booking should succeed');

  var r2 = booking.createBooking({
    clientName: 'Bob', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  ok(!r2.ok, 'Second booking on same slot should be rejected');
  ok(r2.error.indexOf('taken') !== -1 || r2.error.indexOf('already') !== -1, r2.error);
});

test('overlapping slot (haircut 60 min at 10:00 blocks 10:30 for same staff)', function () {
  booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut', // 10:00–11:00
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  var r = booking.createBooking({
    clientName: 'Bob', serviceId: 'haircut',   // 10:30–11:30 → overlaps
    staffId: 'ana', date: OPEN_DATE, time: '10:30',
  });
  ok(!r.ok, 'Overlapping booking should be rejected');
});

test('non-overlapping slots on same staff succeed (haircut at 10:00 and 11:00)', function () {
  var r1 = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut', // 10:00–11:00
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  var r2 = booking.createBooking({
    clientName: 'Bob', serviceId: 'haircut',   // 11:00–12:00 → no overlap
    staffId: 'ana', date: OPEN_DATE, time: '11:00',
  });
  ok(r1.ok && r2.ok, 'Both adjacent bookings should succeed');
});

test('same time, different staff — both succeed', function () {
  var r1 = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  var r2 = booking.createBooking({
    clientName: 'Bob', serviceId: 'haircut',
    staffId: 'luis', date: OPEN_DATE, time: '10:00',
  });
  ok(r1.ok && r2.ok, 'Different staff can have same time slot');
});

// ── Suite 4: cancelBooking ────────────────────────────────────────────────────
console.log('\n── cancelBooking ────────────────────────────────────────────────');

test('cancel sets status to cancelled', function () {
  var r = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  var c = booking.cancelBooking(r.booking.id);
  ok(c.ok);
  eq(c.booking.status, 'cancelled');
});

test('cancelled slot can be rebooked by another client', function () {
  var r1 = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  booking.cancelBooking(r1.booking.id);

  var r2 = booking.createBooking({
    clientName: 'Carol', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  ok(r2.ok, 'Cancelled slot should be available for a new booking');
  eq(r2.booking.status, 'confirmed');
});

test('cancelling an already-cancelled booking returns error', function () {
  var r = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  booking.cancelBooking(r.booking.id);
  var c2 = booking.cancelBooking(r.booking.id);
  ok(!c2.ok);
});

test('cancel with unknown id returns error', function () {
  var c = booking.cancelBooking(9999);
  ok(!c.ok);
});

// ── Suite 5: rescheduleBooking ────────────────────────────────────────────────
console.log('\n── rescheduleBooking ────────────────────────────────────────────');

test('reschedule to a free slot succeeds', function () {
  var r = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  var rs = booking.rescheduleBooking(r.booking.id, { date: OPEN_DATE, time: '14:00' });
  ok(rs.ok, rs.error);
  eq(rs.booking.time, '14:00');
  eq(rs.booking.status, 'confirmed');
  // original should be cancelled
  var all = booking.getAllBookings();
  var original = all.find(function (b) { return b.id === r.booking.id; });
  eq(original.status, 'cancelled');
});

test('reschedule to a taken slot is rejected and original stays confirmed', function () {
  // Book 10:00 (Alice) and 14:00 (Bob)
  var r1 = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  booking.createBooking({
    clientName: 'Bob', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '14:00',
  });

  // Try to reschedule Alice to 14:00 (taken by Bob)
  var rs = booking.rescheduleBooking(r1.booking.id, { date: OPEN_DATE, time: '14:00' });
  ok(!rs.ok, 'Should be rejected — slot taken by Bob');

  // Alice's original booking must still be confirmed
  var all = booking.getAllBookings();
  var alice = all.find(function (b) { return b.id === r1.booking.id; });
  eq(alice.status, 'confirmed', 'Original booking should remain confirmed after failed reschedule');
});

test('reschedule to a closed day is rejected', function () {
  var r = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  var rs = booking.rescheduleBooking(r.booking.id, { date: CLOSED_DATE, time: '10:00' });
  ok(!rs.ok);
});

test('reschedule of a cancelled booking is rejected', function () {
  var r = booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  booking.cancelBooking(r.booking.id);
  var rs = booking.rescheduleBooking(r.booking.id, { date: OPEN_DATE, time: '14:00' });
  ok(!rs.ok);
});

// ── Suite 6: getFreeSlots ─────────────────────────────────────────────────────
console.log('\n── getFreeSlots ─────────────────────────────────────────────────');

test('free slots on an open day returns non-empty array', function () {
  var slots = booking.getFreeSlots('haircut', OPEN_DATE);
  ok(slots.length > 0);
});

test('free slots on a closed day returns empty array', function () {
  var slots = booking.getFreeSlots('haircut', CLOSED_DATE);
  eq(slots.length, 0);
});

test('booked slot disappears from free slots', function () {
  booking.createBooking({
    clientName: 'Alice', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '10:00',
  });
  var slots = booking.getFreeSlots('haircut', OPEN_DATE, 'ana');
  var taken = slots.find(function (s) { return s.time === '10:00'; });
  ok(!taken, '10:00 should not appear in free slots for ana after booking');
});

test('color (120 min) last valid slot is 17:00 (ends 19:00)', function () {
  var slots = booking.getFreeSlots('color', OPEN_DATE, 'ana');
  var times = slots.map(function (s) { return s.time; });
  ok(times.indexOf('17:00') !== -1, '17:00 should be valid for color (ends at 19:00)');
  ok(times.indexOf('17:30') === -1, '17:30 would end at 19:30 — should not appear');
  ok(times.indexOf('18:00') === -1, '18:00 would end at 20:00 — should not appear');
});

test('wednesday: Luis has no free slots, Ana does', function () {
  var anaSlots  = booking.getFreeSlots('haircut', WED_DATE, 'ana');
  var luisSlots = booking.getFreeSlots('haircut', WED_DATE, 'luis');
  ok(anaSlots.length > 0,  'Ana should have free slots on Wednesday');
  eq(luisSlots.length, 0,  'Luis should have no slots on his day off');
});

// ── Suite 7: getNearestFreeSlots ──────────────────────────────────────────────
console.log('\n── getNearestFreeSlots ──────────────────────────────────────────');

test('returns up to 3 slots starting from a given date', function () {
  var slots = booking.getNearestFreeSlots('haircut', OPEN_DATE, 7, 3);
  ok(slots.length > 0);
  ok(slots.length <= 3);
  ok(slots[0].date >= OPEN_DATE);
});

test('skips closed days', function () {
  // Start on a Monday
  var slots = booking.getNearestFreeSlots('haircut', '2026-11-30', 7, 3); // 2026-11-30 = Mon
  slots.forEach(function (s) {
    ok(catalog.isSalonOpen(s.date), 'Slot date ' + s.date + ' should be an open day');
  });
});

// ── Suite 8: findBookings ─────────────────────────────────────────────────────
console.log('\n── findBookings ─────────────────────────────────────────────────');

test('findBookings returns confirmed bookings by name', function () {
  booking.createBooking({
    clientName: 'Maria Lopez', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '09:00',
  });
  var results = booking.findBookings('Maria');
  eq(results.length, 1);
  eq(results[0].clientName, 'Maria Lopez');
});

test('findBookings does not return cancelled bookings', function () {
  var r = booking.createBooking({
    clientName: 'Maria Lopez', serviceId: 'haircut',
    staffId: 'ana', date: OPEN_DATE, time: '09:00',
  });
  booking.cancelBooking(r.booking.id);
  var results = booking.findBookings('Maria');
  eq(results.length, 0);
});

test('findBookings matches a name inside a sentence (extra words ignored)', function () {
  booking.createBooking({
    clientName: 'QA Test', serviceId: 'manicure',
    staffId: 'ana', date: OPEN_DATE, time: '09:00',
  });
  eq(booking.findBookings('Cancel booking: QA Test,').length, 1);
  eq(booking.findBookings('Please cancel my booking for QA Test on').length, 1);
});

test('findBookings matches despite trailing comma / punctuation', function () {
  booking.createBooking({
    clientName: 'QA Test', serviceId: 'manicure',
    staffId: 'ana', date: OPEN_DATE, time: '09:00',
  });
  eq(booking.findBookings('QA Test,').length, 1);
  eq(booking.findBookings('QA Test;').length, 1);
});

test('findBookings does not match a different name that merely contains the search', function () {
  booking.createBooking({
    clientName: 'Diana Prince', serviceId: 'manicure',
    staffId: 'ana', date: OPEN_DATE, time: '09:00',
  });
  eq(booking.findBookings('Ana').length, 0);
  eq(booking.findBookings('Diana').length, 1);
});

// ── Suite 9: persistence via localStorage (Sesión 8, defecto b) ─────────────
console.log('\n── Persistence (localStorage) ───────────────────────────────────');

// In-memory fake storage with the same interface as localStorage
function fakeStorage() {
  var data = {};
  return {
    getItem:    function (k) { return (k in data) ? data[k] : null; },
    setItem:    function (k, v) { data[k] = String(v); },
    removeItem: function (k) { delete data[k]; },
    _data: data,
  };
}

test('persist → reset → load restores the same bookings', function () {
  var store = fakeStorage();
  booking.createBooking({ clientName: 'Maria Lopez', serviceId: 'haircut', staffId: 'ana', date: OPEN_DATE, time: '09:00' });
  booking.createBooking({ clientName: 'Carlos Ruiz', serviceId: 'facial', staffId: 'ana', date: OPEN_DATE, time: '11:00' });
  ok(booking.persist(store), 'persist should succeed');
  ok(store._data[booking.STORAGE_KEY], 'expected key in storage');

  booking.reset();
  eq(booking.getAllBookings().length, 0);
  ok(booking.loadPersisted(store), 'loadPersisted should succeed');
  var all = booking.getAllBookings();
  eq(all.length, 2);
  eq(all[0].clientName, 'Maria Lopez');
  eq(all[1].serviceId, 'facial');
});

test('cancelled status survives a reload', function () {
  var store = fakeStorage();
  var r = booking.createBooking({ clientName: 'Maria Lopez', serviceId: 'haircut', staffId: 'ana', date: OPEN_DATE, time: '09:00' });
  booking.cancelBooking(r.booking.id);
  booking.persist(store);

  booking.reset();
  ok(booking.loadPersisted(store));
  eq(booking.getAllBookings()[0].status, 'cancelled');
  eq(booking.findBookings('Maria').length, 0, 'cancelled booking stays hidden from findBookings');
});

test('new booking after reload gets a fresh id (no collision)', function () {
  var store = fakeStorage();
  booking.createBooking({ clientName: 'Maria Lopez', serviceId: 'haircut', staffId: 'ana', date: OPEN_DATE, time: '09:00' });
  booking.createBooking({ clientName: 'Carlos Ruiz', serviceId: 'facial', staffId: 'ana', date: OPEN_DATE, time: '11:00' });
  booking.persist(store);

  booking.reset();
  ok(booking.loadPersisted(store));
  var r = booking.createBooking({ clientName: 'Ana Gil', serviceId: 'manicure', staffId: 'ana', date: OPEN_DATE, time: '13:00' });
  ok(r.ok, 'new booking should be created');
  eq(r.booking.id, 3, 'expected next id 3, got ' + r.booking.id);
});

test('loadPersisted returns false and keeps the store empty on corrupt JSON', function () {
  var store = fakeStorage();
  store.setItem(booking.STORAGE_KEY, '{not json');
  eq(booking.loadPersisted(store), false);
  eq(booking.getAllBookings().length, 0);
});

test('loadPersisted returns false on non-array payload', function () {
  var store = fakeStorage();
  store.setItem(booking.STORAGE_KEY, '{"id":1}');
  eq(booking.loadPersisted(store), false);
  eq(booking.getAllBookings().length, 0);
});

test('loadPersisted returns false when an entry is invalid', function () {
  var store = fakeStorage();
  store.setItem(booking.STORAGE_KEY, JSON.stringify([{ id: 1, clientName: 'X' }]));
  eq(booking.loadPersisted(store), false);
  eq(booking.getAllBookings().length, 0);
});

test('loadPersisted returns false when nothing was ever saved', function () {
  var store = fakeStorage();
  eq(booking.loadPersisted(store), false);
  eq(booking.getAllBookings().length, 0);
});

test('persist/load do not throw without any storage available', function () {
  // No storage object passed and no global localStorage in this Node run:
  // both calls must fail closed (false), never throw.
  eq(booking.persist(), false);
  eq(booking.loadPersisted(), false);
  eq(booking.clearPersisted(), false);
});

// ── Summary ───────────────────────────────────────────────────────────────────
console.log('\n─────────────────────────────────────────────────────────────────');
console.log('Results: ' + PASS + ' passed, ' + FAIL + ' failed');
if (FAIL > 0) {
  process.exit(1);
} else {
  console.log('All tests passed ✅');
  process.exit(0);
}
