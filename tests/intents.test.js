/**
 * tests/intents.test.js
 *
 * Unit tests for intent detection and language detection.
 * Also includes end-to-end booking flow tests through processMessage().
 * Run: node tests/intents.test.js
 */

'use strict';

var assert  = require('assert');
var catalog = require('../public/js/catalog.js');
var booking = require('../public/js/booking.js');
var agent   = require('../public/js/agent.js');

// ── Test runner ───────────────────────────────────────────────────────────────

var PASS = 0;
var FAIL = 0;

function test(description, fn) {
  booking.reset();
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
  assert.strictEqual(actual, expected, msg || ('Expected "' + expected + '" got "' + actual + '"'));
}

function ok(val, msg) {
  assert.ok(val, msg || 'Expected truthy, got: ' + val);
}

function contains(str, sub, msg) {
  assert.ok(
    (str || '').toLowerCase().indexOf(sub.toLowerCase()) !== -1,
    msg || ('"' + str + '" should contain "' + sub + '"')
  );
}

// ── Suite 1: sample messages ───────────────────────────────────────────────
console.log('\n── Sample messages (intent + lang) ────────────────────────────');

agent.SAMPLE_MESSAGES.forEach(function (sample, i) {
  test(
    'sample ' + (i + 1) + ': "' + sample.message + '" → ' + sample.intent + ' / ' + sample.lang,
    function () {
      var detectedIntent = agent.detectIntent(sample.message);
      var detectedLang   = agent.detectLang(sample.message);
      eq(detectedIntent, sample.intent,
        'Intent mismatch for "' + sample.message + '": expected ' + sample.intent + ' got ' + detectedIntent);
      eq(detectedLang, sample.lang,
        'Lang mismatch for "' + sample.message + '": expected ' + sample.lang + ' got ' + detectedLang);
    }
  );
});

// ── Suite 2: extra intent coverage ───────────────────────────────────────────
console.log('\n── Extra intent coverage ────────────────────────────────────────');

var EXTRA = [
  { message: "Delete my appointment please",          intent: 'cancel'     },
  { message: "Move my booking to next week",          intent: 'reschedule' },
  { message: "Talk to a human",                       intent: 'human'      },
  { message: "What's your phone number?",             intent: 'faq'        },
  { message: "Do you do facials?",                    intent: 'faq'        },
  { message: "How long does a color take?",           intent: 'faq'        },
  { message: "Eliminar mi cita del jueves",           intent: 'cancel'     },
  { message: "Necesito mover mi cita",                intent: 'reschedule' },
  { message: "Quiero hablar con una persona",         intent: 'human'      },
  { message: "¿Dónde están ubicados?",               intent: 'faq'        },
  { message: "xkcd42 !!!",                            intent: 'other'      },
];

EXTRA.forEach(function (sample) {
  test(
    '"' + sample.message + '" → ' + sample.intent,
    function () {
      eq(agent.detectIntent(sample.message), sample.intent);
    }
  );
});

// ── Suite 3: language detection ───────────────────────────────────────────────
console.log('\n── Language detection ───────────────────────────────────────────');

test('detects English for "What are your hours?"', function () {
  eq(agent.detectLang('What are your hours?'), 'en');
});

test('detects Spanish for "¿Cuáles son los horarios?"', function () {
  eq(agent.detectLang('¿Cuáles son los horarios?'), 'es');
});

test('detects Spanish for accented words', function () {
  eq(agent.detectLang('¿Cuánto cuesta la manicura?'), 'es');
});

test('detects English for mixed but mostly English', function () {
  eq(agent.detectLang('I want to book an appointment'), 'en');
});

// ── Suite 4: FAQ replies ──────────────────────────────────────────────────────
console.log('\n── FAQ replies ──────────────────────────────────────────────────');

test('hours reply EN contains "Tuesday"', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('What are your hours?', state, booking);
  contains(result.reply, 'Tuesday');
  eq(result.intent, 'faq');
  eq(result.lang,   'en');
});

test('hours reply ES contains "martes"', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('¿Cuáles son los horarios?', state, booking);
  contains(result.reply, 'martes');
  eq(result.lang, 'es');
});

test('address reply contains Miami', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('Where are you located?', state, booking);
  contains(result.reply, 'Miami');
});

test('price reply contains haircut price $55', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('How much does a haircut cost?', state, booking);
  contains(result.reply, '55');
});

test('service info reply for facial contains $70', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('Tell me about your facial service', state, booking);
  contains(result.reply, '70');
});

// ── Suite 5: booking flow end-to-end ─────────────────────────────────────────
console.log('\n── Booking flow end-to-end ──────────────────────────────────────');

test('EN: multi-turn booking flow completes and creates a booking', function () {
  var state = agent.freshState();
  var r1, r2, r3, r4;

  // Turn 1: express intent + service
  r1 = agent.processMessage("I'd like to book a haircut", state, booking);
  state = r1.state;
  eq(r1.intent, 'book');
  contains(r1.reply, 'date');  // asks for date

  // Turn 2: provide date
  r2 = agent.processMessage('2026-12-01', state, booking);  // Tuesday
  state = r2.state;
  contains(r2.reply, '');  // asks for time

  // Turn 3: provide time
  r3 = agent.processMessage('10:00', state, booking);
  state = r3.state;

  // Turn 4: provide name
  r4 = agent.processMessage('Maria Lopez', state, booking);
  state = r4.state;

  // Should be confirmed
  contains(r4.reply, 'confirmed', 'Expected confirmation in reply: ' + r4.reply);
  ok(r4.booking, 'Expected booking object in result');
  eq(r4.booking.serviceId, 'haircut');
  eq(r4.booking.date, '2026-12-01');
  eq(r4.booking.time, '10:00');
  eq(r4.booking.clientName, 'Maria Lopez');
});

test('ES: multi-turn booking flow completes in Spanish', function () {
  var state = agent.freshState();
  var r1, r2, r3, r4;

  r1 = agent.processMessage('Quiero reservar un corte de cabello', state, booking);
  state = r1.state;
  eq(r1.lang, 'es');

  r2 = agent.processMessage('2026-12-02', state, booking);  // Wednesday
  state = r2.state;

  r3 = agent.processMessage('11:00', state, booking);
  state = r3.state;

  r4 = agent.processMessage('Ana García', state, booking);
  state = r4.state;

  contains(r4.reply, 'confirmad', 'Expected Spanish confirmation: ' + r4.reply);
  ok(r4.booking, 'Expected booking object');
});

test('when slot is taken, agent offers alternatives', function () {
  var state1 = agent.freshState();
  var state2 = agent.freshState();

  // Book 10:00 with both staff via direct booking API so they're taken
  booking.createBooking({ clientName: 'Alice', serviceId: 'haircut', staffId: 'ana',  date: '2026-12-01', time: '10:00' });
  booking.createBooking({ clientName: 'Bob',   serviceId: 'haircut', staffId: 'luis', date: '2026-12-01', time: '10:00' });

  // Now try to book the same slot through the agent
  var r1 = agent.processMessage("I'd like to book a haircut", state2, booking);
  state2 = r1.state;
  var r2 = agent.processMessage('2026-12-01', state2, booking);
  state2 = r2.state;
  var r3 = agent.processMessage('10:00', state2, booking);

  // Should mention alternatives
  var replyLower = (r3.reply || '').toLowerCase();
  ok(
    replyLower.indexOf('taken') !== -1 ||
    replyLower.indexOf('already') !== -1 ||
    replyLower.indexOf('ocupado') !== -1 ||
    replyLower.indexOf('available') !== -1 ||
    replyLower.indexOf('option') !== -1 ||
    replyLower.indexOf('opci') !== -1,
    'Expected alternatives message, got: ' + r3.reply
  );
});

// ── Suite 6: cancel flow ──────────────────────────────────────────────────────
console.log('\n── Cancel flow ──────────────────────────────────────────────────');

test('EN: cancel flow finds and cancels a booking', function () {
  // Create a booking directly
  booking.createBooking({
    clientName: 'Rosa Smith', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-01', time: '09:00',
  });

  var state = agent.freshState();
  var r1 = agent.processMessage('I need to cancel my appointment', state, booking);
  state = r1.state;
  eq(r1.intent, 'cancel');
  contains(r1.reply, 'name');  // asks for name

  var r2 = agent.processMessage('Rosa Smith', state, booking);
  contains(r2.reply, 'cancelled');
});

test('ES: cancel flow in Spanish', function () {
  booking.createBooking({
    clientName: 'Laura Pérez', serviceId: 'facial',
    staffId: 'ana', date: '2026-12-01', time: '10:00',
  });

  var state = agent.freshState();
  var r1 = agent.processMessage('Necesito cancelar mi cita', state, booking);
  state = r1.state;
  eq(r1.lang, 'es');

  var r2 = agent.processMessage('Laura Pérez', state, booking);
  contains(r2.reply, 'cancelad');
});

test('cancel with unknown name returns honest error', function () {
  var state = agent.freshState();
  var r1 = agent.processMessage('Cancel my appointment', state, booking);
  state = r1.state;
  var r2 = agent.processMessage('Nobody Nope', state, booking);
  var replyLower = (r2.reply || '').toLowerCase();
  ok(
    replyLower.indexOf("couldn't find") !== -1 ||
    replyLower.indexOf('no encontré') !== -1 ||
    replyLower.indexOf('not found') !== -1,
    'Expected not-found message, got: ' + r2.reply
  );
});

// ── Suite 6b: cancel/reschedule with name + date together (Sesión 8, defecto a) ──
console.log('\n── Cancel/reschedule with name + date ───────────────────────────');

test('EN: cancel works when name and date arrive together', function () {
  booking.createBooking({
    clientName: 'Rosa Smith', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-01', time: '09:00',
  });

  var state = agent.freshState();
  var r1 = agent.processMessage('I need to cancel my appointment', state, booking);
  state = r1.state;
  var r2 = agent.processMessage('Rosa Smith 2026-12-01', state, booking);
  contains(r2.reply, 'cancelled');
  eq(booking.getAllBookings()[0].status, 'cancelled');
});

test('ES: cancel works when name and date arrive together', function () {
  booking.createBooking({
    clientName: 'Laura Pérez', serviceId: 'facial',
    staffId: 'ana', date: '2026-12-01', time: '10:00',
  });

  var state = agent.freshState();
  var r1 = agent.processMessage('Necesito cancelar mi cita', state, booking);
  state = r1.state;
  var r2 = agent.processMessage('Laura Pérez 2026-12-01', state, booking);
  contains(r2.reply, 'cancelad');
  eq(booking.getAllBookings()[0].status, 'cancelled');
});

test('EN: cancel works with date only', function () {
  booking.createBooking({
    clientName: 'Rosa Smith', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-01', time: '09:00',
  });

  var state = agent.freshState();
  var r1 = agent.processMessage('I need to cancel my appointment', state, booking);
  state = r1.state;
  var r2 = agent.processMessage('2026-12-01', state, booking);
  contains(r2.reply, 'cancelled');
});

test('EN: reschedule finds the booking when name and date arrive together', function () {
  booking.createBooking({
    clientName: 'Rosa Smith', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-01', time: '09:00',
  });

  var state = agent.freshState();
  var r1 = agent.processMessage('I need to reschedule my appointment', state, booking);
  state = r1.state;
  var r2 = agent.processMessage('Rosa Smith 2026-12-01', state, booking);
  contains(r2.reply, 'new date');
  var r3 = agent.processMessage('2026-12-02 at 11:00', r2.state, booking);
  contains(r3.reply, 'Rescheduled');
});

// ── Suite 6c: live-QA cancel regressions (Sesión 8, segunda vuelta) ──────────
// The live visual QA (3 dic 09:20-09:27) showed cancel failing 3 times
// even though the booking existed: the first message's details were
// discarded, and "Cancel booking: NAME," / "NAME," never matched.
console.log('\n── Live-QA cancel regressions ───────────────────────────────────────');

test('EN: cancel in ONE message with name+date cancels at once (no ask first)', function () {
  booking.createBooking({
    clientName: 'QA Test', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-08', time: '10:00',
  });

  var state = agent.freshState();
  var r = agent.processMessage('Please cancel my booking for QA Test on 2026-12-08', state, booking);
  contains(r.reply, 'cancelled');
  eq(booking.getAllBookings()[0].status, 'cancelled');
});

test('EN: cancel with "Cancel booking: NAME, DATE" cancels at once', function () {
  booking.createBooking({
    clientName: 'QA Test', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-08', time: '10:00',
  });

  var state = agent.freshState();
  var r = agent.processMessage('Cancel booking: QA Test, 2026-12-08', state, booking);
  contains(r.reply, 'cancelled');
  eq(booking.getAllBookings()[0].status, 'cancelled');
});

test('EN: guided cancel with trailing comma cancels ("QA Test, 2026-12-08")', function () {
  booking.createBooking({
    clientName: 'QA Test', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-08', time: '10:00',
  });

  var state = agent.freshState();
  var r1 = agent.processMessage('I want to cancel my appointment', state, booking);
  state = r1.state;
  var r2 = agent.processMessage('QA Test, 2026-12-08', state, booking);
  contains(r2.reply, 'cancelled');
  eq(booking.getAllBookings()[0].status, 'cancelled');
});

test('ES: cancel in ONE message with name+date cancels at once', function () {
  booking.createBooking({
    clientName: 'Laura Pérez', serviceId: 'facial',
    staffId: 'ana', date: '2026-12-01', time: '10:00',
  });

  var state = agent.freshState();
  var r = agent.processMessage('Necesito cancelar mi cita de Laura Pérez 2026-12-01', state, booking);
  contains(r.reply, 'cancelad');
  eq(booking.getAllBookings()[0].status, 'cancelled');
});

test('EN: reschedule in ONE message finds the booking at once', function () {
  booking.createBooking({
    clientName: 'Rosa Smith', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-01', time: '09:00',
  });

  var state = agent.freshState();
  var r1 = agent.processMessage('Please reschedule my booking for Rosa Smith on 2026-12-01', state, booking);
  contains(r1.reply, 'new date');
  var r2 = agent.processMessage('2026-12-02 at 11:00', r1.state, booking);
  contains(r2.reply, 'Rescheduled');
});

// ── Suite 6d: lookup ("Do I have a booking?") ───────────────────────────────
// The live QA showed the widget answering "unable to check our live
// booking system" after a reload: the rule engine had no lookup intent
// and the backend (Gemini) never sees the local store.
console.log('\n── Lookup ─────────────────────────────────────────────────────────');

test('EN: lookup confirms a booking from the store and returns it (card data)', function () {
  booking.createBooking({
    clientName: 'QA Test', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-08', time: '10:00',
  });

  var state = agent.freshState();
  var r = agent.processMessage('Do I have a booking under QA Test on 2026-12-08?', state, booking);
  contains(r.reply, '2026-12-08');
  ok(r.booking, 'Expected the booking back so the widget can render its card');
  eq(r.booking.clientName, 'QA Test');
});

test('ES: lookup confirms a booking in Spanish', function () {
  booking.createBooking({
    clientName: 'QA Test', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-08', time: '10:00',
  });

  var state = agent.freshState();
  var r = agent.processMessage('¿Tengo una cita a nombre de QA Test?', state, booking);
  contains(r.reply, '2026-12-08');
  ok(r.booking, 'Expected the booking back so the widget can render its card');
});

test('EN: lookup with no bookings is honest (no invented booking)', function () {
  var state = agent.freshState();
  var r = agent.processMessage('Do I have a booking?', state, booking);
  ok(/no active bookings/i.test(r.reply), 'Expected "no active bookings", got: ' + r.reply);
  eq(r.booking, undefined);
});

test('EN: lookup for an unknown name reports not found', function () {
  booking.createBooking({
    clientName: 'QA Test', serviceId: 'manicure',
    staffId: 'ana', date: '2026-12-08', time: '10:00',
  });

  var state = agent.freshState();
  var r = agent.processMessage('Do I have a booking under Nobody Nope?', state, booking);
  ok(/couldn't find/i.test(r.reply), 'Expected not-found, got: ' + r.reply);
});

// ── Suite 6e: isBookingRelated (widget routing, chat.js) ────────────────────
// chat.js routes booking-related messages to the local rule engine
// instead of the live-AI backend, which never sees local bookings.
console.log('\n── Widget routing (isBookingRelated) ────────────────────────────');

test('routing: fresh book/cancel/reschedule/lookup go local', function () {
  var s = agent.freshState();
  ok(agent.isBookingRelated("I'd like to book a manicure", s));
  ok(agent.isBookingRelated('Please cancel my booking for QA Test on 2026-12-08', s));
  ok(agent.isBookingRelated('I need to reschedule my appointment', s));
  ok(agent.isBookingRelated('Do I have a booking under QA Test?', s));
});

test('routing: fresh FAQ/human go to the backend, not local', function () {
  var s = agent.freshState();
  eq(agent.isBookingRelated('What are your hours?', s), false);
  eq(agent.isBookingRelated('How much does a facial cost?', s), false);
  eq(agent.isBookingRelated('I want to speak to a person', s), false);
});

test('routing: mid-flow data stays local (booking flow in progress)', function () {
  var s = agent.freshState();
  s.bookingFlow.serviceId = 'manicure';
  s.bookingFlow.date = '2026-12-08';
  ok(agent.isBookingRelated('10:00', s));
  ok(agent.isBookingRelated('QA Test', s));
});

test('routing: mid-cancel wait stays local', function () {
  var s = agent.freshState();
  s.intent = 'cancel';
  s.cancelFlow.awaitingDetails = true;
  ok(agent.isBookingRelated('QA Test, 2026-12-08', s));
});

// ── Suite 6f: Spanish nuances (Sesión 8, tercera vuelta) ───────────────────
// Live re-QA (3 dic 09:49, §7): (a) with the site in ES the booking
// replies stayed in English — the agent locked its language on the
// first (English) message and the widget never passed the site
// language; (b) "Por favor cancela mi reserva de…" was read as lookup.
console.log('\n── Spanish nuances (round 3) ────────────────────────────────────');

test('ES: natural cancel phrasings detect as cancel, not lookup', function () {
  eq(agent.detectIntent('Por favor cancela mi reserva de Prueba QA 3 el 2026-12-10'), 'cancel');
  eq(agent.detectIntent('Cancela mi cita, por favor'), 'cancel');
  eq(agent.detectIntent('Quiero cancelar mi reserva del 2026-12-10'), 'cancel');
  eq(agent.detectIntent('Anula mi cita del jueves'), 'cancel');
  eq(agent.detectIntent('Cancelo mi reserva, por favor'), 'cancel');
});

test('ES: lookup phrasings still detect as lookup (no false positive)', function () {
  eq(agent.detectIntent('¿Tengo una reserva?'), 'lookup');
  eq(agent.detectIntent('Ver mi reserva'), 'lookup');
  eq(agent.detectIntent('¿Tengo una cita a mi nombre?'), 'lookup');
});

test('ES: natural cancel in ONE message cancels at once, in Spanish', function () {
  booking.createBooking({
    clientName: 'Prueba QA 3', serviceId: 'facial',
    staffId: 'ana', date: '2026-12-10', time: '14:00',
  });

  var state = agent.freshState();
  var r = agent.processMessage('Por favor cancela mi reserva de Prueba QA 3 el 2026-12-10', state, booking);
  eq(r.intent, 'cancel');
  contains(r.reply, 'cancelad');
  eq(booking.getAllBookings()[0].status, 'cancelled');
});

test('site language hint: EN session answers booking in ES when site=ES', function () {
  // Same session as the live re-QA: English turns first, then the
  // site switches to ES and the user writes in Spanish.
  var state = agent.freshState();
  var r1 = agent.processMessage("I'd like to book a manicure", state, booking);
  state = r1.state;
  agent.processMessage('2026-12-09', state, booking);
  agent.processMessage('11:00', state, booking);
  var rName = agent.processMessage('QA Test 2', state, booking);
  state = rName.state;
  contains(rName.reply, 'Booking confirmed');

  // Site switches to ES; the widget passes the site language as a hint.
  var r2 = agent.processMessage(
    'Quiero reservar un facial para Prueba QA 3 el 2026-12-10 a las 14:00 con Ana',
    state, booking, 'es');
  state = r2.state;
  eq(r2.lang, 'es');
  contains(r2.reply, 'nombre');

  var r3 = agent.processMessage('Prueba QA 3', state, booking, 'es');
  state = r3.state;
  contains(r3.reply, 'confirmad');
  ok(r3.booking, 'Expected booking object');

  var r4 = agent.processMessage('¿Tengo una reserva?', state, booking, 'es');
  eq(r4.lang, 'es');
  contains(r4.reply, 'tienes');
});

test('site language hint: greeting follows the site language', function () {
  var state = agent.freshState();
  var r = agent.processMessage('', state, booking, 'es');
  contains(r.reply, '¡Hola!');
  eq(r.lang, 'es');
});

test('site language hint: toggling back to EN switches replies back', function () {
  // One-shot FAQ intents reset after each turn, so the toggle is
  // observable without a booking flow locking the intent.
  var state = agent.freshState();
  var r1 = agent.processMessage('¿Cuáles son los horarios?', state, booking, 'es');
  eq(r1.lang, 'es');
  contains(r1.reply, 'martes');
  var r2 = agent.processMessage('What are your hours?', state, booking, 'en');
  eq(r2.lang, 'en');
  contains(r2.reply, 'Tuesday');
});

test('no hint: language still detected from the message (old behaviour)', function () {
  var state = agent.freshState();
  var r1 = agent.processMessage('Quiero reservar un facial', state, booking);
  eq(r1.lang, 'es');
  var state2 = agent.freshState();
  var r2 = agent.processMessage('What are your hours?', state2, booking);
  eq(r2.lang, 'en');
});

// ── Suite 7: human handoff ────────────────────────────────────────────────────
console.log('\n── Human handoff ────────────────────────────────────────────────');

test('EN: human intent triggers handoff and sets needsHuman', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('I want to speak to a person', state, booking);
  eq(result.intent, 'human');
  ok(result.state.needsHuman);
  contains(result.reply, 'team');
});

test('ES: human intent triggers handoff in Spanish', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('Quiero hablar con una persona', state, booking);
  eq(result.lang, 'es');
  ok(result.state.needsHuman);
  contains(result.reply, 'colabor');
});

// ── Suite 8: "I don't know" / other ──────────────────────────────────────────
console.log('\n── Other / dontKnow ─────────────────────────────────────────────');

test('unknown message triggers honest "I don\'t know" in EN', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('xkcd42 !!!', state, booking);
  eq(result.intent, 'other');
  var replyLower = (result.reply || '').toLowerCase();
  ok(
    replyLower.indexOf("not sure") !== -1 ||
    replyLower.indexOf("don't know") !== -1 ||
    replyLower.indexOf("outside") !== -1 ||
    replyLower.indexOf("connect") !== -1,
    'Expected honest dontKnow reply, got: ' + result.reply
  );
});

test('unknown message in Spanish triggers ES reply', function () {
  var state  = agent.freshState();
  var result = agent.processMessage('¿Qué es el universo?', state, booking);
  eq(result.lang, 'es');
  contains(result.reply, 'inform');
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
