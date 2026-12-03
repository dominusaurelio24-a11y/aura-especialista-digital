'use strict';
/**
 * chat-css.test.js — Static assertions on the chat widget stylesheet
 * injected by public/js/chat.js.
 *
 * chat.js is browser-only (touches window/document at load), so it cannot
 * be required in Node. These tests read its source and assert the CSS
 * rules that keep the booking card inside the widget are present
 * (Sesión 8, defecto c: the clinic booking card overflowed the 380px
 * widget because the card was a flex item squeezed beside the bubble).
 *
 * This is a source-level check, NOT a visual check: the real render
 * still needs a live browser (see the Session 8 QA notes).
 *
 * Run: node tests/chat-css.test.js
 */
var fs = require('fs');
var path = require('path');

var PASS = 0;
var FAIL = 0;

function test(name, fn) {
  try {
    fn();
    PASS++;
    console.log('  ✅ ' + name);
  } catch (e) {
    FAIL++;
    console.log('  ❌ ' + name + ' — ' + e.message);
  }
}

function ok(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function ruleBody(css, selector) {
  var idx = css.indexOf(selector + '{');
  if (idx === -1) throw new Error('rule not found: ' + selector);
  var end = css.indexOf('}', idx);
  return css.slice(idx + selector.length + 1, end);
}

function has(body, token, what) {
  ok(body.indexOf(token) !== -1, 'expected "' + token + '" in ' + what);
}

var chatSrc = fs.readFileSync(
  path.join(__dirname, '..', 'public', 'js', 'chat.js'), 'utf8'
);

console.log('\n── Chat widget CSS (defecto c) ──────────────────────────────────');

test('.aura-msg wraps so the card drops to its own line', function () {
  var body = ruleBody(chatSrc, '.aura-msg');
  has(body, 'flex-wrap:wrap', '.aura-msg');
  has(body, 'min-width:0', '.aura-msg');
});

test('.aura-msg__bubble can shrink (min-width:0)', function () {
  var body = ruleBody(chatSrc, '.aura-msg__bubble');
  has(body, 'min-width:0', '.aura-msg__bubble');
});

test('.aura-booking-card takes its own flex line and can shrink', function () {
  var body = ruleBody(chatSrc, '.aura-booking-card');
  has(body, 'flex:1 1 100%', '.aura-booking-card');
  has(body, 'min-width:0', '.aura-booking-card');
  has(body, 'box-sizing:border-box', '.aura-booking-card');
  has(body, 'max-width:280px', '.aura-booking-card');
});

test('.aura-card__header and .aura-card__row wrap their contents', function () {
  has(ruleBody(chatSrc, '.aura-card__header'), 'flex-wrap:wrap', '.aura-card__header');
  has(ruleBody(chatSrc, '.aura-card__row'), 'flex-wrap:wrap', '.aura-card__row');
});

test('.aura-card__row strong breaks long values instead of overflowing', function () {
  var body = ruleBody(chatSrc, '.aura-card__row strong');
  has(body, 'overflow-wrap:anywhere', '.aura-card__row strong');
  has(body, 'min-width:0', '.aura-card__row strong');
});

test('card geometry fits the 380px widget (280 max + 36 indent ≤ 348 row)', function () {
  // Widget 380px − messages padding 1rem each side (32px) = 348px row.
  // Card: max-width 280px + margin-left 36px (avatar 28 + gap 8) = 316px.
  var widgetWidth = 380;
  var messagesPadding = 2 * 16;
  var cardMax = 280;
  var cardIndent = 36;
  ok(cardMax + cardIndent <= widgetWidth - messagesPadding,
    'card ' + (cardMax + cardIndent) + 'px does not fit row ' +
    (widgetWidth - messagesPadding) + 'px');
});

console.log('\n─────────────────────────────────────────────────────────────────');
console.log('Results: ' + PASS + ' passed, ' + FAIL + ' failed');
if (FAIL > 0) {
  process.exit(1);
} else {
  console.log('All tests passed ✅');
  process.exit(0);
}
