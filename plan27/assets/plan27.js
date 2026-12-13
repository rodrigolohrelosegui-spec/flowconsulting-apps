/* Landing del Workshop 2027 (/plan27).
   Todo el registro pasa en esta misma página: datos, tres preguntas y grupo de
   WhatsApp. Solo se sale para abrir WhatsApp. Las preguntas y la regla que
   califica son las de /estrategiab/assets/questions.json; si cambian allá,
   se regenera el bloque de abajo.

   El registro va al flujo de n8n Gm2lsRRY5nOeQzcV (webhooks plan27 y
   plan27-parcial): base, GHL, correo, calendario y Lead a Meta por servidor. */
(function () {
  'use strict';

  var PRUEBA = window.PLAN27_PRUEBA === true;
  var N8N = 'https://n8n.jorgeortiz.co/webhook/plan27';
  // Solo se registra en el dominio real. En local y en los previews de Vercel
  // no sale nada, salvo con ?real=1, que sirve para probar de punta a punta.
  var ENVIA = !PRUEBA && (/(^|\.)flowconsulting\.co$/.test(location.hostname) ||
    new URLSearchParams(location.search).get('real') === '1');
  var CFG = {
    whatsapp: '525667750398',
    // Segundos antes de abrir WhatsApp solo.
    cuenta: 10
  };
  // Biblioteca de medios de GHL (workshop-2027/subir_videos.py). La vista
  // previa usa su propia carpeta.
  var VIDEOS = {
    ale: 'https://files.leadconnectorhq.com/file/6b1b19d35e55043f72aba98d/workshop-2027-ale.mp4',
    daniel: 'https://files.leadconnectorhq.com/file/6b1b19d41a4fa565f3a5feb8/workshop-2027-daniel.mp4',
    erick: 'https://files.leadconnectorhq.com/file/6b1b19d974465d048a7074c7/workshop-2027-erick.mp4',
    julio: 'https://files.leadconnectorhq.com/file/6b1b19dc1a4fa565f3a60036/workshop-2027-julio.mp4',
    marycarmen: 'https://files.leadconnectorhq.com/file/6b1b19de90c40f0b6bda761f/workshop-2027-marycarmen.mp4',
    maryell: 'https://files.leadconnectorhq.com/file/6b1b19df44a437330724e4e6/workshop-2027-maryell.mp4',
    monica: 'https://files.leadconnectorhq.com/file/6b1b19e190c40f0b6bda76d9/workshop-2027-monica.mp4',
    omar: 'https://files.leadconnectorhq.com/file/6b1b19e444a437330724e5a3/workshop-2027-omar.mp4',
    regina: 'https://files.leadconnectorhq.com/file/6b1b19e674465d048a70766e/workshop-2027-regina.mp4'
  };

  var Q = /*PREGUNTAS*/{"P1": {"campo": "tipo", "next": "P2", "options": [{"id": "a", "label": "Coaching, consultoría o infoproductos"}, {"id": "b", "label": "Servicios de Agencia"}, {"id": "c", "label": "Servicios Profesionales"}, {"id": "d", "label": "SaaS o Software"}, {"id": "e", "label": "Otro tipo de Negocio"}, {"id": "f", "label": "Aún no tengo un negocio", "gate": true, "next": "P1a"}]}, "P1a": {"campo": "emprender", "next": null, "options": [{"id": "si", "label": "Sí", "next": "P1b"}, {"id": "no", "label": "No", "gate": true}]}, "P1b": {"campo": "ingreso", "next": null, "options": [{"id": "a", "label": "Menos de $1,000 USD"}, {"id": "b", "label": "De $1mil a $2mil USD mensuales"}, {"id": "c", "label": "De $2mil a $5mil USD mensuales"}, {"id": "d", "label": "Más de $5mil USD mensuales"}]}, "P2": {"campo": "facturacion", "next": "P3", "options": [{"id": "a", "label": "Menos de $2,000 USD", "gate": true}, {"id": "b", "label": "De $2mil a $5mil USD mensuales", "gateSi": {"P1": ["b", "e"]}}, {"id": "c", "label": "De $5mil a $10mil USD mensuales", "gateSi": {"P1": ["b", "e"]}}, {"id": "d", "label": "De $10mil a $50mil USD mensuales"}, {"id": "e", "label": "De $50mil a $100mil USD mensuales"}, {"id": "f", "label": "Más de $100mil USD mensuales"}]}, "P3": {"campo": "cuello", "next": null, "options": [{"id": "a", "label": "Me siento bloqueado y sin claridad estratégica"}, {"id": "b", "label": "No sé cómo diferenciarme de mi competencia"}, {"id": "c", "label": "No tengo suficientes leads"}, {"id": "d", "label": "Tengo leads pero no son calificados"}, {"id": "e", "label": "Mi oferta / equipo de venta no venden tanto como podrían"}, {"id": "f", "label": "Estoy vendiendo mucho pero con baja rentabilidad"}, {"id": "g", "label": "No logro escalar sin que todo dependa de mí"}]}}/*FIN*/;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var S, reloj = 0;

  function nuevo() {
    return { paso: 'inicio', nombre: '', correo: '', resp: {}, pila: [], registrado: false, insiste: '' };
  }

  // Misma regla que /estrategia: una opción deja fuera por sí sola (`gate`) o
  // según el tipo de negocio que eligió antes (`gateSi`).
  function deja(o) {
    if (o.gate) return true;
    return Object.keys(o.gateSi || {}).some(function (id) {
      return S.resp[id] && o.gateSi[id].indexOf(S.resp[id].id) >= 0;
    });
  }
  function califica() {
    return !Object.keys(S.resp).some(function (id) { return deja(S.resp[id]); });
  }

  function mensaje() {
    return 'Hola, soy ' + S.nombre.trim() + ' y me registré con el correo ' + S.correo.trim() +
      '. Quiero unirme al grupo de WhatsApp para la clase del día miércoles.';
  }

  /* ───────────────────────────── Registro y medición ─────────────────────────────
     Nada de esto corre en la vista previa. Ningún fallo detiene a la persona:
     siempre llega a la página del grupo. */
  var VERSION = function () { return document.documentElement.dataset.version || 'a'; };
  var RE_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var META = { content_name: 'Workshop 2027', content_category: 'workshop-2027' };
  function lee(caja, k) { try { return window[caja].getItem('fc_p27_' + k) || ''; } catch (e) { return ''; } }
  function pon(caja, k, v) { try { if (v === null) window[caja].removeItem('fc_p27_' + k); else window[caja].setItem('fc_p27_' + k, v); } catch (e) {} }
  function cookie(n) { var m = document.cookie.match('(^|;)\\s*' + n + '\\s*=\\s*([^;]+)'); return m ? m.pop() : ''; }
  // Correos del equipo: se registran en n8n con etiqueta de prueba, pero no
  // ensucian a Meta ni a Analytics.
  function delEquipo() { return /^jaoj97\+|@flowconsulting\.co$/i.test(S.correo.trim()); }

  // Una sesión por pestaña, con el formato que espera registros_parciales.
  var SES = { id: lee('sessionStorage', 'sid'), t0: lee('sessionStorage', 't0') };
  if (!SES.id) {
    SES.id = 's-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    SES.t0 = new Date().toLocaleString('es-MX', { timeZone: 'America/Mexico_City', hour12: false });
    pon('sessionStorage', 'sid', SES.id); pon('sessionStorage', 't0', SES.t0);
  }
  var ABRIO = Date.now(), visto = 0, desde = document.visibilityState === 'visible' ? ABRIO : 0;
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') desde = Date.now();
    else if (desde) { visto += Date.now() - desde; desde = 0; }
  });

  function datosVisita() {
    var q = new URLSearchParams(location.search), utm = {}, atr = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { utm[k] = q.get(k) || ''; });
    try { atr = window.fcAtribucion ? window.fcAtribucion.paraEnvio() : {}; } catch (e) {}
    var fbclid = q.get('fbclid') || '', fbc = cookie('_fbc'), uid = '', zona = '';
    // Recién hecho el clic, la cookie todavía no existe.
    if (!fbc && fbclid) fbc = 'fb.1.' + ABRIO + '.' + fbclid;
    try { uid = (window.fcTraza && window.fcTraza.uid()) || localStorage.getItem('fc_uid') || ''; } catch (e) {}
    try { zona = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    return {
      url: location.href, referrer: document.referrer || '', utm: utm, fbclid: fbclid, fbp: cookie('_fbp'), fbc: fbc,
      dispositivo: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'movil' : 'escritorio', timezone: zona,
      connection: (navigator.connection && navigator.connection.effectiveType) || '',
      sessionId: SES.id, fcUid: uid, landingAt: SES.t0,
      primerOrigen: atr.primerOrigen || null, ultimoOrigen: atr.ultimoOrigen || null, ig: atr.ig || ''
    };
  }
  function respuestas() {
    var r = {};
    Object.keys(S.resp).forEach(function (id) { r[id] = { campo: Q[id].campo, id: S.resp[id].id, label: S.resp[id].label }; });
    return r;
  }
  function puertas() { return Object.keys(S.resp).filter(function (id) { return deja(S.resp[id]); }); }

  /* ── Registro parcial: lo que escribe y contesta, aunque no termine ──
     Pasos: 2 empezó a escribir · 3 envió nombre y correo · 4 a 6 preguntas ·
     11 registro completo · 12 abrió WhatsApp. */
  var PARC = { paso: 0, evento: '', hist: [], pendiente: false, ultimo: 0, reloj: 0 };
  function parcial(evento, valor, paso) {
    if (!ENVIA) return;
    PARC.paso = Math.max(PARC.paso, paso || 0); PARC.evento = evento; PARC.pendiente = true;
    PARC.hist.push({ t: Date.now(), ev: evento, v: String(valor || '').slice(0, 120) });
    clearTimeout(PARC.reloj);
    PARC.reloj = setTimeout(parcialYa, Math.max(0, 2500 - (Date.now() - PARC.ultimo)));
  }
  function parcialYa() {
    clearTimeout(PARC.reloj);
    if (!ENVIA || !PARC.pendiente) return;
    PARC.pendiente = false; PARC.ultimo = Date.now();
    var m = datosVisita(), hay = Object.keys(S.resp).length, correo = S.correo.trim();
    var blob = new Blob([JSON.stringify({
      session_id: SES.id, nombre_variante: VERSION(), landing: m.url, referrer: m.referrer, utm: m.utm, fbclid: m.fbclid,
      fbp: m.fbp, fbc: m.fbc, fc_uid: m.fcUid, dispositivo: m.dispositivo, zona_horaria: m.timezone, conexion: m.connection,
      respuestas: respuestas(), puertas: puertas(), calificado: hay ? califica() : null, cuello: S.resp.P3 ? S.resp.P3.label : '',
      nombre: S.nombre.trim(), email: correo, email_valido: correo ? RE_MAIL.test(correo) : null,
      paso: PARC.paso, evento: PARC.evento, visible_ms: visto + (desde ? Date.now() - desde : 0), abierta_ms: Date.now() - ABRIO,
      historial: PARC.hist, datos: { pagina: location.pathname, titulo: document.title }
    })], { type: 'text/plain;charset=UTF-8' });
    PARC.hist = [];
    try {
      // text/plain: sendBeacon no pide permiso previo y sale aunque se cierre la página.
      if (navigator.sendBeacon && navigator.sendBeacon(N8N + '-parcial', blob)) return;
      fetch(N8N + '-parcial', { method: 'POST', body: blob, keepalive: true, mode: 'no-cors' }).catch(function () {});
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') parcialYa(); });
  window.addEventListener('pagehide', parcialYa);

  /* ── Meta, Analytics y trazabilidad ── */
  var UNA = {};
  function mide(evento) {
    if (!ENVIA || delEquipo() || UNA[evento]) return;
    UNA[evento] = 1;
    try { if (window.fcPixelEvento) window.fcPixelEvento(evento, { content_name: META.content_name, nombre_variante: VERSION() }); } catch (e) {}
  }
  function analitica(nombre, datos) {
    if (!ENVIA || delEquipo()) return;
    datos.lm = 'workshop-2027'; datos.nombre_variante = VERSION();
    try { if (window.gtag) window.gtag('event', nombre, datos); } catch (e) {}
  }
  function paso(n, nombre) {
    if (UNA['paso' + n]) return;
    UNA['paso' + n] = 1;
    analitica('quiz_paso', { paso: n });
    try { if (ENVIA && window.fcTraza) window.fcTraza.evento('workshop_paso', { paso: n, nombre: nombre, version: VERSION() }); } catch (e) {}
  }
  function identifica() {
    if (!ENVIA || !RE_MAIL.test(S.correo.trim())) return;
    try {
      if (window.fcTraza && window.fcTraza.identificar) window.fcTraza.identificar(S.correo.trim().toLowerCase(), '', S.nombre.trim());
      else if (window.fcPixelIdentificar) window.fcPixelIdentificar(S.correo.trim().toLowerCase(), '');
    } catch (e) {}
    mide('ContactoEscrito');
  }
  // fbq directo: la copia por servidor la manda n8n con el mismo identificador,
  // con nombre y correo, y Meta cuenta una sola conversión.
  function alPixel(evento, propio, datos, id, intentos) {
    if (!ENVIA || delEquipo()) return;
    if (window.fbq) { window.fbq(propio ? 'trackCustom' : 'track', evento, datos, id ? { eventID: id } : undefined); return; }
    if ((intentos || 0) < 50) setTimeout(function () { alPixel(evento, propio, datos, id, (intentos || 0) + 1); }, 100);
  }

  /* ── Envío del registro ── */
  function manda(cuerpo, otra) {
    var corte = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (corte) corte.abort(); }, 12000);
    return fetch(N8N, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo, keepalive: true, signal: corte ? corte.signal : undefined })
      .then(function (r) {
        clearTimeout(t);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        pon('localStorage', 'pendiente', null);
      })
      .catch(function (e) {
        clearTimeout(t);
        // Si tardó de más pudo haber entrado: no se repite para no duplicarlo.
        if (e && e.name === 'AbortError') { pon('localStorage', 'pendiente', null); return; }
        if (otra) return new Promise(function (ok) { setTimeout(ok, 1200); }).then(function () { return manda(cuerpo, false); });
        // Queda guardado en el navegador y sale en la siguiente visita. Además
        // el registro parcial ya llevó los mismos datos.
      });
  }
  function registra() {
    if (!ENVIA) return Promise.resolve();
    var ok = califica(), m = datosVisita(), fac = S.resp.P2 ? S.resp.P2.label : '';
    m.eventId = 'plan27-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    var cuerpo = JSON.stringify({
      lm: 'workshop-2027', nombre_variante: VERSION(), calificado: ok, puertas: puertas(), respuestas: respuestas(),
      contacto: { nombre: S.nombre.trim(), email: S.correo.trim() }, meta: m
    });
    parcial('registro', '', 11); parcialYa();
    paso(11, 'registro');
    analitica('quiz_registro', { calificado: ok, facturacion: fac });
    if (ok) {
      alPixel('Lead', false, { content_name: META.content_name, content_category: META.content_category, nombre_variante: VERSION() }, m.eventId);
      // Nivel A: mismo criterio de /estrategia, factura USD 5 mil o más al mes.
      if (/^(De \$(5|10|50)mil|Más de)/.test(fac)) mide('CalificadoNivelA');
    }
    pon('localStorage', 'listo', S.correo.trim().toLowerCase());
    pon('sessionStorage', 'quien', JSON.stringify([S.nombre.trim(), S.correo.trim()]));
    pon('localStorage', 'pendiente', cuerpo);
    return manda(cuerpo, true);
  }
  // Un registro que no salió la vez pasada.
  if (ENVIA && lee('localStorage', 'pendiente')) manda(lee('localStorage', 'pendiente'), false);

  /* ── Correo mal escrito ── */
  var MAL = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmail.om': 'gmail.com', 'gmail.com.mx': 'gmail.com',
    'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hormail.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'iclud.com': 'icloud.com', 'icloud.con': 'icloud.com' };
  function corrige(correo) {
    var p = correo.split('@'), d = MAL[(p[1] || '').toLowerCase()];
    return d ? p[0] + '@' + d : '';
  }
  // La lista de correos temporales pesa: se pide al tocar el formulario.
  function cargaValidar() {
    if (PRUEBA || window.fcValidar || document.getElementById('fc-validar')) return;
    var s = document.createElement('script');
    s.id = 'fc-validar'; s.async = true; s.src = '/shared/fc-validar.js?v=1';
    document.head.appendChild(s);
  }
  function temporal(correo) { try { return window.fcValidar ? window.fcValidar.correo(correo) : null; } catch (e) { return null; } }

  /* Vista previa: le cuenta al artefacto lo que se guardaría. */
  function avisa(tipo) {
    if (!PRUEBA || window.parent === window) return;
    window.parent.postMessage({
      plan27: tipo, paso: S.paso,
      nombre: S.nombre.trim(), correo: S.correo.trim(),
      respuestas: Object.keys(S.resp).map(function (id) { return [Q[id].campo, S.resp[id].label]; }),
      registrado: S.registrado, califica: califica(), mensaje: mensaje()
    }, '*');
  }

  function pausa(menos) {
    $$('video').forEach(function (v) { if (v !== menos) v.pause(); });
  }

  // Deja el video como al principio: su portada y el botón de reproducir.
  function portada(v) {
    v.controls = false;
    $('[data-video]', v.parentNode).hidden = false;
    if (v.src) v.load();
  }

  // quieto: muestra el grupo sin la cuenta regresiva (cuando ya volvió de WhatsApp).
  function ir(p, quieto) {
    clearTimeout(reloj);
    $('.cuenta').classList.remove('corre');
    pausa();
    S.paso = p; S.llego = Date.now();
    $$('[data-paso]').forEach(function (e) { e.hidden = e.dataset.paso !== p; });
    $$('.elegida').forEach(function (e) { e.classList.remove('elegida'); });
    $$('[data-nombre]').forEach(function (e) { e.textContent = S.nombre.trim().split(/\s+/)[0]; });
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (p === 'espera') {
      S.registrado = true;
      // La pantalla se ve al menos 1.2 s y nunca espera a la red más de 6.
      var pronto = new Promise(function (ok) { setTimeout(ok, 1200); });
      var tope = new Promise(function (ok) { setTimeout(ok, 6000); });
      Promise.all([Promise.race([registra(), tope]), pronto]).then(function () { if (S.paso === 'espera') ir('grupo'); });
    }
    if (p === 'grupo') {
      $('.unirme').href = 'https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent(mensaje());
      $('.cuenta').hidden = !!quieto;
      if (!quieto) {
        void $('.cuenta').offsetWidth;
        $('.cuenta').classList.add('corre');
        reloj = setTimeout(abreWhatsApp, CFG.cuenta * 1000);
      }
    }
    avisa('datos');
  }

  function abreWhatsApp() {
    clearTimeout(reloj);
    $('.cuenta').classList.remove('corre');
    if (PRUEBA) { avisa('whatsapp'); return; }
    clicWhatsApp();
    window.location.href = $('.unirme').href;
  }
  function clicWhatsApp() {
    if (UNA.wa) return;
    UNA.wa = 1;
    paso(12, 'whatsapp');
    alPixel('Contact', false, { content_name: META.content_name, content_category: META.content_category, nombre_variante: VERSION() });
    alPixel('ClicWhatsApp', true, { funnel: 'workshop-2027', nombre_variante: VERSION() });
    parcial('whatsapp', '', 12); parcialYa();
  }

  var tecleo = 0;
  /* ── Datos: los dos formularios (arriba y al cierre) comparten lo escrito ── */
  document.addEventListener('input', function (e) {
    var c = e.target.name;
    if (!e.target.form || !(c === 'nombre' || c === 'correo')) return;
    S[c] = e.target.value;
    $$('input[name=' + c + ']').forEach(function (i) { if (i !== e.target) i.value = e.target.value; });
    $('.error', e.target.form).hidden = true;
    e.target.removeAttribute('aria-invalid');
    avisa('datos');
    clearTimeout(tecleo);
    tecleo = setTimeout(function () { parcial('escribe_' + c, S[c], 2); paso(2, 'empezó a escribir'); }, 1200);
  });
  document.addEventListener('focusin', function (e) { if (e.target.form) cargaValidar(); });
  document.addEventListener('change', function (e) { if (e.target.name === 'correo') identifica(); });

  document.addEventListener('submit', function (e) {
    e.preventDefault();
    // El autollenado de algunos navegadores no dispara `input`.
    S.nombre = e.target.nombre.value; S.correo = e.target.correo.value;
    var correo = S.correo.trim(), bien = corrige(correo), falso = RE_MAIL.test(correo) && temporal(correo);
    var mal = S.nombre.trim().length < 2 ? ['nombre', 'Escribe tu nombre y apellido']
      : !RE_MAIL.test(correo) ? ['correo', 'Revisa tu correo, ahí llega tu acceso']
      // Se sugiere una vez; si vuelve a enviar el mismo, se respeta. Va antes que
      // los temporales porque gmial.com y otros parecidos están en esa lista.
      : bien && S.insiste !== correo ? ['correo', '¿Es ' + bien + '? ', bien]
      : falso ? ['correo', falso.mensaje] : null;
    if (mal) {
      var er = $('.error', e.target);
      if (mal[2]) S.insiste = correo;
      er.textContent = mal[1]; er.hidden = false;
      if (mal[2]) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = 'Corregir'; b.dataset.corrige = mal[2];
        er.appendChild(b);
      }
      try { if (ENVIA && window.fcTraza) window.fcTraza.evento('validacion_rechazo', { campo: mal[0], motivo: mal[2] ? 'dominio' : falso ? falso.motivo : 'incompleto', lm: 'workshop-2027' }); } catch (x) {}
      e.target[mal[0]].setAttribute('aria-invalid', 'true');
      e.target[mal[0]].focus({ preventScroll: true });
      return;
    }
    if (document.activeElement) document.activeElement.blur();
    clearTimeout(tecleo);
    S.resp = {}; S.pila = [];
    identifica();
    // Ya estaba registrado con ese correo en este navegador: directo al grupo.
    if (ENVIA && lee('localStorage', 'listo') === S.correo.trim().toLowerCase()) { S.registrado = true; ir('grupo'); return; }
    parcial('datos', '', 3); parcialYa(); paso(3, 'envió nombre y correo');
    ir('P1');
  });

  /* ── Clics ── */
  document.addEventListener('click', function (e) {
    var op = e.target.closest('[data-op]'), pl = e.target.closest('[data-video]'), co = e.target.closest('[data-corrige]');
    if (co) {
      S.correo = co.dataset.corrige;
      $$('input[name=correo]').forEach(function (i) { i.value = S.correo; i.removeAttribute('aria-invalid'); });
      co.closest('.error').hidden = true;
      avisa('datos');
      return;
    }
    if (op) {
      var par = op.dataset.op.split(':'), id = par[0], q = Q[id];
      // Un doble toque en la pantalla anterior no contesta esta pregunta.
      if (S.paso !== id || op.classList.contains('elegida') || Date.now() - S.llego < 350) return;
      var o = q.options.filter(function (x) { return x.id === par[1]; })[0];
      op.classList.add('elegida');
      S.resp[id] = o;
      mide('CuestionarioIniciado');
      parcial('resp_' + id, o.label, 4 + S.pila.length); paso(4 + S.pila.length, 'pregunta ' + (S.pila.length + 1));
      setTimeout(function () {
        if (S.paso !== id) return;
        var sig = Object.prototype.hasOwnProperty.call(o, 'next') ? o.next : q.next;
        if (sig) { S.pila.push(id); ir(sig); } else ir('espera');
      }, 160);
    } else if (e.target.closest('.atras')) {
      delete S.resp[S.paso];
      var p = S.pila.pop();
      delete S.resp[p];
      ir(p);
    } else if (pl) {
      var v = $('video', pl.parentNode);
      // El video no baja nada hasta este clic.
      if (!v.src) v.src = window.PLAN27_VIDEOS ? window.PLAN27_VIDEOS + pl.dataset.video + '.mp4' : VIDEOS[pl.dataset.video];
      pausa(v);
      v.controls = true; pl.hidden = true;
      v.onended = function () { portada(v); };
      v.play().catch(function () { portada(v); });
    } else if (e.target.closest('.unirme') && PRUEBA) {
      e.preventDefault(); abreWhatsApp();
    } else if (e.target.closest('.unirme')) {
      clearTimeout(reloj); $('.cuenta').classList.remove('corre');
      clicWhatsApp();
    }
  });

  // Las portadas se piden al acercarse: `poster` no tiene carga diferida.
  (function () {
    var vs = $$('video[data-poster]');
    function ponla(v) { v.poster = v.dataset.poster; }
    if (!window.IntersectionObserver) { vs.forEach(ponla); return; }
    var ob = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { ponla(e.target); ob.unobserve(e.target); } });
    }, { rootMargin: '900px 0px' });
    vs.forEach(function (v) { ob.observe(v); });
  })();

  // El aviso queda al pie: al abrirlo, la página sube para que se lea.
  $('.aviso details').addEventListener('toggle', function () {
    if (this.open) window.scrollBy({ top: window.innerHeight * 0.6, behavior: 'smooth' });
  });

  /* ── Vista previa: el artefacto cambia de versión o reinicia ── */
  if (PRUEBA) {
    window.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.version) document.documentElement.dataset.version = d.version;
      if (d.reinicia) { S = nuevo(); $$('input').forEach(function (i) { i.value = ''; }); $$('video').forEach(portada); ir('inicio'); }
    });
  }

  S = nuevo();
  // Volvió de WhatsApp con «atrás» y el navegador recargó la página: ve el
  // botón del grupo, sin otra cuenta regresiva que lo saque de nuevo.
  var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
  var quien = lee('sessionStorage', 'quien');
  if (ENVIA && nav.type === 'back_forward' && quien) {
    try { quien = JSON.parse(quien); S.nombre = quien[0]; S.correo = quien[1]; S.registrado = true; ir('grupo', true); } catch (e) {}
  }
  avisa('datos');
})();
