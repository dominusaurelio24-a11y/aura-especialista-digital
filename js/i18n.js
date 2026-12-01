/**
 * i18n.js — Aura bilingual interface (EN / ES)
 *
 * Usage:
 *   setLang('en') | setLang('es')   — switches all [data-i18n] elements
 *   t(key)                           — returns the string in the current lang
 *   getCurrentLang()                 — returns 'en' | 'es'
 *
 * Loaded before chat.js and dashboard script. No dependencies.
 * No ES module syntax (GitHub Pages / plain-script compatibility).
 */

(function (root) {
  'use strict';

  // ── Translation table ────────────────────────────────────────────────────

  var TRANSLATIONS = {
    en: {
      // ── Nav ──────────────────────────────────────────────────
      'nav.services':         'Services',
      'nav.hours':            'Hours',
      'nav.contact':          'Contact',
      'nav.bookNow':          'Book Now',
      'nav.dashboard':        'Operator Dashboard',
      'nav.backPublic':       '← Public site',

      // ── Hero ─────────────────────────────────────────────────
      'hero.badge':           "Miami's Beauty Destination",
      'hero.title':           "Where Beauty<br><em>Meets Elegance</em>",
      'hero.subtitle':        "Premium hair, nail and skin care services in the heart of Miami. Book your appointment in seconds — Aura, our AI receptionist, is here 24/7.",
      'hero.ctaBook':         'Book an Appointment',
      'hero.ctaServices':     'See Services',
      'hero.infoHours':       'Tue–Sat · 9:00 AM – 7:00 PM',
      'hero.aiReceptionist':  'AI Receptionist',
      'hero.online':          'Online',
      'hero.chatGreeting':    "Hi! I'm Aura 👋 I can help you book a service, check availability or answer any questions about the salon.",
      'hero.chatClient':      "I'd like to book a haircut for Saturday",

      // ── Services section ─────────────────────────────────────
      'services.eyebrow':     'Our Services',
      'services.title':       'Everything You Need,<br><em>Under One Roof</em>',
      'services.subtitle':    'Six premium services, expert staff, and flexible scheduling. Book any service directly from chat.',
      'services.from':        'from',
      'services.bookBtn':     'Book Haircut',
      'services.bookColorBtn':'Book Color',
      'services.bookManicureBtn': 'Book Manicure',
      'services.bookPedicureBtn': 'Book Pedicure',
      'services.bookFacialBtn':   'Book Facial',
      'services.bookBlowoutBtn':  'Book Blowout',

      // ── Service cards ────────────────────────────────────────
      'service.haircut.name':   'Haircut',
      'service.haircut.desc':   'Precision cut tailored to your face shape and style. Includes wash and blow-dry.',
      'service.haircut.duration': '60 min',
      'service.color.name':     'Color & Highlights',
      'service.color.desc':     'Full color, balayage or highlights using ammonia-free professional products.',
      'service.color.duration': '120 min',
      'service.manicure.name':  'Manicure',
      'service.manicure.desc':  'Classic or gel manicure with cuticle care, shaping and your choice of polish.',
      'service.manicure.duration': '45 min',
      'service.pedicure.name':  'Pedicure',
      'service.pedicure.desc':  'Relaxing foot soak, exfoliation, massage and polish. Pure self-care.',
      'service.pedicure.duration': '60 min',
      'service.facial.name':    'Facial',
      'service.facial.desc':    'Deep cleansing facial with steam, extraction and hydrating mask. Glowing results.',
      'service.facial.duration': '75 min',
      'service.blowout.name':   'Blowout & Style',
      'service.blowout.desc':   'Wash, blow-dry and style for any occasion — straight, wavy or curly.',
      'service.blowout.duration': '45 min',

      // ── Hours section ────────────────────────────────────────
      'hours.title':     'Hours',
      'hours.sunday':    'Sunday',
      'hours.monday':    'Monday',
      'hours.tuesday':   'Tuesday',
      'hours.wednesday': 'Wednesday',
      'hours.thursday':  'Thursday',
      'hours.friday':    'Friday',
      'hours.saturday':  'Saturday',
      'hours.closed':    'Closed',

      // ── Contact section ──────────────────────────────────────
      'contact.title':     'Find Us',
      'contact.addressLabel': 'Address',
      'contact.phoneLabel':   'Phone',
      'contact.chatLabel':    'Chat with Aura',
      'contact.chatDesc':     'Available 24/7 — ask anything or book your appointment right here.',
      'contact.chatBtn':      'Chat with Aura',

      // ── Footer ───────────────────────────────────────────────
      'footer.copy':      '© 2026 Salón Aura · Fictional business for demo purposes',
      'footer.dashboard': 'Operator Dashboard',
      'footer.privacy':   'Privacy',

      // ── Chat widget ──────────────────────────────────────────
      'chat.status':      'AI Receptionist · Online',
      'chat.placeholder': 'Type a message…',
      'chat.hint':        'Powered by Aura · Salón Aura 2026',
      'chat.ariaLabel':   'Chat with Aura',
      'chat.closeLabel':  'Close chat',
      'chat.sendLabel':   'Send message',
      'chat.fabLabel':    'Chat with Aura',

      // ── Dashboard nav ────────────────────────────────────────
      'dash.brand':          'Salón Aura — Operator Dashboard',
      'dash.backPublic':     '← Public site',

      // ── Dashboard stats ──────────────────────────────────────
      'dash.stat.today':       "Today's Bookings",
      'dash.stat.todaySub':    'Confirmed',
      'dash.stat.tomorrow':    'Tomorrow',
      'dash.stat.tomorrowSub': 'Upcoming',
      'dash.stat.human':       'Needs Human',
      'dash.stat.humanSub':    'Awaiting reply',
      'dash.stat.channels':    'Active Channels',
      'dash.stat.channelsSub': 'Web · WhatsApp (demo)',

      // ── Dashboard inbox ──────────────────────────────────────
      'dash.inbox.needsHuman':  '🔴 Needs Human',
      'dash.inbox.whatsapp':    '💬 WhatsApp · Demo mode',
      'dash.inbox.webChat':     '🌐 Web Chat',

      // ── Dashboard tabs ───────────────────────────────────────
      'dash.tab.bookings':      "Today's Bookings",
      'dash.tab.reminders':     "Tomorrow's Reminders",

      // ── Dashboard panel ──────────────────────────────────────
      'dash.panel.empty':       'Select a conversation from the inbox to view full history and reply.',
      'dash.panel.replyLabel':  '📝 Human reply',
      'dash.panel.replyPlaceholder': 'Type your reply… (Enter to send)',
      'dash.panel.send':        'Send',

      // ── Booking card ─────────────────────────────────────────
      'card.confirmed':  'Booking Confirmed',

      // ── WhatsApp demo banner ─────────────────────────────────
      'wa.banner': '📱 WhatsApp demo — simulated channel, no live WhatsApp API',
    },

    es: {
      // ── Nav ──────────────────────────────────────────────────
      'nav.services':         'Servicios',
      'nav.hours':            'Horario',
      'nav.contact':          'Contacto',
      'nav.bookNow':          'Reservar',
      'nav.dashboard':        'Panel de Operadora',
      'nav.backPublic':       '← Sitio público',

      // ── Hero ─────────────────────────────────────────────────
      'hero.badge':           'El Destino de Belleza en Miami',
      'hero.title':           'Donde la Belleza<br><em>Encuentra Elegancia</em>',
      'hero.subtitle':        'Servicios premium de cabello, uñas y piel en el corazón de Miami. Reserva tu cita en segundos — Aura, nuestra recepcionista IA, está disponible 24/7.',
      'hero.ctaBook':         'Reservar Cita',
      'hero.ctaServices':     'Ver Servicios',
      'hero.infoHours':       'Mar–Sáb · 9:00 AM – 7:00 PM',
      'hero.aiReceptionist':  'Recepcionista IA',
      'hero.online':          'En línea',
      'hero.chatGreeting':    '¡Hola! Soy Aura 👋 Puedo ayudarte a reservar un servicio, verificar disponibilidad o responder cualquier pregunta sobre el salón.',
      'hero.chatClient':      'Quisiera reservar un corte para el sábado',

      // ── Services section ─────────────────────────────────────
      'services.eyebrow':     'Nuestros Servicios',
      'services.title':       'Todo lo que Necesitas,<br><em>en un Solo Lugar</em>',
      'services.subtitle':    'Seis servicios premium, personal experto y horarios flexibles. Reserva cualquier servicio directamente desde el chat.',
      'services.from':        'desde',
      'services.bookBtn':     'Reservar Corte',
      'services.bookColorBtn':'Reservar Color',
      'services.bookManicureBtn': 'Reservar Manicura',
      'services.bookPedicureBtn': 'Reservar Pedicura',
      'services.bookFacialBtn':   'Reservar Facial',
      'services.bookBlowoutBtn':  'Reservar Peinado',

      // ── Service cards ────────────────────────────────────────
      'service.haircut.name':   'Corte de Cabello',
      'service.haircut.desc':   'Corte de precisión adaptado a la forma de tu rostro y tu estilo. Incluye lavado y secado.',
      'service.haircut.duration': '60 min',
      'service.color.name':     'Color y Mechas',
      'service.color.desc':     'Color completo, balayage o mechas con productos profesionales sin amoníaco.',
      'service.color.duration': '120 min',
      'service.manicure.name':  'Manicura',
      'service.manicure.desc':  'Manicura clásica o de gel con cuidado de cutículas, lima y esmalte a tu elección.',
      'service.manicure.duration': '45 min',
      'service.pedicure.name':  'Pedicura',
      'service.pedicure.desc':  'Baño relajante de pies, exfoliación, masaje y esmalte. Puro autocuidado.',
      'service.pedicure.duration': '60 min',
      'service.facial.name':    'Facial',
      'service.facial.desc':    'Limpieza facial profunda con vapor, extracción y mascarilla hidratante. Resultado luminoso.',
      'service.facial.duration': '75 min',
      'service.blowout.name':   'Peinado',
      'service.blowout.desc':   'Lavado, secado y peinado para cualquier ocasión — liso, ondulado o rizado.',
      'service.blowout.duration': '45 min',

      // ── Hours section ────────────────────────────────────────
      'hours.title':     'Horario',
      'hours.sunday':    'Domingo',
      'hours.monday':    'Lunes',
      'hours.tuesday':   'Martes',
      'hours.wednesday': 'Miércoles',
      'hours.thursday':  'Jueves',
      'hours.friday':    'Viernes',
      'hours.saturday':  'Sábado',
      'hours.closed':    'Cerrado',

      // ── Contact section ──────────────────────────────────────
      'contact.title':     'Visítanos',
      'contact.addressLabel': 'Dirección',
      'contact.phoneLabel':   'Teléfono',
      'contact.chatLabel':    'Chatea con Aura',
      'contact.chatDesc':     'Disponible 24/7 — pregunta lo que quieras o reserva tu cita aquí mismo.',
      'contact.chatBtn':      'Chatear con Aura',

      // ── Footer ───────────────────────────────────────────────
      'footer.copy':      '© 2026 Salón Aura · Negocio ficticio para propósitos de demo',
      'footer.dashboard': 'Panel de Operadora',
      'footer.privacy':   'Privacidad',

      // ── Chat widget ──────────────────────────────────────────
      'chat.status':      'Recepcionista IA · En línea',
      'chat.placeholder': 'Escribe un mensaje…',
      'chat.hint':        'Impulsado por Aura · Salón Aura 2026',
      'chat.ariaLabel':   'Chatear con Aura',
      'chat.closeLabel':  'Cerrar chat',
      'chat.sendLabel':   'Enviar mensaje',
      'chat.fabLabel':    'Chatear con Aura',

      // ── Dashboard nav ────────────────────────────────────────
      'dash.brand':          'Salón Aura — Panel de Operadora',
      'dash.backPublic':     '← Sitio público',

      // ── Dashboard stats ──────────────────────────────────────
      'dash.stat.today':       'Citas de Hoy',
      'dash.stat.todaySub':    'Confirmadas',
      'dash.stat.tomorrow':    'Mañana',
      'dash.stat.tomorrowSub': 'Próximas',
      'dash.stat.human':       'Necesita Humano',
      'dash.stat.humanSub':    'Esperando respuesta',
      'dash.stat.channels':    'Canales Activos',
      'dash.stat.channelsSub': 'Web · WhatsApp (demo)',

      // ── Dashboard inbox ──────────────────────────────────────
      'dash.inbox.needsHuman':  '🔴 Necesita Humano',
      'dash.inbox.whatsapp':    '💬 WhatsApp · Modo demo',
      'dash.inbox.webChat':     '🌐 Chat Web',

      // ── Dashboard tabs ───────────────────────────────────────
      'dash.tab.bookings':      'Citas de Hoy',
      'dash.tab.reminders':     'Recordatorios de Mañana',

      // ── Dashboard panel ──────────────────────────────────────
      'dash.panel.empty':       'Selecciona una conversación del inbox para ver el historial completo y responder.',
      'dash.panel.replyLabel':  '📝 Respuesta humana',
      'dash.panel.replyPlaceholder': 'Escribe tu respuesta… (Enter para enviar)',
      'dash.panel.send':        'Enviar',

      // ── Booking card ─────────────────────────────────────────
      'card.confirmed':  'Cita Confirmada',

      // ── WhatsApp demo banner ─────────────────────────────────
      'wa.banner': '📱 WhatsApp demo — canal simulado, sin API de WhatsApp real',
    },
  };

  // ── State ────────────────────────────────────────────────────────────────

  var _lang = 'en';

  // ── Core helpers ─────────────────────────────────────────────────────────

  /**
   * Return a translation string.
   * Falls back to the key itself if not found.
   */
  function t(key) {
    var table = TRANSLATIONS[_lang] || TRANSLATIONS['en'];
    return (table && table[key] !== undefined) ? table[key] : key;
  }

  function getCurrentLang() {
    return _lang;
  }

  // ── DOM updater ──────────────────────────────────────────────────────────

  /**
   * Apply the given language to all [data-i18n] elements in the document,
   * update lang-toggle button states, and set document.documentElement.lang.
   *
   * @param {string} lang — 'en' | 'es'
   * @param {Document} [doc] — defaults to window.document
   */
  function setLang(lang, doc) {
    if (lang !== 'en' && lang !== 'es') return;
    _lang = lang;
    var d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;

    // Plain text nodes
    d.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var str = t(key);
      if (str !== key) el.textContent = str;
    });

    // HTML nodes (hero title, services title — contain <br> and <em>)
    d.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      var table = TRANSLATIONS[lang] || TRANSLATIONS['en'];
      var str = (table && table[key] !== undefined) ? table[key] : null;
      if (str) el.innerHTML = str;
    });

    // Placeholder attributes
    d.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      var str = t(key);
      if (str !== key) el.placeholder = str;
    });

    // aria-label attributes
    d.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-aria');
      var str = t(key);
      if (str !== key) el.setAttribute('aria-label', str);
    });

    // Toggle active state on lang buttons
    d.querySelectorAll('.lang-toggle__btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });

    // Update <html lang>
    d.documentElement.lang = lang;

    // Persist selection
    try { localStorage.setItem('aura_lang', lang); } catch (e) {}

    // Notify other scripts that care about the language change
    if (typeof window !== 'undefined') {
      var evt = new CustomEvent('aura:langchange', { detail: { lang: lang } });
      window.dispatchEvent(evt);
    }
  }

  // ── Auto-restore from localStorage ──────────────────────────────────────

  function init() {
    var saved = null;
    try { saved = localStorage.getItem('aura_lang'); } catch (e) {}
    if (saved === 'en' || saved === 'es') {
      setLang(saved);
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  // ── Export ───────────────────────────────────────────────────────────────

  // Browser global
  root.AuraI18n = { t: t, setLang: setLang, getCurrentLang: getCurrentLang, TRANSLATIONS: TRANSLATIONS };

  // Also export setLang directly on window for onclick="setLang('es')" usage
  if (typeof window !== 'undefined') {
    window.setLang = setLang;
    window.AuraI18n = root.AuraI18n;
  }

  // Node / test environments
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.AuraI18n;
  }

}(typeof self !== 'undefined' ? self : this));
