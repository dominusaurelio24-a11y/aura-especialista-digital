/**
 * chat.js — Aura chat widget
 *
 * Self-contained chat UI: open/close, greeting, typing indicator,
 * message history, booking confirmation cards.
 * Wired to AuraAgent + AuraBooking (loaded before this script).
 * Prefers the Node/Gemini backend (/api/chat) when reachable;
 * falls back silently to the rule-based agent when it is not.
 *
 * Public surface:
 *   openChat(serviceHint?)  — called by buttons in index.html
 *   closeChat()
 */

(function () {
  'use strict';

  // ── State ─────────────────────────────────────────────────────
  var _open        = false;
  var _messages    = [];          // { role:'aura'|'user', text, card? }
  var _agentState  = null;        // AuraAgent conversation state (rule-based fallback)
  var _booking     = null;        // AuraBooking instance
  var _greeted     = false;
  var _typing      = false;

  // ── Backend config ────────────────────────────────────────────
  // Set RENDER_BACKEND_URL to the Render service URL after Task 20 deploy.
  // Example: 'https://aura-backend-xxxx.onrender.com'
  // Leave as empty string to use auto-detection below.
  var RENDER_BACKEND_URL = 'https://aura-backend-4yfn.onrender.com';  // ← fill in after Render deploy

  var _backendUrl = (function () {
    if (typeof window === 'undefined') return null;
    // If a Render URL is explicitly configured, always use it
    if (RENDER_BACKEND_URL) return RENDER_BACKEND_URL;
    var origin = window.location.origin;
    // GitHub Pages or file:// → talk to localhost:3000 (dev) or Render (prod)
    if (origin === 'null' || origin.indexOf('github.io') !== -1 || origin.indexOf('file:') !== -1) {
      return 'http://localhost:3000';
    }
    return origin; // same-origin (Node serves the static files)
  })();

  var _backendAlive   = null;   // null=unknown, true=live, false=down
  var _sessionId      = 'sess-' + Math.random().toString(36).slice(2);

  // ── Init ──────────────────────────────────────────────────────

  function init() {
    _booking     = AuraBooking;
    _agentState  = AuraAgent.freshState('web');
    // Restore bookings saved in a previous visit (Sesión 8, defecto b).
    // If nothing was saved (or it is corrupt), start with an empty store.
    try { _booking.loadPersisted(); } catch (e) { /* start empty */ }
    _injectStyles();
    _buildDOM();
    _bindEvents();

    // When the user toggles the site language, sync the agent's locked
    // language too (tercera vuelta): otherwise a session that started
    // in English keeps answering booking questions in English even
    // after the site is switched to Spanish.
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('aura:langchange', function (e) {
        var l = e && e.detail && e.detail.lang;
        if ((l === 'en' || l === 'es') && _agentState) _agentState.lang = l;
      });
    }
  }

  /**
   * The site language from AuraI18n (i18n.js), or null when unavailable.
   * The widget passes it to the rule engine on every turn so booking
   * replies follow the language the user chose on the site.
   */
  function _siteLang() {
    try {
      if (typeof AuraI18n !== 'undefined' && AuraI18n.getCurrentLang) {
        var l = AuraI18n.getCurrentLang();
        if (l === 'en' || l === 'es') return l;
      }
    } catch (e) { /* i18n unavailable — agent detects from the message */ }
    return null;
  }

  // ── Open / close ──────────────────────────────────────────────

  function openChat(serviceHint) {
    _open = true;
    var root = document.getElementById('chat-root');
    if (root) root.setAttribute('aria-hidden', 'false');

    var widget = document.getElementById('aura-chat-widget');
    if (widget) {
      widget.classList.add('aura-chat--open');
      widget.setAttribute('aria-hidden', 'false');
    }

    var fab = document.getElementById('aura-chat-fab');
    if (fab) fab.setAttribute('aria-expanded', 'true');

    // Focus the input
    setTimeout(function () {
      var inp = document.getElementById('aura-chat-input');
      if (inp) inp.focus();
    }, 100);

    // Send greeting on first open
    if (!_greeted) {
      _greeted = true;
      _showTyping(true);
      // Greeting always comes from the rule-based agent (no need for a backend round-trip)
      setTimeout(function () {
        _showTyping(false);
        var greetResult = AuraAgent.processMessage('', _agentState, _booking, _siteLang());
        _agentState = greetResult.state;
        _pushMessage('aura', greetResult.reply);
      }, 700);

      // If a previous visit left active bookings, show the latest one
      // again (Sesión 8 segunda vuelta, defecto b): after a reload the
      // chat starts empty, so the booking card must reappear from the
      // persisted store instead of staying invisible.
      setTimeout(function () {
        try {
          var active = _booking.getAllBookings().filter(function (b) { return b.status === 'confirmed'; });
          if (active.length > 0) {
            var latest = active[active.length - 1];
            var upcomingText = (_agentState && _agentState.lang === 'es')
              ? 'Aquí tienes tu próxima cita:'
              : "Here's your upcoming booking:";
            _pushMessage('aura', upcomingText, _makeBookingCard(latest));
          }
        } catch (e) { /* no card if the store is unavailable */ }
      }, 1400);
    }

    // If a service hint was given, queue a pre-filled message
    if (serviceHint && _greeted) {
      setTimeout(function () {
        var text = "I'd like to book: " + serviceHint;
        _sendMessage(text);
      }, 900);
    } else if (serviceHint && !_greeted) {
      // Service hint after the greeting
      setTimeout(function () {
        var text = "I'd like to book: " + serviceHint;
        _sendMessage(text);
      }, 1600);
    }
  }

  function closeChat() {
    _open = false;
    var widget = document.getElementById('aura-chat-widget');
    if (widget) {
      widget.classList.remove('aura-chat--open');
      widget.setAttribute('aria-hidden', 'true');
    }
    var fab = document.getElementById('aura-chat-fab');
    if (fab) {
      fab.setAttribute('aria-expanded', 'false');
      fab.focus();
    }
    var root = document.getElementById('chat-root');
    if (root) root.setAttribute('aria-hidden', 'true');
  }

  // ── Messaging ─────────────────────────────────────────────────

  function _sendMessage(text) {
    text = (text || '').trim();
    if (!text) return;

    // Clear input
    var inp = document.getElementById('aura-chat-input');
    if (inp && inp.value === text) inp.value = '';

    // Show user message
    _pushMessage('user', text);

    // Show typing indicator while agent thinks
    _showTyping(true);

    _getReply(text, function (reply, bookingResult) {
      _showTyping(false);
      var card = null;
      if (bookingResult) {
        card = _makeBookingCard(bookingResult);
      }
      _pushMessage('aura', reply, card);
    });
  }

  /**
   * Try the backend first; fall back silently to the rule-based agent.
   * Calls cb(replyText, bookingObject|null).
   *
   * Booking intents ALWAYS go to the local rule engine, which owns the
   * booking store (Sesión 8, segunda vuelta): the live-AI backend never
   * sees local bookings, so with the backend awake, cancel/lookup and
   * persistence silently break when Gemini answers instead. Everything
   * else still tries the backend first.
   */
  function _getReply(text, cb) {
    if (typeof AuraAgent !== 'undefined' && AuraAgent.isBookingRelated &&
        AuraAgent.isBookingRelated(text, _agentState)) {
      _ruleBasedReply(text, cb);
      return;
    }

    // If we already know the backend is down, go straight to fallback
    if (_backendAlive === false) {
      _ruleBasedReply(text, cb);
      return;
    }

    var url = _backendUrl + '/api/chat';
    var done = false;
    // Timeout: if no response in 5 s, fall back
    var timer = setTimeout(function () {
      if (!done) {
        done = true;
        _backendAlive = false;
        _ruleBasedReply(text, cb);
      }
    }, 5000);

    try {
      fetch(url, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ message: text, sessionId: _sessionId }),
      })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        _backendAlive = true;
        cb(data.reply || '', null);
      })
      .catch(function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        _backendAlive = false;
        _ruleBasedReply(text, cb);
      });
    } catch (e) {
      if (!done) {
        done = true;
        clearTimeout(timer);
        _backendAlive = false;
        _ruleBasedReply(text, cb);
      }
    }
  }

  /**
   * Rule-based fallback — identical to the original _sendMessage logic.
   */
  function _ruleBasedReply(text, cb) {
    // Small simulated delay for realism
    setTimeout(function () {
      var result = AuraAgent.processMessage(text, _agentState, _booking, _siteLang());
      _agentState = result.state;
      // Persist after any mutation so bookings survive a reload (defecto b)
      if (result.booking || result.cancelledBooking || result.rescheduledBooking) {
        try { _booking.persist(); } catch (e) { /* storage unavailable */ }
      }
      cb(result.reply, result.booking || null);
    }, 600 + Math.random() * 400);
  }

  function _pushMessage(role, text, card) {
    var msg = { role: role, text: text, card: card || null };
    _messages.push(msg);
    _renderMessage(msg);
    _scrollToBottom();
  }

  // ── Typing indicator ──────────────────────────────────────────

  function _showTyping(show) {
    _typing = show;
    var indicator = document.getElementById('aura-typing');
    if (!indicator) return;
    if (show) {
      indicator.style.display = 'flex';
      _scrollToBottom();
    } else {
      indicator.style.display = 'none';
    }
  }

  // ── Rendering ─────────────────────────────────────────────────

  function _renderMessage(msg) {
    var list = document.getElementById('aura-chat-messages');
    if (!list) return;

    var item = document.createElement('div');
    item.className = 'aura-msg aura-msg--' + msg.role;
    item.setAttribute('role', 'listitem');

    if (msg.role === 'aura') {
      var avatar = document.createElement('div');
      avatar.className = 'aura-msg__avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = '✨';
      item.appendChild(avatar);
    }

    var bubble = document.createElement('div');
    bubble.className = 'aura-msg__bubble';
    // Render markdown-lite: **bold** and newlines
    bubble.innerHTML = _renderMarkdown(msg.text);
    item.appendChild(bubble);

    // Booking confirmation card
    if (msg.card) {
      var cardEl = document.createElement('div');
      cardEl.className = 'aura-booking-card';
      cardEl.innerHTML = msg.card;
      item.appendChild(cardEl);
    }

    list.appendChild(item);
  }

  function _renderMarkdown(text) {
    return (text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br>');
  }

  // Booking card labels follow the conversation language (tercera
  // vuelta): the card used to be hardcoded in English even when the
  // site — and the reply next to it — were in Spanish.
  var CARD_LABELS = {
    en: { confirmed: 'Booking Confirmed', badge: '✅ Confirmed', service: 'Service', date: 'Date', time: 'Time', staff: 'Staff', name: 'Name', price: 'Price' },
    es: { confirmed: 'Cita Confirmada',   badge: '✅ Confirmada', service: 'Servicio', date: 'Fecha', time: 'Hora', staff: 'Estilista', name: 'Nombre', price: 'Precio' },
  };

  function _makeBookingCard(booking) {
    var lang = (_agentState && _agentState.lang) || _siteLang() || 'en';
    if (lang !== 'es') lang = 'en';
    var L = CARD_LABELS[lang];
    var svc = AuraCatalog.getService(booking.serviceId);
    var svcName = svc ? (svc.name[lang] || svc.name.en) : booking.serviceId;
    var svcIcon = svc ? svc.icon : '📋';
    var price   = svc ? '$' + svc.priceUSD : '';

    return '<div class="aura-card__header">' +
      '<span class="aura-card__icon">' + svcIcon + '</span>' +
      '<div>' +
        '<div class="aura-card__title">' + L.confirmed + '</div>' +
        '<div class="aura-card__id">#' + booking.id + '</div>' +
      '</div>' +
      '<span class="aura-card__badge">' + L.badge + '</span>' +
    '</div>' +
    '<div class="aura-card__body">' +
      '<div class="aura-card__row"><span>' + L.service + '</span><strong>' + svcName + ' ' + svcIcon + '</strong></div>' +
      '<div class="aura-card__row"><span>' + L.date + '</span><strong>' + booking.date + '</strong></div>' +
      '<div class="aura-card__row"><span>' + L.time + '</span><strong>' + booking.time + '</strong></div>' +
      '<div class="aura-card__row"><span>' + L.staff + '</span><strong>' + _capitalize(booking.staffId) + '</strong></div>' +
      '<div class="aura-card__row"><span>' + L.name + '</span><strong>' + booking.clientName + '</strong></div>' +
      (price ? '<div class="aura-card__row"><span>' + L.price + '</span><strong>' + price + '</strong></div>' : '') +
    '</div>';
  }

  function _capitalize(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  function _scrollToBottom() {
    var list = document.getElementById('aura-chat-messages');
    if (list) list.scrollTop = list.scrollHeight;
  }

  // ── DOM construction ──────────────────────────────────────────

  function _buildDOM() {
    // FAB button
    var fab = document.createElement('button');
    fab.id = 'aura-chat-fab';
    fab.className = 'aura-fab';
    fab.setAttribute('aria-label', 'Chat with Aura');
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-controls', 'aura-chat-widget');
    fab.innerHTML = '<span class="aura-fab__icon">💬</span><span class="aura-fab__label">Chat with Aura</span>';
    fab.addEventListener('click', function () {
      if (_open) closeChat(); else openChat();
    });

    // Widget
    var widget = document.createElement('div');
    widget.id = 'aura-chat-widget';
    widget.className = 'aura-chat';
    widget.setAttribute('role', 'dialog');
    widget.setAttribute('aria-label', 'Chat with Aura');
    widget.setAttribute('aria-hidden', 'true');

    widget.innerHTML =
      '<div class="aura-chat__header">' +
        '<div class="aura-chat__header-info">' +
          '<div class="aura-chat__avatar" aria-hidden="true">✨</div>' +
          '<div>' +
            '<div class="aura-chat__name">Aura</div>' +
            '<div class="aura-chat__status"><span class="aura-chat__dot"></span>AI Receptionist · Online</div>' +
          '</div>' +
        '</div>' +
        '<button class="aura-chat__close" id="aura-chat-close" aria-label="Close chat">✕</button>' +
      '</div>' +

      '<div class="aura-chat__messages" id="aura-chat-messages" role="list" aria-live="polite" aria-label="Conversation">' +
        '<div class="aura-typing" id="aura-typing" role="status" aria-label="Aura is typing" style="display:none;">' +
          '<div class="aura-typing__avatar" aria-hidden="true">✨</div>' +
          '<div class="aura-typing__dots">' +
            '<span class="aura-typing__dot"></span>' +
            '<span class="aura-typing__dot"></span>' +
            '<span class="aura-typing__dot"></span>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="aura-chat__footer">' +
        '<div class="aura-chat__input-row">' +
          '<input id="aura-chat-input" class="aura-chat__input" type="text" ' +
            'placeholder="Type a message…" autocomplete="off" aria-label="Message to Aura" />' +
          '<button id="aura-chat-send" class="aura-chat__send" aria-label="Send message">➤</button>' +
        '</div>' +
        '<div class="aura-chat__hint">Powered by Aura · Salón Aura 2026</div>' +
      '</div>';

    var root = document.getElementById('chat-root');
    if (root) {
      root.appendChild(fab);
      root.appendChild(widget);
    } else {
      document.body.appendChild(fab);
      document.body.appendChild(widget);
    }
  }

  function _bindEvents() {
    document.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'aura-chat-close') {
        closeChat();
      }
      if (e.target && e.target.id === 'aura-chat-send') {
        var inp = document.getElementById('aura-chat-input');
        if (inp) _sendMessage(inp.value);
        if (inp) inp.value = '';
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.target && e.target.id === 'aura-chat-input' && e.key === 'Enter') {
        var inp = document.getElementById('aura-chat-input');
        if (inp) {
          _sendMessage(inp.value);
          inp.value = '';
        }
      }
      // Escape closes chat
      if (e.key === 'Escape' && _open) closeChat();
    });
  }

  // ── Styles ────────────────────────────────────────────────────

  function _injectStyles() {
    var style = document.createElement('style');
    style.textContent = [
      /* FAB */
      '.aura-fab{position:fixed;bottom:1.5rem;right:1.5rem;z-index:1000;display:flex;align-items:center;gap:.5rem;padding:.75rem 1.25rem;background:var(--color-amber-400,#fbbf24);color:var(--color-plum-900,#1a0a2e);font-weight:700;font-size:.875rem;border-radius:9999px;box-shadow:0 4px 24px rgba(245,158,11,.4);transition:all .25s ease;border:none;cursor:pointer;}',
      '.aura-fab:hover{background:var(--color-amber-300,#fcd34d);transform:translateY(-2px);box-shadow:0 6px 28px rgba(245,158,11,.5);}',
      '.aura-fab__icon{font-size:1.1rem;}',
      '.aura-fab__label{white-space:nowrap;}',
      /* Widget container */
      '.aura-chat{position:fixed;bottom:5.5rem;right:1.5rem;z-index:999;width:380px;max-width:calc(100vw - 2rem);max-height:calc(100vh - 8rem);display:flex;flex-direction:column;background:var(--color-plum-800,#2d1548);border:1px solid rgba(154,89,196,.25);border-radius:1.25rem;box-shadow:0 12px 48px rgba(0,0,0,.55),0 0 32px rgba(245,158,11,.08);opacity:0;transform:translateY(16px) scale(.97);pointer-events:none;transition:opacity .25s ease,transform .25s ease;}',
      '.aura-chat--open{opacity:1;transform:translateY(0) scale(1);pointer-events:all;}',
      /* Header */
      '.aura-chat__header{display:flex;align-items:center;justify-content:space-between;padding:1rem 1.25rem;border-bottom:1px solid rgba(154,89,196,.2);flex-shrink:0;}',
      '.aura-chat__header-info{display:flex;align-items:center;gap:.75rem;}',
      '.aura-chat__avatar{width:38px;height:38px;background:linear-gradient(135deg,#5a2d82,#f59e0b);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1.1rem;flex-shrink:0;}',
      '.aura-chat__name{font-weight:700;font-size:.9rem;color:#ede0fa;}',
      '.aura-chat__status{font-size:.7rem;color:#9b59c4;display:flex;align-items:center;gap:.35rem;}',
      '.aura-chat__dot{width:6px;height:6px;background:#4ade80;border-radius:50%;display:inline-block;}',
      '.aura-chat__close{background:none;border:none;cursor:pointer;color:#8b7a9b;font-size:1rem;line-height:1;padding:.25rem;border-radius:.25rem;transition:color .15s;}',
      '.aura-chat__close:hover{color:#ede0fa;}',
      /* Messages */
      '.aura-chat__messages{flex:1;overflow-y:auto;padding:1rem;display:flex;flex-direction:column;gap:.75rem;scroll-behavior:smooth;}',
      '.aura-chat__messages::-webkit-scrollbar{width:4px;}',
      '.aura-chat__messages::-webkit-scrollbar-track{background:transparent;}',
      '.aura-chat__messages::-webkit-scrollbar-thumb{background:rgba(154,89,196,.3);border-radius:2px;}',
      /* Message rows — wrap so a booking card drops to its own line
         instead of squeezing beside the bubble and overflowing the
         widget (Sesión 8, defecto c: clinic card overflow). */
      '.aura-msg{display:flex;gap:.5rem;max-width:100%;align-items:flex-start;flex-wrap:wrap;min-width:0;}',
      '.aura-msg--aura{align-self:flex-start;}',
      '.aura-msg--user{flex-direction:row-reverse;align-self:flex-end;}',
      '.aura-msg__avatar{width:28px;height:28px;background:linear-gradient(135deg,#5a2d82,#f59e0b);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:.8rem;flex-shrink:0;margin-top:2px;}',
      '.aura-msg__bubble{max-width:280px;min-width:0;padding:.6rem .9rem;border-radius:1rem;font-size:.85rem;line-height:1.55;word-break:break-word;}',
      '.aura-msg--aura .aura-msg__bubble{background:var(--color-plum-700,#3f1f63);border:1px solid rgba(154,89,196,.2);color:#ede0fa;border-bottom-left-radius:.25rem;}',
      '.aura-msg--user .aura-msg__bubble{background:var(--color-amber-400,#fbbf24);color:#1a0a2e;font-weight:500;border-bottom-right-radius:.25rem;}',
      /* Typing indicator */
      '.aura-typing{display:flex;align-items:center;gap:.5rem;}',
      '.aura-typing__avatar{width:28px;height:28px;background:linear-gradient(135deg,#5a2d82,#f59e0b);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:.8rem;flex-shrink:0;}',
      '.aura-typing__dots{display:flex;align-items:center;gap:3px;padding:.6rem .9rem;background:var(--color-plum-700,#3f1f63);border:1px solid rgba(154,89,196,.2);border-radius:1rem;border-bottom-left-radius:.25rem;}',
      '.aura-typing__dot{width:6px;height:6px;background:#8b7a9b;border-radius:50%;animation:aura-bounce 1.2s infinite;}',
      '.aura-typing__dot:nth-child(2){animation-delay:.2s;}',
      '.aura-typing__dot:nth-child(3){animation-delay:.4s;}',
      '@keyframes aura-bounce{0%,60%,100%{opacity:.3;transform:translateY(0);}30%{opacity:1;transform:translateY(-4px);}}',
      /* Booking card — own flex line (flex:1 1 100% with wrap), aligned
         under the bubble (margin-left = avatar 28px + gap .5rem), never
         wider than the bubble (max-width 280px), shrinkable to fit
         narrow screens (min-width:0). */
      '.aura-booking-card{margin-top:.5rem;margin-left:36px;background:linear-gradient(135deg,rgba(90,45,130,.4),rgba(63,31,99,.6));border:1px solid rgba(245,158,11,.35);border-radius:.875rem;overflow:hidden;width:100%;max-width:280px;min-width:0;flex:1 1 100%;box-sizing:border-box;}',
      '.aura-card__header{display:flex;align-items:center;gap:.6rem;padding:.7rem .9rem;background:rgba(245,158,11,.12);border-bottom:1px solid rgba(245,158,11,.2);flex-wrap:wrap;}',
      '.aura-card__icon{font-size:1.3rem;}',
      '.aura-card__title{font-weight:700;font-size:.8rem;color:#fbbf24;}',
      '.aura-card__id{font-size:.7rem;color:#9b59c4;}',
      '.aura-card__badge{margin-left:auto;font-size:.7rem;background:rgba(74,222,128,.15);color:#4ade80;border:1px solid rgba(74,222,128,.3);padding:.15rem .5rem;border-radius:9999px;white-space:nowrap;}',
      '.aura-card__body{padding:.6rem .9rem;display:flex;flex-direction:column;gap:.3rem;}',
      '.aura-card__row{display:flex;justify-content:space-between;flex-wrap:wrap;gap:.2rem .75rem;font-size:.78rem;color:#d4a8f0;}',
      '.aura-card__row strong{color:#ede0fa;overflow-wrap:anywhere;min-width:0;text-align:right;}',
      /* Footer */
      '.aura-chat__footer{padding:.75rem 1rem;border-top:1px solid rgba(154,89,196,.2);flex-shrink:0;}',
      '.aura-chat__input-row{display:flex;gap:.5rem;}',
      '.aura-chat__input{flex:1;background:var(--color-plum-700,#3f1f63);border:1px solid rgba(154,89,196,.3);border-radius:.5rem;padding:.55rem .75rem;color:#ede0fa;font-size:.85rem;outline:none;transition:border-color .15s;}',
      '.aura-chat__input::placeholder{color:#8b7a9b;}',
      '.aura-chat__input:focus{border-color:rgba(245,158,11,.5);}',
      '.aura-chat__send{background:var(--color-amber-400,#fbbf24);color:#1a0a2e;border:none;border-radius:.5rem;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:.85rem;cursor:pointer;flex-shrink:0;transition:background .15s;}',
      '.aura-chat__send:hover{background:var(--color-amber-300,#fcd34d);}',
      '.aura-chat__hint{text-align:center;font-size:.65rem;color:#4a3d5c;margin-top:.4rem;}',
      /* Mobile */
      '@media(max-width:480px){.aura-chat{bottom:0;right:0;left:0;width:100%;max-width:100%;border-radius:1.25rem 1.25rem 0 0;}.aura-fab{bottom:1rem;right:1rem;}}',
    ].join('');
    document.head.appendChild(style);
  }

  // ── Expose globals ────────────────────────────────────────────

  window.openChat  = openChat;
  window.closeChat = closeChat;

  // Init when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
