/* Tienda online · amiPOS Global — prototipo etapa 1 (Activación).
   Front-only: datos de ejemplo en memoria. Los escenarios se cambian con el botón "Escenarios"
   o por URL (?role=admin&progress=listo&coverage=radio&despacho=amipass&canales=revision&location=sin&catalog=vacio&clock=13&view=inicio). */

(() => {
  'use strict';

  // ───────── Datos de ejemplo ─────────
  const STORE = {
    name: 'Sanguchería El Roble',
    address: 'Av. Irarrázaval 2945, Ñuñoa, Región Metropolitana',
    comuna: 'Ñuñoa',
    phone: '+56 2 2274 5810',
  };
  const PEOPLE = { owner: 'Lucía', admin: 'Martín' };
  const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const DAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const STORE_HOURS = [
    { open: true, from: '11:00', to: '22:00' }, { open: true, from: '11:00', to: '22:00' },
    { open: true, from: '11:00', to: '22:00' }, { open: true, from: '11:00', to: '22:00' },
    { open: true, from: '11:00', to: '23:00' }, { open: true, from: '12:00', to: '23:00' },
    { open: false, from: '12:00', to: '18:00' },
  ];
  const PRESETS = {
    lunch: { label: 'Solo almuerzo (12:00 a 16:00)', days: DAYS.map((_, i) => ({ open: i < 6, from: '12:00', to: '16:00' })) },
    all: { label: 'Todos los días (11:00 a 23:00)', days: DAYS.map(() => ({ open: true, from: '11:00', to: '23:00' })) },
  };
  const CATALOG = [
    { cat: 'Sándwiches', items: [['Churrasco italiano', 6990], ['Barros Luco', 7490], ['Chacarero', 7290], ['Lomito palta', 7590], ['Ave mayo', 5990]] },
    { cat: 'Completos', items: [['Completo italiano', 2990], ['Completo dinámico', 3290], ['As italiano', 4490]] },
    { cat: 'Acompañamientos', items: [['Papas fritas medianas', 2990], ['Papas fritas grandes', 3990], ['Empanada de queso', 1990]] },
    { cat: 'Bebidas', items: [['Bebida lata 350 ml', 1490], ['Agua mineral 500 ml', 1290], ['Jugo natural 500 ml', 2490], ['Café americano', 1890]] },
    { cat: 'Postres', items: [['Kuchen de manzana', 2590], ['Leche asada', 2290]] },
  ];
  const PRODUCTS = CATALOG.flatMap((c, ci) => c.items.map(([name, price], ii) => ({ id: `p${ci}${ii}`, name, price, cat: c.cat })));
  const COMUNAS_RM = ['Ñuñoa', 'Providencia', 'La Reina', 'Macul', 'Peñalolén', 'Santiago', 'Las Condes', 'San Joaquín', 'La Florida'];
  const SECTIONS = [
    { id: 'datos', title: 'Datos del local', icon: 'store' },
    { id: 'horario', title: 'Horario de pedidos', icon: 'clock' },
    { id: 'entrega', title: 'Entrega', icon: 'package' },
    { id: 'contacto', title: 'Contacto para pedidos', icon: 'phone' },
    { id: 'productos', title: 'Productos online', icon: 'shopping-basket' },
    { id: 'canales', title: 'Más canales de venta', icon: 'layers', optional: true },
    { id: 'terminos', title: 'Términos y condiciones', icon: 'file-text' },
  ];
  const CORE = SECTIONS.filter(s => s.id !== 'terminos' && !s.optional);
  // Otros canales de venta (marketplaces). Estado por canal: 'off' | 'review' | 'on'
  const MARKETS = ['uber', 'rappi', 'pedidosya'];
  const MK = { uber: 'Uber Eats', rappi: 'Rappi', pedidosya: 'PedidosYa' };
  const MK_SHORT = { uber: 'U', rappi: 'R', pedidosya: 'P' };
  const PREP_OPTIONS = [15, 30, 45, 60, 75, 90];
  const TIMES = Array.from({ length: 49 }, (_, k) => `${String(Math.floor(k / 2)).padStart(2, '0')}:${k % 2 ? '30' : '00'}`);

  // ───────── Estado ─────────
  const S = {
    view: 'tienda',            // 'inicio' | 'tienda'
    role: 'owner',             // 'owner' | 'admin'
    progress: 'nuevo',         // 'nuevo' | 'medias' | 'listo' | 'publicada' | 'migrada'
    coverage: 'comunas',       // 'comunas' | 'radio'
    despacho: 'propio',        // 'propio' | 'amipass': despacho que trae el escenario cuando la tienda ya está configurada
    canales: 'ninguno',        // 'ninguno' | 'revision' | 'activos': otros canales de venta del escenario
    ch: { uber: 'off', rappi: 'off', pedidosya: 'off' },
    mk: null,                  // flujo de conexión abierto: { ch, step, account }
    catalog: 'con',            // 'con' | 'vacio'
    location: 'con',           // 'con' | 'sin'
    clock: 'real',             // 'real' | '10' | '13'
    plan: 'PRO',               // 'PRO' | 'STANDAR' | 'BASIC' (en Básico la tienda online no aparece, como en producción)
    inviteLater: (() => { try { return localStorage.getItem('amipos-proto-invite-later') === '1'; } catch (e) { return false; } })(),
    published: false,
    migrated: false,
    justPublished: false,
    introDismissed: false,
    open: 'datos',
    mobileSection: false,
    reviewEdit: false,         // la dueña salió del resumen para cambiar una sección
    editing: null,             // modo gestión: sección en edición
    confirmed: {},             // id -> { by, at }
    data: null,
    draft: null,
    prodQuery: '',
    prodCat: 'todas',
    devOpen: false,
    lastFocus: null,
  };

  function freshData() {
    return {
      sameHours: true, always: false, hours: STORE_HOURS.map(d => ({ ...d })),
      pickup: true, delivery: false, amipassDelivery: false, prep: 30, minOrder: '',
      zones: [], bands: [],
      phone: '+56 9 7654 3210', email: 'contacto@elroble.cl',
      products: new Set(PRODUCTS.map(p => p.id)),   // propuesta: todo el catálogo, el comercio quita lo que no vende online
    };
  }

  function applyScenario() {
    S.data = freshData();
    S.confirmed = {};
    S.published = S.migrated = S.justPublished = S.reviewEdit = false;
    S.editing = S.draft = null;
    S.mobileSection = false;
    S.ch = { uber: 'off', rappi: 'off', pedidosya: 'off' };
    if (S.canales === 'revision') S.ch.uber = 'review';
    if (S.canales === 'activos') { S.ch.uber = 'on'; S.ch.rappi = 'review'; }
    const d = S.data;
    const by = (name, at) => ({ by: name, at });
    const somePicked = () => ['p00', 'p01', 'p02', 'p10', 'p11', 'p20', 'p30', 'p32'].forEach(id => d.products.add(id));
    if (S.progress === 'medias') {
      S.confirmed = { datos: by('Martín', 'hoy 15:12'), horario: by('Martín', 'hoy 15:20') };
      somePicked();
      S.open = 'entrega';
    } else if (['listo', 'publicada', 'migrada'].includes(S.progress)) {
      somePicked();
      if (S.despacho === 'amipass') d.amipassDelivery = true; else d.delivery = true;
      d.minOrder = '5000';
      d.zones = [{ comuna: 'Ñuñoa', cost: '1500' }, { comuna: 'Providencia', cost: '2000' }];
      d.bands = [{ km: '3', cost: '1500' }, { km: '5', cost: '2500' }];
      ['datos', 'horario', 'entrega', 'contacto', 'productos'].forEach((id, i) => { S.confirmed[id] = by('Martín', `hoy 15:${12 + i * 7}`); });
      S.open = null;
      if (S.progress === 'publicada') S.published = true;
      if (S.progress === 'migrada') { S.published = true; S.migrated = true; }
    } else {
      S.open = 'datos';
    }
    if (S.catalog === 'vacio') d.products.clear();
  }

  // ───────── Utilidades ─────────
  const $ = sel => document.querySelector(sel);
  const money = v => '$' + Number(v || 0).toLocaleString('es-CL');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMobile = () => window.matchMedia('(max-width: 767px)').matches;
  const hasRail = () => window.matchMedia('(min-width: 1024px)').matches;
  const hasFixedSidebar = () => window.matchMedia('(min-width: 1367px)').matches;
  const D = () => ((S.editing || S.reviewEdit) && S.draft) ? S.draft : S.data;
  const me = () => PEOPLE[S.role];
  const stamp = () => { const n = new Date(); return `hoy ${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; };
  const timeOptions = v => TIMES.map(t => `<option ${t === v ? 'selected' : ''}>${t}</option>`).join('');
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

  function nowMinutes() {
    if (S.clock === '10') return { day: 1, min: 10 * 60 };
    if (S.clock === '13') return { day: 1, min: 13 * 60 };
    const n = new Date();
    return { day: (n.getDay() + 6) % 7, min: n.getHours() * 60 + n.getMinutes() };
  }
  function effectiveHours(d = S.data) {
    if (d.always) return DAYS.map(() => ({ open: true, from: '00:00', to: '24:00' }));
    return d.sameHours ? STORE_HOURS : d.hours;
  }
  function storeStatus() {
    const pause = window.Shell && window.Shell.pauseInfo();
    if (pause) return { open: false, paused: true, text: pause.auto ? 'Pausa automática' : 'Pausada', sub: `No recibe pedidos ${pause.text}` };
    return scheduleStatus();
  }
  function scheduleStatus() {
    if (S.data.always) return { open: true, text: 'Abierta', sub: 'Recibe pedidos las 24 horas' };
    const hours = effectiveHours();
    const { day, min } = nowMinutes();
    const h = hours[day];
    if (h.open && min >= toMin(h.from) && min < toMin(h.to)) return { open: true, text: 'Abierta', sub: `Recibe pedidos hasta las ${h.to}` };
    if (h.open && min < toMin(h.from)) return { open: false, text: 'Cerrada', sub: `Abre hoy a las ${h.from}` };
    for (let i = 1; i <= 7; i++) {
      const j = (day + i) % 7;
      if (hours[j].open) return { open: false, text: 'Cerrada', sub: `Abre ${i === 1 ? 'mañana' : 'el ' + DAYS[j].toLowerCase()} a las ${hours[j].from}` };
    }
    return { open: false, text: 'Cerrada', sub: 'Sin horario de pedidos' };
  }
  const statusBadge = (st, prefix = '') => `<span class="badge ${st.open ? 'badge-live' : 'badge-pub-closed'}"><span class="dot"></span>${prefix}${st.text}</span>`;

  function hoursSummary(d) {
    if (d.always) return 'Todos los días, las 24 horas';
    const hs = d.sameHours ? STORE_HOURS : d.hours;
    const open = hs.filter(h => h.open);
    if (!open.length) return 'Sin días abiertos';
    return `${d.sameHours ? 'Igual al local · ' : ''}${open.length} días a la semana · ${open[0].from} a ${open[open.length - 1].to}`;
  }

  // ───────── Validación y estado de cada sección ─────────
  const PHONE_RE = /^\+?56\s?9\s?\d{4}\s?\d{4}$/;
  const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function check(id, d = S.data) {
    switch (id) {
      case 'horario': {
        if (d.always) return null;
        const hs = d.sameHours ? STORE_HOURS : d.hours;
        if (!hs.some(h => h.open)) return 'Agrega al menos un día';
        if (hs.some(h => h.open && toMin(h.from) >= toMin(h.to))) return 'Revisa las horas: el cierre va después de la apertura';
        return null;
      }
      case 'entrega':
        if (!d.pickup && !d.delivery && !d.amipassDelivery) return 'Elige retiro, despacho o ambos';
        if (d.amipassDelivery && S.location === 'sin') return 'Marca la ubicación del local para que el repartidor lo encuentre';
        if (d.delivery && S.coverage === 'comunas') {
          if (!d.zones.length) return 'Agrega al menos una comuna';
          if (d.zones.some(z => z.cost === '')) return 'Falta el costo de envío de una comuna';
        }
        if (d.delivery && S.coverage === 'radio') {
          if (S.location === 'sin') return 'Marca la ubicación del local para medir la distancia';
          if (!d.bands.length) return 'Agrega al menos un tramo';
          if (d.bands.some(b => b.cost === '' || b.km === '')) return 'Completa la distancia y el costo de cada tramo';
        }
        return null;
      case 'contacto':
        if (!PHONE_RE.test(d.phone.trim())) return 'El teléfono debe ser un celular chileno (+56 9 …)';
        if (!MAIL_RE.test(d.email.trim())) return 'Revisa el email';
        return null;
      case 'productos':
        if (S.catalog === 'vacio') return 'Tu catálogo no tiene productos';
        if (!d.products.size) return 'Marca al menos un producto';
        return null;
      default: return null;
    }
  }

  function status(id) {
    if (id === 'canales') { const n = MARKETS.filter(k => S.ch[k] === 'on').length; return { k: 'optional', label: S.published ? (n ? `${n} ${n === 1 ? 'app conectada' : 'apps conectadas'}` : 'Sin otras apps') : 'Opcional', note: summary('canales') }; }
    if (id === 'terminos') {
      if (S.published) return { k: 'ok', label: S.migrated ? 'Vigentes' : 'Aceptados', note: S.migrated ? 'Vigentes desde amiPOS Legacy' : 'Aceptados por Lucía' };
      return S.role === 'owner'
        ? { k: 'final', label: 'Al publicar', note: 'Los lees y aceptas al publicar' }
        : { k: 'locked', label: 'Los acepta la dueña', note: 'Solo Lucía, la dueña, puede aceptarlos' };
    }
    const err = check(id);
    if (err) return { k: 'missing', label: 'Falta', note: err };
    if (S.confirmed[id] || S.published) return { k: 'ok', label: 'Listo', note: summary(id) };
    return { k: 'review', label: 'Por revisar', note: 'Revisa lo que propusimos' };
  }

  function summary(id, d = S.data) {
    switch (id) {
      case 'datos': return `${STORE.name} · ${STORE.comuna}`;
      case 'horario': return hoursSummary(d);
      case 'entrega': {
        const parts = [];
        if (d.pickup) parts.push('Retiro en el local');
        if (d.delivery) parts.push(S.coverage === 'comunas' ? `Despacho a ${d.zones.length} ${d.zones.length === 1 ? 'comuna' : 'comunas'}` : `Despacho hasta ${d.bands.length ? Math.max(...d.bands.map(b => +String(b.km).replace(',', '.') || 0)) : 0} km`);
        if (d.amipassDelivery) parts.push('Despacho con amiPASS');
        parts.push(`preparación ${d.prep} min`);
        { const apps = MARKETS.filter(k => S.ch[k] !== 'off'); if (apps.length) parts.push(`+ ${apps.map(k => MK[k]).join(' y ')} con su repartidor`); }
        if (d.minOrder) parts.push(`mínimo ${money(d.minOrder)}`);
        return parts.join(' · ');
      }
      case 'canales': {
        const on = MARKETS.filter(k => S.ch[k] !== 'off');
        if (!on.length) return 'Solo app amiPASS · puedes sumar Uber Eats, Rappi o PedidosYa';
        return on.map(k => `${MK[k]} ${S.ch[k] === 'on' ? (S.published && S.ch[k] === 'on' && window.Shell && window.Shell.isPaused(k) ? 'en pausa' : 'activo') : 'en revisión'}`).join(' · ');
      }
      case 'contacto': return `${d.phone} · ${d.email}`;
      case 'productos': return S.catalog === 'vacio' ? 'Sin productos en el catálogo' : `${d.products.size} de ${PRODUCTS.length} productos se venden online`;
      case 'terminos': return status('terminos').note;
      default: return '';
    }
  }

  function readiness() {
    const st = CORE.map(s => ({ id: s.id, ...status(s.id) }));
    return {
      ok: st.filter(s => s.k === 'ok').length,
      total: CORE.length,
      missing: st.filter(s => s.k === 'missing'),
      review: st.filter(s => s.k === 'review'),
      confirmedBy: [...new Set(Object.values(S.confirmed).map(c => c.by))],
    };
  }

  function publishState() {
    const r = readiness();
    if (r.missing.length) {
      const first = r.missing[0];
      const more = r.missing.length > 1 ? ` (y ${r.missing.length - 1} más)` : '';
      return { can: false, title: `Falta ${r.missing.length === 1 ? '1 cosa' : r.missing.length + ' cosas'} para publicar`, why: `${first.note}${more}.`, target: first.id, action: 'Ir a corregir' };
    }
    if (S.role === 'admin') {
      return r.review.length
        ? { can: false, title: `Te ${r.review.length === 1 ? 'queda 1 sección' : 'quedan ' + r.review.length + ' secciones'} por revisar`, why: 'Después, Lucía acepta los términos y publica.', target: r.review[0].id, action: 'Revisar' }
        : { can: false, title: 'Todo listo para que Lucía publique', why: 'Lo verá en su Inicio. Solo la dueña acepta los términos.', adminReady: true };
    }
    if (r.review.length) return { can: true, title: 'Puedes publicar', why: `Al publicar confirmas lo que propusimos en ${r.review.length} ${r.review.length === 1 ? 'sección' : 'secciones'}.` };
    return { can: true, title: 'Todo listo', why: 'Lee los términos, acéptalos y publica.' };
  }

  // La dueña ve el resumen para firmar cuando todo está confirmado y aún no publica
  const ownerReview = () => S.role === 'owner' && !S.published && !S.reviewEdit && readiness().ok === CORE.length;

  // ───────── Render: menú ─────────
  function renderNav() {
    const started = S.published || Object.keys(S.confirmed).length;
    const tag = S.published ? '<span class="nav-tag live">Publicada</span>' : started ? '<span class="nav-tag">Sin publicar</span>' : '';
    const pp = document.getElementById('planPill'); if (pp) pp.innerHTML = `Suscripción: <b>Plan ${S.plan === 'PRO' ? 'Pro' : S.plan === 'STANDAR' ? 'Standard' : 'Básico'}</b>`;
    const item = (view, label, icon) => `<button class="nav-item ${S.view === view ? 'active' : ''}" data-action="go" data-view="${view}" ${S.view === view ? 'aria-current="page"' : ''}>${icon ? `<i data-lucide="${icon}" class="icon icon-sm"></i>` : ''}${label}${view === 'tienda' ? ' ' + tag : ''}</button>`;
    const out = label => `<button class="nav-item" data-action="outside" data-label="${label}">${label}</button>`;
    $('#nav').innerHTML = `
      ${item('inicio', 'Inicio', 'house')}
      <details class="nav-group" open>
        <summary>Impulsa tus ventas<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Promociones')}${out('Fidelización')}${S.plan === 'BASIC' ? '' : item('tienda', 'Tienda online')}<a class="nav-item" href="pedidos.html">Mis pedidos</a></div>
      </details>
      <details class="nav-group">
        <summary>Administra tu negocio<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Gestión de caja')}<a class="nav-item" href="productos.html?view=catalogo">Gestión de productos</a><a class="nav-item" href="ventas.html">Resumen de ventas</a></div>
      </details>
      <details class="nav-group">
        <summary>Módulos adicionales<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Análisis de negocio')}</div>
      </details>
      <details class="nav-group">
        <summary>Mi cuenta<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Mis locales')}</div>
      </details>`;
  }

  // ───────── Render: Inicio ─────────
  function lastStamp() {
    const list = Object.values(S.confirmed);
    return list.length ? list[list.length - 1] : null;
  }
  function renderHome() {
    if (S.plan === 'BASIC') return homeShell('');
    const r = readiness();
    const p = publishState();
    const last = lastStamp();
    let title, text, cta, badge = '';
    if (S.published) {
      const st = storeStatus();
      title = 'Tu tienda online está publicada';
      text = `${st.sub}. Los pedidos llegan a amiPOS con sonido.`;
      cta = 'Ver mi tienda';
      badge = statusBadge(st);
    } else if (r.ok === r.total && S.role === 'owner') {
      const byOther = last && last.by !== me();
      title = 'Tu tienda online está lista';
      text = byOther ? `${last.by} dejó todo confirmado ${last.at.replace('hoy ', 'hoy a las ')}. Revisa el resumen, acepta los términos y publícala.` : 'Revisa el resumen, acepta los términos y publícala.';
      cta = 'Revisar y publicar';
    } else if (p.adminReady) {
      title = 'Dejaste la tienda online lista';
      text = 'Lucía lo verá aquí, en su Inicio. Solo la dueña acepta los términos y publica.';
      cta = 'Ver tienda';
    } else if (!r.ok && S.progress === 'nuevo') {
      if (S.inviteLater) {
        return homeShell(`<section class="panel invite-later" aria-label="Tienda online"><i data-lucide="shopping-bag" class="icon"></i><p>Cuando quieras, abres tu tienda online desde <b>Impulsa tus ventas › Tienda online</b>.</p><button class="btn btn-ghost btn-sm" data-action="invite-again">Ver de nuevo</button></section>`);
      }
      return homeShell(`<section class="panel invite" aria-labelledby="homeStoreTitle">
          <div class="store-card-mark"><i data-lucide="shopping-bag" class="icon"></i></div>
          <div class="invite-body">
            <h2 id="homeStoreTitle">Abre tu tienda online en la app amiPASS</h2>
            <p>Tu plan ${S.plan === 'PRO' ? 'Pro' : 'Standard'} y tu local con amiPASS ya cumplen los requisitos.</p>
            <ul class="invite-facts">
              <li><i data-lucide="smartphone" class="icon icon-sm"></i>Los usuarios de amiPASS te compran desde su app y pagan ahí.</li>
              <li><i data-lucide="store" class="icon icon-sm"></i>Retiro en el local, despacho propio o despacho con amiPASS, como prefieras.</li>
              <li><i data-lucide="list-checks" class="icon icon-sm"></i>Ya tenemos casi todo de tu local: tú revisas y publicas, sin esperar aprobación.</li>
            </ul>
            <div class="btn-row"><button class="btn btn-primary" data-action="go" data-view="tienda">Empezar<i data-lucide="arrow-right" class="icon icon-sm"></i></button><button class="btn btn-ghost" data-action="invite-later">Ahora no</button></div>
          </div>
        </section>`);
    } else {
      const left = r.total - r.ok;
      const who = r.confirmedBy.filter(n => n !== me());
      title = `Te ${left === 1 ? 'falta 1 sección' : 'faltan ' + left + ' secciones'} para tu tienda online`;
      text = who.length ? `${who.join(' y ')} avanzó ${r.ok} de ${r.total} secciones. Sigue donde quedó.` : 'Sigue donde quedaste. Lo que ya confirmaste está guardado.';
      cta = 'Continuar';
    }
    const bars = S.published ? '' : `<div class="mini-progress" role="img" aria-label="${r.ok} de ${r.total} secciones listas">${Array.from({ length: r.total }, (_, i) => `<span class="${i < r.ok ? 'on' : ''}"></span>`).join('')}</div>`;
    return homeShell(`
        <section class="panel store-card" aria-labelledby="homeStoreTitle">
          <div class="store-card-mark"><i data-lucide="shopping-bag" class="icon"></i></div>
          <div>
            <div class="status-line"><h2 id="homeStoreTitle">${title}</h2>${badge}</div>
            <p>${text}</p>
            ${bars}
          </div>
          <button class="btn btn-primary" data-action="go" data-view="tienda">${cta}<i data-lucide="arrow-right" class="icon icon-sm"></i></button>
        </section>`);
  }
  function homeShell(card) {
    return `
      <div class="page-head"><div><h1 class="page-title">Hola, ${me()}</h1><p class="page-sub">Esto es lo que pasa hoy en ${STORE.name}.</p></div></div>
      <div class="home-grid">
        ${card}
        <div class="placeholder-block"><i data-lucide="layout-dashboard" class="icon"></i>Resumen del día de Inicio (contenido actual, sin cambios en este prototipo)</div>
        <div class="placeholder-block"><i data-lucide="chart-column" class="icon"></i>Ventas de la semana (contenido actual, sin cambios en este prototipo)</div>
        <div class="placeholder-block"><i data-lucide="list-checks" class="icon"></i>Tareas IA (contenido actual, sin cambios en este prototipo)</div>
      </div>`;
  }

  // ───────── Render: cuerpo de cada sección ─────────
  const STATE_UI = {
    ok: { icon: 'check', cls: 'state-ok' },
    review: { icon: 'eye', cls: 'state-review' },
    missing: { icon: 'circle-alert', cls: 'state-missing' },
    locked: { icon: 'lock', cls: 'state-locked' },
    final: { icon: 'pen-line', cls: 'state-locked' },
    optional: { icon: 'plus', cls: 'state-optional' },
  };
  const stateChip = st => `<span class="state ${STATE_UI[st.k].cls}"><i data-lucide="${STATE_UI[st.k].icon}" class="icon icon-xs"></i>${st.label}</span>`;
  const errLine = msg => `<p class="field-error mt-12"><i data-lucide="circle-alert" class="icon icon-sm"></i>${msg}</p>`;

  function sectionBody(id) {
    const d = D();
    switch (id) {
      case 'datos': {
        const noLoc = S.location === 'sin';
        return `
          <p class="field-help lead">Son los datos de tu local en amiPOS. El Cliente final los ve en la app amiPASS.</p>
          <div class="kv">
            <div class="kv-row"><span class="kv-k">Nombre</span><span class="kv-v">${STORE.name}</span></div>
            <div class="kv-row"><span class="kv-k">Dirección</span><span class="kv-v">${STORE.address}</span></div>
            <div class="kv-row"><span class="kv-k">Teléfono del local</span><span class="kv-v num">${STORE.phone}</span></div>
            <div class="kv-row"><span class="kv-k">Ubicación en el mapa</span>${noLoc
              ? '<span class="kv-v missing"><i data-lucide="map-pin-off" class="icon icon-sm"></i>Sin marcar. Solo la necesitas si cobras el despacho por distancia.</span>'
              : '<span class="kv-v">Marcada en Av. Irarrázaval 2945</span>'}</div>
          </div>
          <p class="field-help mt-12">¿Algo cambió? Edítalo en <button class="link" data-action="outside" data-label="Mi local">Mi local</button>: se actualiza también para tu local físico.</p>`;
      }
      case 'horario': {
        const custom = !d.sameHours && !d.always;
        const hs = d.sameHours ? STORE_HOURS : d.hours;
        const rows = DAYS.map((name, i) => {
          const h = hs[i];
          if (!custom) return `<div class="day ${h.open ? '' : 'closed'}"><span class="day-name">${name}</span><span class="day-hours num">${d.always ? '24 horas' : h.open ? `${h.from} a ${h.to}` : 'Cerrado'}</span></div>`;
          return `<div class="day"><span class="day-name">${name}</span><div class="day-edit">
            <label><input type="checkbox" data-action="day-open" data-i="${i}" ${h.open ? 'checked' : ''}>Abierto</label>
            <select class="select num" aria-label="${name}: desde" data-action="day-time" data-i="${i}" data-k="from" ${h.open ? '' : 'disabled'}>${timeOptions(h.from)}</select>
            <span aria-hidden="true">a</span>
            <select class="select num" aria-label="${name}: hasta" data-action="day-time" data-i="${i}" data-k="to" ${h.open ? '' : 'disabled'}>${timeOptions(h.to)}</select>
          </div></div>`;
        }).join('');
        const err = check('horario', d);
        return `
          <p class="field-help lead">Fuera de este horario la app amiPASS muestra tu tienda cerrada y no recibe pedidos. El Cliente final ve aparte el horario de tu local físico.</p>
          <fieldset class="check-list fieldset-reset">
            <legend class="sr-only">Cuándo recibes pedidos</legend>
            <label class="check ${d.sameHours && !d.always ? 'is-on' : ''}"><input type="radio" name="hmode" data-action="hmode" value="same" ${d.sameHours && !d.always ? 'checked' : ''}><span><b>Igual al horario de mi local</b><small>Usa el horario que ya tienes en amiPOS.</small></span></label>
            <label class="check ${custom ? 'is-on' : ''}"><input type="radio" name="hmode" data-action="hmode" value="custom" ${custom ? 'checked' : ''}><span><b>Un horario distinto para pedidos</b><small>Por ejemplo, solo a la hora de almuerzo.</small></span></label>
            <label class="check ${d.always ? 'is-on' : ''}"><input type="radio" name="hmode" data-action="hmode" value="always" ${d.always ? 'checked' : ''}><span><b>Las 24 horas, todos los días</b><small>La tienda siempre recibe pedidos.</small></span></label>
          </fieldset>
          ${custom ? `<div class="chips lead" role="group" aria-label="Horarios sugeridos">
            <button class="chip" data-action="preset" data-p="lunch">${PRESETS.lunch.label}</button>
            <button class="chip" data-action="preset" data-p="all">${PRESETS.all.label}</button>
          </div>` : ''}
          <div class="week" role="group" aria-label="Horario por día">${rows}</div>
          ${err ? errLine(err) : ''}`;
      }
      case 'entrega': return entregaBody(d);
      case 'contacto': {
        const phoneErr = !PHONE_RE.test(d.phone.trim());
        const mailErr = !MAIL_RE.test(d.email.trim());
        return `
          <p class="field-help lead">Aquí te contactamos si hay un problema con un pedido. El teléfono también lo ve el Cliente final en la app.</p>
          <div class="row-2">
            <div class="field"><label class="field-label" for="fPhone">Celular</label>
              <input id="fPhone" class="input num ${phoneErr ? 'invalid' : ''}" inputmode="tel" autocomplete="tel" data-action="field" data-k="phone" value="${esc(d.phone)}" aria-describedby="fPhoneMsg" ${phoneErr ? 'aria-invalid="true"' : ''}>
              ${phoneErr ? '<span id="fPhoneMsg" class="field-error"><i data-lucide="circle-alert" class="icon icon-sm"></i>Usa un celular chileno: +56 9 1234 5678</span>' : '<span id="fPhoneMsg" class="field-help">Lo tomamos de tu cuenta.</span>'}
            </div>
            <div class="field"><label class="field-label" for="fMail">Email</label>
              <input id="fMail" class="input ${mailErr ? 'invalid' : ''}" type="email" autocomplete="email" data-action="field" data-k="email" value="${esc(d.email)}" aria-describedby="fMailMsg" ${mailErr ? 'aria-invalid="true"' : ''}>
              ${mailErr ? '<span id="fMailMsg" class="field-error"><i data-lucide="circle-alert" class="icon icon-sm"></i>Revisa el email: falta algo como nombre@dominio.cl</span>' : '<span id="fMailMsg" class="field-help">Lo tomamos de tu cuenta.</span>'}
            </div>
          </div>`;
      }
      case 'productos': return productosBody(d);
      case 'terminos': return terminosBody();
      case 'canales': return canalesBody();
      default: return '';
    }
  }

  function entregaBody(d) {
    let coverage = '';
    if (d.delivery && S.coverage === 'comunas') {
      coverage = `
        <h4 class="subhead">Comunas donde despachas <span class="pending-tag">Decisión pendiente: comunas o radio</span></h4>
        <table class="zone-table">
          <thead><tr><th scope="col">Comuna</th><th scope="col" class="money-cell">Costo de envío</th><th scope="col" class="act-cell"><span class="sr-only">Quitar</span></th></tr></thead>
          <tbody>${d.zones.length ? d.zones.map((z, i) => `<tr>
            <td>${z.comuna}</td>
            <td class="money-cell"><div class="input-money"><span>$</span><input class="input num ${z.cost === '' ? 'invalid' : ''}" inputmode="numeric" aria-label="Costo de envío a ${z.comuna}" data-action="zone-cost" data-i="${i}" value="${z.cost}" placeholder="0"></div></td>
            <td class="act-cell"><button class="icon-btn" data-action="zone-del" data-i="${i}" aria-label="Quitar ${z.comuna}"><i data-lucide="x" class="icon icon-sm"></i></button></td>
          </tr>`).join('') : '<tr><td colspan="3" class="muted">Todavía no agregas comunas.</td></tr>'}</tbody>
        </table>
        <div class="zone-add">
          <select class="select" id="zonePick" aria-label="Comuna para agregar">
            ${COMUNAS_RM.filter(c => !d.zones.some(z => z.comuna === c)).map(c => `<option>${c}</option>`).join('')}
          </select>
          <button class="btn btn-secondary btn-sm" data-action="zone-add"><i data-lucide="plus" class="icon icon-sm"></i>Agregar comuna</button>
        </div>
        <p class="field-help mt-8">Pon $0 si el envío a esa comuna es gratis.</p>`;
    } else if (d.delivery) {
      coverage = `
        <h4 class="subhead">Hasta dónde despachas <span class="pending-tag">Decisión pendiente: comunas o radio</span></h4>
        <p class="field-help lead">Se mide en línea recta desde tu local. El Cliente final marca su dirección en la app.</p>
        ${S.location === 'sin' ? `<div class="banner banner-warn" role="alert"><i data-lucide="map-pin-off" class="icon"></i><div><b>Para cobrar por distancia necesitamos la ubicación de tu local.</b><p>Márcala en <button class="link" data-action="outside" data-label="Mi local">Mi local</button> y vuelve aquí. Mientras tanto, puedes publicar solo con retiro en el local.</p><button class="btn btn-secondary btn-sm mt-8" data-action="pickup-only">Publicar solo con retiro</button></div></div>` : ''}
        <div class="stack">${d.bands.map((b, i) => `
          <div class="band-line">Hasta <input class="input num ${b.km === '' ? 'invalid' : ''}" inputmode="decimal" aria-label="Tramo ${i + 1}: kilómetros" data-action="band" data-i="${i}" data-k="km" value="${b.km}"> km, el envío cuesta
            <div class="input-money band-cost"><span>$</span><input class="input num ${b.cost === '' ? 'invalid' : ''}" inputmode="numeric" aria-label="Tramo ${i + 1}: costo" data-action="band" data-i="${i}" data-k="cost" value="${b.cost}" placeholder="0"></div>
            <button class="icon-btn" data-action="band-del" data-i="${i}" aria-label="Quitar tramo ${i + 1}"><i data-lucide="x" class="icon icon-sm"></i></button>
          </div>`).join('') || '<p class="muted">Todavía no agregas tramos.</p>'}
        </div>
        <div class="zone-add"><button class="btn btn-secondary btn-sm" data-action="band-add"><i data-lucide="plus" class="icon icon-sm"></i>Agregar tramo</button></div>`;
    }
    if (d.amipassDelivery) {
      coverage = `
        <h4 class="subhead">Despacho con amiPASS</h4>
        <ul class="fact-list">
          <li><i data-lucide="truck" class="icon icon-sm"></i><span>Cuando aceptas un pedido, pedimos un repartidor que lo retira en tu local y lo lleva al Cliente final.</span></li>
          <li><i data-lucide="map" class="icon icon-sm"></i><span>No defines zonas ni costos: la cobertura y el costo del envío se calculan en cada compra según la distancia, y los paga el Cliente final.</span></li>
          <li><i data-lucide="circle-x" class="icon icon-sm"></i><span>Si no encontramos repartidor, el pedido se cancela y amiPASS gestiona la devolución al Cliente final.</span></li>
        </ul>
        ${S.location === 'sin' ? `<div class="banner banner-warn" role="alert"><i data-lucide="map-pin-off" class="icon"></i><div><b>Para pedir repartidores necesitamos la ubicación de tu local.</b><p>Márcala en <button class="link" data-action="outside" data-label="Mi local">Mi local</button> y vuelve aquí. Mientras tanto, puedes publicar solo con retiro en el local.</p><button class="btn btn-secondary btn-sm mt-8" data-action="pickup-only">Publicar solo con retiro</button></div></div>` : ''}
        <div class="placeholder-field mt-12"><b>Comisión:</b> por definir con Producto si mostramos aquí que la venta con despacho de amiPASS tiene otra comisión.</div>`;
    }
    const err = check('entrega', d);
    const apps = MARKETS.filter(k => S.ch[k] !== 'off');
    return `
      <h3 class="subhead mt-0">Tiempo de preparación${apps.length ? ' <span class="scope-tag">Común a todos tus canales</span>' : ''}</h3>
      <div class="chips" role="group" aria-label="Tiempo de preparación">${PREP_OPTIONS.map(m => `<button class="chip num" data-action="prep" data-m="${m}" aria-pressed="${d.prep === m}">${m} min</button>`).join('')}</div>
      <p class="field-help mt-8">${apps.length ? `Es el mismo para la app amiPASS y para ${apps.map(k => MK[k]).join(' y ')}: lo ve el Cliente final al comprar y lo enviamos a cada app al aceptar.` : 'Es lo que ve el Cliente final al comprar.'} En cada pedido puedes ajustarlo al aceptarlo.</p>

      <div class="ch-group">
        <h3 class="ch-group-head"><span class="ch-mark mk-amipass" aria-hidden="true">A</span>Cómo entregas en la app amiPASS</h3>
        <div class="check-list three">
          <label class="check ${d.pickup ? 'is-on' : ''}"><input type="checkbox" data-action="toggle" data-k="pickup" ${d.pickup ? 'checked' : ''}><span><b>Retiro en el local</b><small>El Cliente final paga en la app y retira mostrando su código.</small></span></label>
          <label class="check ${d.delivery ? 'is-on' : ''}"><input type="checkbox" data-action="toggle" data-k="delivery" ${d.delivery ? 'checked' : ''}><span><b>Despacho propio</b><small>Tú llevas el pedido a las zonas que definas.</small></span></label>
          <label class="check ${d.amipassDelivery ? 'is-on' : ''}"><input type="checkbox" data-action="toggle" data-k="amipassDelivery" ${d.amipassDelivery ? 'checked' : ''}><span><b>Despacho con amiPASS</b><small>Un repartidor de amiPASS lo lleva por ti.</small></span></label>
        </div>
        <p class="field-help check-note">Puedes sumar el retiro a un solo tipo de despacho: propio o con amiPASS.</p>
        ${coverage}
        <div class="row-2 mt-16">
          <div class="field"><label class="field-label" for="fMin">Monto mínimo de compra <span class="optional">(opcional)</span></label>
            <div class="input-money"><span>$</span><input id="fMin" class="input num" inputmode="numeric" data-action="field" data-k="minOrder" value="${esc(d.minOrder)}" placeholder="Sin mínimo"></div>
            <span class="field-help">Aplica a todos los pedidos de la app amiPASS, con retiro o despacho.</span>
          </div>
          ${d.delivery ? '<div class="field"><span class="field-label">Envío gratis sobre un monto</span><div class="placeholder-field">Por definir con Producto: el diseño técnico lo incluye, pero también excluye las promociones de envío gratis.</div></div>' : ''}
        </div>
      </div>

      ${apps.length ? `<div class="ch-group">
        <h3 class="ch-group-head"><i data-lucide="layers" class="icon icon-sm"></i>Cómo se entrega en tus otras apps</h3>
        <ul class="other-apps">${apps.map(k => `<li>
          <span class="ch-mark mk-mark" aria-hidden="true">${MK_SHORT[k]}</span>
          <div><b>${MK[k]}</b>${S.ch[k] === 'review' ? ' <span class="mk-state-inline">En revisión</span>' : ''}<span>${mkDeliveryText(k)}</span></div>
          <button class="btn btn-ghost btn-sm" data-action="goto-sec" data-id="canales" aria-label="Gestionar ${MK[k]} en Más canales de venta">Gestionar</button>
        </li>`).join('')}</ul>
        <p class="field-help mt-8"><span class="pending-tag">Por definir con tech</span> Quién despacha en cada app. Suponemos el repartidor de la app, como es habitual. Retiro, despacho y monto mínimo de arriba son solo para la app amiPASS.</p>
      </div>` : ''}
      ${err && !(S.location === 'sin' && (d.amipassDelivery || (d.delivery && S.coverage === 'radio'))) ? errLine(err) : ''}`;
  }

  // Entrega de los pedidos de cada app (supuesto mientras tech lo define)
  const mkDeliveryText = k => `Lo retira un repartidor de ${MK[k]}.`;

  function mkState(k) {
    const v = S.ch[k];
    if (v === 'off') return { cls: 'off', label: 'No conectada', text: 'Conéctala para recibir también sus pedidos.' };
    if (v === 'review') return { cls: 'review', label: 'En revisión', text: `${MK[k]} está revisando tu menú. Te avisamos cuando lo apruebe.` };
    if (S.published && window.Shell && window.Shell.isPaused(k)) return { cls: 'paused', label: 'En pausa', text: 'No llegan pedidos nuevos de esta app.' };
    return { cls: 'on', label: 'Activa', text: S.published ? 'Sus pedidos llegan a Mis pedidos.' : 'Sus pedidos llegan cuando publiques tu tienda.' };
  }
  function canalesBody() {
    const card = k => {
      const st = mkState(k);
      const actions = S.ch[k] === 'off'
        ? `<button class="btn btn-secondary btn-sm" data-action="mk-connect" data-ch="${k}"><i data-lucide="plug" class="icon icon-sm"></i>Conectar</button>`
        : S.ch[k] === 'review'
          ? `<button class="btn btn-ghost btn-sm" data-action="mk-drop" data-ch="${k}">Cancelar solicitud</button>`
          : `${S.published ? `<button class="btn btn-secondary btn-sm" data-action="mk-pause" data-ch="${k}"><i data-lucide="circle-pause" class="icon icon-sm"></i>${st.cls === 'paused' ? 'Reabrir' : 'Pausar'}</button>` : ''}<button class="btn btn-ghost btn-sm" data-action="mk-drop" data-ch="${k}">Desconectar</button>`;
      return `<li class="mk-card mk-${st.cls}">
        <span class="ch-mark mk-mark" aria-hidden="true">${MK_SHORT[k]}</span>
        <div class="mk-text"><b>${MK[k]}</b><span class="mk-state">${st.label}</span><small>${st.text}</small>${S.ch[k] !== 'off' ? `<small class="mk-delivery"><i data-lucide="truck" class="icon icon-xs"></i>${mkDeliveryText(k)} <span class="pending-tag">Por definir</span> · <button class="link" data-action="goto-sec" data-id="entrega">Ver en Entrega</button></small>` : ''}</div>
        <div class="mk-actions">${actions}</div>
      </li>`;
    };
    return `
      <p class="field-help lead">Además de la app amiPASS, recibe pedidos de otras apps de delivery. Llegan a <b>Mis pedidos</b>, en la misma bandeja, y se pausan desde el mismo lugar.${S.published ? '' : ' Es opcional: puedes publicar ahora y conectarlas después desde aquí.'}</p>
      <ul class="mk-list">
        <li class="mk-card ${S.published ? 'mk-on' : 'mk-off'} mk-base"><span class="ch-mark mk-mark mk-amipass" aria-hidden="true">A</span><div class="mk-text"><b>App amiPASS</b><span class="mk-state">${S.published ? 'Activa' : 'Se activa al publicar'}</span><small>Tu canal principal. Se configura en las secciones de arriba.</small></div></li>
        ${MARKETS.map(card).join('')}
      </ul>
      ${rulesTable()}
      <div class="placeholder-field mt-12"><b>Por definir con tech:</b> cómo se vincula cada app (cuenta de partner de amiPASS o la cuenta del comercio), si los precios pueden ser distintos por canal y quién despacha sus pedidos.</div>`;
  }

  // Reglas de cada canal (fuente común en shell.js): lo que el local debe saber para operar todos igual
  function amipassDeliveryText() {
    const d = S.data; const parts = [];
    if (d.pickup) parts.push('retiro en el local');
    if (d.delivery) parts.push('despacho propio');
    if (d.amipassDelivery) parts.push('despacho con amiPASS');
    return parts.length ? parts.join(' y ').replace(/^./, c => c.toUpperCase()) : 'Por configurar en Entrega';
  }
  function rulesTable() {
    const C = window.Shell.CHANNELS; const R = window.Shell.RULES;
    const shown = ['amipass', ...MARKETS.filter(k => S.ch[k] !== 'off')];
    const row = k => `<tr><th scope="row"><span class="ch-mark mk-mark ${k === 'amipass' ? 'mk-amipass' : ''}" aria-hidden="true">${C[k].short}</span>${k === 'amipass' ? 'App amiPASS' : C[k].name}</th>
      <td>${R.respondText(k)}${C[k].proposal ? ' <span class="pending-tag">Propuesta</span>' : ''}</td>
      <td>${k === 'amipass' ? esc(amipassDeliveryText()) : `Repartidor de ${C[k].name} <span class="pending-tag">Por definir</span>`}</td>
      <td>${C[k].refundBy}</td></tr>`;
    return `<div class="rules-wrap mt-16"><h3 class="ch-group-head"><i data-lucide="scale" class="icon icon-sm"></i>Reglas de cada canal</h3>
      <p class="field-help">Lo que cambia entre canales. Lo demás es igual en todos: tus productos, tu tiempo de preparación (${S.data.prep} min), tu horario y tus pausas.</p>
      <div class="table-scroll"><table class="rules-table"><thead><tr><th scope="col">Canal</th><th scope="col">Para responder</th><th scope="col">Quién entrega</th><th scope="col">Devoluciones</th></tr></thead>
      <tbody>${shown.map(row).join('')}</tbody></table></div>
      ${shown.length === 1 ? '<p class="field-help mt-8">Cuando conectes otra app, aparece aquí con sus reglas.</p>' : ''}</div>`;
  }

  function mkModal() {
    const m = S.mk; const k = m.ch; const n = MK[k];
    if (m.step === 1) {
      openModal(`
        <div class="modal-head"><h2 id="modalTitle">Conectar ${n}</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
        <div class="modal-body">
          <p class="mk-steps">Paso 1 de 2 · Tu cuenta</p>
          <p>Para recibir pedidos de ${n} necesitas una cuenta de comercio en ${n}.</p>
          <fieldset class="fieldset-reset check-list mt-12"><legend class="sr-only">¿Tienes cuenta en ${n}?</legend>
            <label class="check ${m.account === 'si' ? 'is-on' : ''}"><input type="radio" name="mkAcc" value="si" data-action="mk-acc" ${m.account === 'si' ? 'checked' : ''}><span><b>Ya tengo cuenta en ${n}</b><small>La vinculamos con este local.</small></span></label>
            <label class="check ${m.account === 'no' ? 'is-on' : ''}"><input type="radio" name="mkAcc" value="no" data-action="mk-acc" ${m.account === 'no' ? 'checked' : ''}><span><b>Todavía no tengo cuenta</b><small>Te decimos cómo crearla.</small></span></label>
          </fieldset>
          ${m.account === 'no' ? `<div class="banner banner-info mt-12" role="status"><i data-lucide="info" class="icon"></i><div><b>Crea tu cuenta de comercio en ${n}.</b><p>Cuando la tengas, vuelve aquí y conéctala. Mientras tanto, tu tienda sigue en la app amiPASS.</p><button class="btn btn-secondary btn-sm mt-8" data-action="outside" data-label="Registro de comercios en ${n}">Ir a ${n}</button></div></div>` : ''}
          ${m.account === 'si' ? `<div class="placeholder-field mt-12"><b>Cómo se vincula:</b> por definir con tech (por ejemplo, iniciar sesión en ${n} o ingresar el ID de tu tienda en ${n}).</div>` : ''}
        </div>
        <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal">Cancelar</button><button class="btn btn-primary" data-action="mk-next" ${m.account === 'si' ? '' : 'disabled'}>Seguir<i data-lucide="arrow-right" class="icon icon-sm"></i></button></div>`, 'input[name="mkAcc"]');
      return;
    }
    const d = S.data;
    openModal(`
      <div class="modal-head"><h2 id="modalTitle">Conectar ${n}</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body">
        <p class="mk-steps">Paso 2 de 2 · Lo que enviamos a ${n}</p>
        <ul class="fact-list">
          <li><i data-lucide="shopping-basket" class="icon icon-sm"></i><span><b class="num">${d.products.size} productos online</b>, con sus opciones y fotos.</span></li>
          <li><i data-lucide="clock" class="icon icon-sm"></i><span>Tu horario de pedidos: ${esc(hoursSummary(d))}.</span></li>
          <li><i data-lucide="timer" class="icon icon-sm"></i><span>Tu tiempo de preparación: <b class="num">${d.prep} min</b>, el mismo de Entrega.</span></li>
          <li><i data-lucide="circle-pause" class="icon icon-sm"></i><span>Las pausas: cuando pausas ${n}, deja de recibir pedidos.</span></li>
        </ul>
        <p class="mt-12"><b>Reglas de ${n}:</b></p>
        <ul class="fact-list">
          <li><i data-lucide="timer" class="icon icon-sm"></i><span>${window.Shell.RULES.respondText(k)}${window.Shell.CHANNELS[k].respond ? '' : ': no necesitas aceptar sus pedidos, empiezas a prepararlos de inmediato'}.</span></li>
          <li><i data-lucide="truck" class="icon icon-sm"></i><span>Lo retira un repartidor de ${n}.</span></li>
          <li><i data-lucide="undo-2" class="icon icon-sm"></i><span>${window.Shell.RULES.refundText(k)}</span></li>
        </ul>
        <p class="mt-12">${n} revisa tu menú antes de activarlo y te avisamos cuando esté listo.</p>
        <div class="placeholder-field mt-12"><b>Por definir con tech:</b> si puedes poner precios distintos en ${n}, si el repartidor es siempre de ${n} o puede ser tu despacho, y cuánto tarda su revisión.</div>
      </div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="mk-back"><i data-lucide="arrow-left" class="icon icon-sm"></i>Atrás</button><button class="btn btn-primary" data-action="mk-send"><i data-lucide="send" class="icon icon-sm"></i>Enviar a revisión</button></div>`, '[data-action="mk-send"]');
  }
  function mkDropModal(k) {
    const review = S.ch[k] === 'review';
    openModal(`
      <div class="modal-head"><h2 id="modalTitle">${review ? `¿Cancelar la solicitud a ${MK[k]}?` : `¿Desconectar ${MK[k]}?`}</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body"><p>${review ? `${MK[k]} deja de revisar tu menú. Puedes volver a conectarla cuando quieras.` : `Dejas de recibir pedidos de ${MK[k]}. Los pedidos en curso siguen hasta que los entregues. Si solo necesitas un respiro, mejor pausa.`}</p></div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal">Volver</button><button class="btn btn-danger-solid" data-action="mk-drop-do" data-ch="${k}">${review ? 'Cancelar solicitud' : 'Desconectar'}</button></div>`, '.modal-foot .btn-secondary');
  }
  function syncChannels() { if (window.Shell && window.Shell.setChannels) window.Shell.setChannels(S.published ? MARKETS.filter(k => S.ch[k] === 'on') : []); }

  function visibleProducts() {
    const q = S.prodQuery.trim().toLowerCase();
    return PRODUCTS.filter(p => (S.prodCat === 'todas' || p.cat === S.prodCat) && (!q || p.name.toLowerCase().includes(q)));
  }

  function productosBody(d) {
    if (S.catalog === 'vacio') {
      return `<div class="empty"><i data-lucide="package-open" class="icon"></i><h4>Tu catálogo no tiene productos</h4><p>Agrega productos en Gestión de productos y vuelve aquí para elegir cuáles vendes online.</p><button class="btn btn-primary" data-action="outside" data-label="Gestión de productos">Ir a Gestión de productos</button></div>`;
    }
    const filtering = !!S.prodQuery.trim();
    const vis = visibleProducts();
    const groups = CATALOG.map(c => c.cat).map(cat => {
      const items = vis.filter(p => p.cat === cat);
      if (!items.length) return '';
      const allOn = items.every(p => d.products.has(p.id));
      const onCount = PRODUCTS.filter(p => p.cat === cat && d.products.has(p.id)).length;
      const totalCat = PRODUCTS.filter(p => p.cat === cat).length;
      const n = items.length;
      const label = filtering
        ? (allOn ? `Quitar ${n === 1 ? 'este resultado' : 'estos ' + n + ' resultados'}` : `Marcar ${n === 1 ? 'este resultado' : 'los ' + n + ' resultados'}`)
        : (allOn ? 'Quitar toda la categoría' : 'Marcar toda la categoría');
      return `<div class="cat">
        <div class="cat-head"><b>${cat}</b><small class="num">${onCount} de ${totalCat} online</small>
          <button class="btn btn-ghost" data-action="cat-all" data-cat="${cat}" data-on="${allOn ? 0 : 1}">${label}</button></div>
        ${items.map(p => `<label class="prod"><input type="checkbox" data-action="prod" data-id="${p.id}" ${d.products.has(p.id) ? 'checked' : ''}>
          <span class="prod-thumb" aria-hidden="true"><i data-lucide="image" class="icon icon-sm"></i></span>
          <span class="prod-name">${p.name}</span><span class="prod-price num">${money(p.price)}</span></label>`).join('')}
      </div>`;
    }).join('');
    return `
      <p class="field-help lead">Partimos con todo tu catálogo: quita lo que no vendes online. Se venden al mismo precio que en tu local. <span class="pending-tag">Propuesta para Producto</span></p>
      <div class="prod-tools">
        <div class="search"><i data-lucide="search" class="icon icon-sm"></i><input class="input" type="search" placeholder="Buscar producto" aria-label="Buscar producto" data-action="prod-q" value="${esc(S.prodQuery)}"></div>
        <select class="select w-auto" aria-label="Filtrar por categoría" data-action="prod-cat">
          <option value="todas">Todas las categorías</option>${CATALOG.map(c => `<option ${S.prodCat === c.cat ? 'selected' : ''}>${c.cat}</option>`).join('')}
        </select>
      </div>
      <p class="prod-count" aria-live="polite"><b class="num">${d.products.size} de ${PRODUCTS.length}</b> productos se venden online</p>
      ${groups || `<div class="empty"><i data-lucide="search-x" class="icon"></i><h4>No encontramos “${esc(S.prodQuery)}”</h4><p>Prueba con otro nombre o cambia la categoría.</p><button class="btn btn-secondary btn-sm" data-action="prod-clear">Limpiar búsqueda</button></div>`}`;
  }

  const TERMS_FACTS = `<ul>
      <li>Los pedidos se pagan con amiPASS en la app. No cobras nada en tu caja.</li>
      <li>No emites boleta por los pedidos online: van en tu Factura Comercio a amiPASS.</li>
      <li>Si rechazas, cancelas o no respondes un pedido, amiPASS gestiona la devolución al Cliente final. <span class="pending-tag">Plazo por definir</span></li>
      <li>Tienes 15 minutos para responder cada pedido nuevo. <span class="pending-tag">Propuesta</span></li>
      <li>Si el Cliente final no retira su pedido antes del cierre, queda como «No retirado» y el pago no se devuelve.</li>
    </ul>`;
  const TERMS_PENDING = '<div class="placeholder-field mt-12">Texto legal completo y comisión: pendientes. Los entregan Producto y Legal.</div>';

  function terminosBody() {
    if (S.published) return `<div class="terms-box"><b>${S.migrated ? 'Tus términos vienen de amiPOS Legacy y siguen vigentes.' : 'Lucía aceptó los términos al publicar.'}</b>${TERMS_FACTS}</div>${TERMS_PENDING}`;
    if (S.role === 'admin') {
      const ready = readiness().ok === CORE.length;
      return `<div class="banner banner-info" role="note"><i data-lucide="lock" class="icon"></i><div><b>Solo la dueña puede aceptar los términos.</b><p>${ready ? 'Ya está todo listo: Lucía verá en su Inicio que puede revisar y publicar.' : 'Cuando termines las otras secciones, Lucía verá en su Inicio que puede revisar y publicar.'}</p></div></div><div class="terms-box"><b>Lo principal</b>${TERMS_FACTS}</div>${TERMS_PENDING}`;
    }
    return `<div class="terms-box"><b>Lo principal</b>${TERMS_FACTS}</div>${TERMS_PENDING}<p class="field-help mt-12">Los lees y aceptas en el último paso, al publicar tu tienda.</p>`;
  }

  function stampText(c) {
    if (c.unreviewed) return `Publicado sin revisar por ${c.by} · ${c.at}`;
    if (c.edited) return `Editado por ${c.by} · ${c.at}`;
    return `Confirmado por ${c.by} · ${c.at}`;
  }

  function sectionFoot(id) {
    if (id === 'canales') {
      if (S.published) return `<div class="sec-foot"><button class="btn btn-secondary" data-action="cancel-edit">Cerrar</button></div>`;
      if (S.reviewEdit) return `<div class="sec-foot"><button class="btn btn-primary" data-action="back-review-keep"><i data-lucide="arrow-left" class="icon icon-sm"></i>Volver al resumen</button></div>`;
      return `<div class="sec-foot"><span class="hint">Opcional: puedes publicar sin conectar otras apps.</span>${isMobile() ? '<button class="btn btn-secondary" data-action="mobile-back">Volver a la lista</button>' : ''}</div>`;
    }
    if (S.published) {
      if (id === 'terminos' || id === 'datos') return '';
      const c = S.confirmed[id];
      return `<div class="sec-foot">${c ? `<span class="hint">${stampText(c)}</span>` : ''}<button class="btn btn-secondary" data-action="cancel-edit">Cancelar</button><button class="btn btn-primary" data-action="save-edit" data-id="${id}" ${check(id, D()) ? 'disabled' : ''}><i data-lucide="save" class="icon icon-sm"></i>Guardar cambios</button></div>`;
    }
    if (id === 'terminos') {
      if (!isMobile()) return '';
      const p = publishState();
      return `<div class="sec-foot">${S.role === 'owner'
        ? `<button class="btn ${p.can ? 'btn-primary' : 'btn-secondary btn-go'}" data-action="publish"><i data-lucide="${p.can ? 'rocket' : 'arrow-right'}" class="icon icon-sm"></i>${p.can ? 'Publicar tienda' : p.action || 'Publicar tienda'}</button>`
        : '<button class="btn btn-secondary" data-action="mobile-back">Volver a la lista</button>'}</div>`;
    }
    const err = check(id, D());
    const c = S.confirmed[id];
    const hint = err ? `<span class="hint">${err}</span>` : c ? `<span class="hint">${stampText(c)}</span>` : '';
    const label = S.reviewEdit ? 'Guardar y volver al resumen' : id === 'datos' ? 'Los datos están bien' : 'Confirmar y seguir';
    const back = S.reviewEdit ? '<button class="btn btn-secondary" data-action="back-review">Descartar cambios</button>' : '';
    return `<div class="sec-foot">${hint}${back}<button class="btn btn-primary" data-action="confirm" data-id="${id}" ${err ? 'disabled' : ''}><i data-lucide="check" class="icon icon-sm"></i>${label}</button></div>`;
  }

  function renderSection(sec) {
    const st = status(sec.id);
    const editable = S.published && sec.id !== 'terminos' && sec.id !== 'datos';
    const isOpen = S.published ? S.editing === sec.id : S.open === sec.id;
    const sumText = st.k === 'missing' ? st.note : summary(sec.id);
    const sum = isOpen ? '' : `<span class="sec-summary">${esc(sumText)}</span>`;
    let right;
    if (S.published && sec.id === 'datos') right = '<span class="sec-aside">Se edita en Mi local</span>';
    else if (editable && !isOpen) right = sec.id === 'canales' ? '<span class="btn btn-secondary btn-sm" aria-hidden="true"><i data-lucide="settings-2" class="icon icon-xs"></i>Gestionar</span><span class="sr-only">Gestionar</span>' : '<span class="btn btn-secondary btn-sm" aria-hidden="true"><i data-lucide="pencil" class="icon icon-xs"></i>Editar</span><span class="sr-only">Editar</span>';
    else right = stateChip(st);
    return `<section class="sec ${isOpen ? 'is-open' : ''}" id="sec-${sec.id}">
      <h2 class="sec-heading"><button class="sec-head" data-action="${editable ? 'edit' : 'open'}" data-id="${sec.id}" aria-expanded="${isOpen}" aria-controls="body-${sec.id}">
        <span class="sec-icon"><i data-lucide="${sec.icon}" class="icon"></i></span>
        <span class="sec-text"><span class="sec-title">${sec.title}</span>${sum}</span>
        <span class="sec-right">${right}</span>
        <i data-lucide="chevron-down" class="icon icon-sm chev"></i>
      </button></h2>
      <div class="sec-body" id="body-${sec.id}">${isOpen ? sectionBody(sec.id) + sectionFoot(sec.id) : ''}</div>
    </section>`;
  }

  // ───────── Render: riel de preparación ─────────
  function railItem(sec) {
    const st = status(sec.id);
    const glyph = st.k === 'missing' ? '<b aria-hidden="true">!</b>' : `<i data-lucide="${STATE_UI[st.k].icon}" class="icon"></i>`;
    const note = st.k === 'ok' ? summary(sec.id) : st.note;
    const cls = st.k === 'final' ? 'locked' : st.k === 'optional' ? 'optional' : st.k;
    return `<li><button class="rail-item ${cls} ${S.open === sec.id && !ownerReview() ? 'current' : ''}" data-action="open" data-id="${sec.id}" data-just="${sec.id}">
      <span class="rail-mark">${glyph}</span>
      <span class="rail-text"><span class="rail-name">${sec.title}</span><span class="rail-note">${esc(note)}</span></span>
      <span class="sr-only">${st.label}</span>
    </button></li>`;
  }

  function publishButtonLabel(p) {
    if (p.can) return '<i data-lucide="rocket" class="icon icon-sm"></i>Publicar tienda';
    if (p.target) return `<i data-lucide="arrow-right" class="icon icon-sm"></i>${p.action}`;
    return '<i data-lucide="lock" class="icon icon-sm"></i>Publicar tienda';
  }

  function renderRail() {
    const r = readiness();
    const p = publishState();
    const terms = SECTIONS.find(s => s.id === 'terminos');
    return `<aside class="rail" aria-labelledby="railTitle">
      <h2 id="railTitle">Preparación de tu tienda</h2>
      <div class="rail-progress"><div class="rail-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${r.total}" aria-valuenow="${r.ok}" aria-label="Secciones listas"><i style="width:${(r.ok / r.total) * 100}%"></i></div><span class="rail-count num">${r.ok} de ${r.total} listas</span></div>
      <ul class="rail-list">${CORE.map(railItem).join('')}</ul>
      <ul class="rail-list rail-optional" aria-label="Opcional">${railItem(SECTIONS.find(s => s.id === 'canales'))}</ul>
      <ul class="rail-list rail-final" aria-label="Último paso">${railItem(terms)}</ul>
      <div class="rail-foot">
        <button class="btn ${p.can ? 'btn-primary' : p.target ? 'btn-secondary btn-go' : 'btn-secondary'} btn-block" data-action="publish" ${p.can || p.target ? '' : 'aria-disabled="true"'} aria-describedby="railWhy">${publishButtonLabel(p)}</button>
        <p class="rail-why" id="railWhy"><b>${p.title}.</b> ${esc(p.why)}</p>
      </div>
    </aside>`;
  }

  function renderPublishBar() {
    const bar = $('#publishBar');
    const show = S.view === 'tienda' && !S.published && !hasRail() && !(isMobile() && S.mobileSection);
    bar.hidden = !show;
    if (!show) return;
    const p = publishState();
    bar.innerHTML = `<div class="why" id="barWhy"><b>${p.title}</b>${esc(p.why)}</div>
      <button class="btn ${p.can ? 'btn-primary' : p.target ? 'btn-secondary btn-go' : 'btn-secondary'}" data-action="publish" ${p.can || p.target ? '' : 'aria-disabled="true"'} aria-describedby="barWhy">${p.can ? 'Publicar' : p.target ? `${p.action}: ${SECTIONS.find(s => s.id === p.target).title.toLowerCase()}` : 'Publicar'}</button>`;
  }

  // ───────── Render: resumen para la dueña ─────────
  function rvBlock(id, body) {
    const sec = SECTIONS.find(s => s.id === id);
    const c = S.confirmed[id];
    const action = id === 'datos'
      ? '<button class="btn btn-ghost" data-action="outside" data-label="Mi local">Editar en Mi local</button>'
      : `<button class="btn btn-ghost" data-action="review-change" data-id="${id}" aria-label="Cambiar ${sec.title.toLowerCase()}">Cambiar</button>`;
    return `<div class="rv">
      <div class="rv-title"><i data-lucide="${sec.icon}" class="icon icon-sm"></i>${sec.title}</div>
      <div class="rv-body">${body}${c ? `<div class="meta"><i data-lucide="user-round-check" class="icon icon-xs"></i>${stampText(c)}</div>` : ''}</div>
      ${action}
    </div>`;
  }

  function renderOwnerReview() {
    const d = S.data;
    const hs = effectiveHours(d);
    const hoursList = d.always ? '<b>Todos los días, las 24 horas</b>' : `<div class="rv-hours">${DAYS_SHORT.map((n, i) => `<span>${n}</span><b class="num">${hs[i].open ? `${hs[i].from} a ${hs[i].to}` : 'Cerrado'}</b>`).join('')}</div>`;
    let delivery = '';
    if (d.delivery) {
      delivery = S.coverage === 'comunas'
        ? `<li>Despacho propio a: ${d.zones.map(z => `<b>${z.comuna} ${z.cost === '0' ? 'gratis' : money(z.cost)}</b>`).join(', ')}</li>`
        : `<li>Despacho propio: ${d.bands.map(b => `<b>hasta ${b.km} km ${money(b.cost)}</b>`).join(', ')}</li>`;
    }
    if (d.amipassDelivery) delivery = '<li><b>Despacho con amiPASS</b>: el costo del envío se calcula en cada compra</li>';
    const picked = CATALOG.map(c => {
      const items = PRODUCTS.filter(p => p.cat === c.cat && d.products.has(p.id));
      return items.length ? `<li><b>${c.cat}:</b> ${items.map(p => p.name).join(', ')}</li>` : '';
    }).join('');
    const who = readiness().confirmedBy.filter(n => n !== me());
    return `
      <div class="page-head">
        <div><h1 class="page-title">Tienda online</h1><p class="page-sub">${who.length ? `${who.join(' y ')} dejó la tienda configurada.` : 'Todo está confirmado.'} Revisa lo que vas a publicar.</p></div>
      </div>
      <div class="hub">
        <section class="review-sheet" aria-labelledby="rvTitle">
          <div class="review-head"><h2 id="rvTitle">Esto es lo que vas a publicar en la app amiPASS</h2><p>Si algo no te convence, cámbialo antes de publicar.</p></div>
          ${rvBlock('datos', `<ul><li><b>${STORE.name}</b></li><li>${STORE.address}</li><li class="num">${STORE.phone}</li></ul>`)}
          ${rvBlock('horario', d.sameHours && !d.always ? `<b>Igual al horario de tu local</b><div>${hoursSummary(d).replace('Igual al local · ', '')}</div>` : hoursList)}
          ${rvBlock('entrega', `<ul>${d.pickup ? '<li><b>Retiro en el local</b></li>' : ''}${delivery}<li>Preparación: <b>${d.prep} min</b>${MARKETS.some(k => S.ch[k] !== 'off') ? ', común a todos tus canales' : ''}</li><li>Monto mínimo: <b>${d.minOrder ? money(d.minOrder) : 'sin mínimo'}</b></li>${MARKETS.filter(k => S.ch[k] !== 'off').map(k => `<li>${MK[k]}: lo retira un repartidor de ${MK[k]} <span class="pending-tag">Por definir</span></li>`).join('')}</ul>`)}
          ${rvBlock('contacto', `<ul><li class="num"><b>${d.phone}</b></li><li><b>${d.email}</b></li></ul>`)}
          ${rvBlock('productos', `<div class="lead"><b class="num">${d.products.size} de ${PRODUCTS.length}</b> productos, al mismo precio que en tu local</div><ul>${picked}</ul>`)}
          ${MARKETS.some(k => S.ch[k] !== 'off') ? rvBlock('canales', `<ul>${MARKETS.filter(k => S.ch[k] !== 'off').map(k => `<li><b>${MK[k]}</b>: ${mkState(k).label.toLowerCase()}</li>`).join('')}</ul>`) : ''}
        </section>
        ${renderRail()}
      </div>`;
  }

  // ───────── Render: Tienda online ─────────
  function renderStore() {
    if (S.justPublished) return renderDone();
    if (S.published) return renderManage();
    if (ownerReview()) return renderOwnerReview();
    const mobileMode = isMobile() ? (S.mobileSection ? 'mobile-section' : 'mobile-list') : '';
    const first = S.progress === 'nuevo' && !S.introDismissed && !Object.keys(S.confirmed).length;
    const current = SECTIONS.find(s => s.id === S.open);
    const r = readiness();
    if (mobileMode === 'mobile-section' && current) {
      return `<div class="hub mobile-section"><div>
          <div class="back-row"><button class="btn btn-ghost" data-action="${S.reviewEdit ? 'back-review' : 'mobile-back'}"><i data-lucide="arrow-left" class="icon icon-sm"></i>${S.reviewEdit ? 'Resumen' : 'Preparación'}</button><span class="meta num">${r.ok} de ${r.total} listas</span></div>
          <div class="sections">${SECTIONS.map(renderSection).join('')}</div>
        </div></div>`;
    }
    const sub = S.reviewEdit ? 'Cambia lo que necesites y vuelve al resumen para publicar.' : 'Revisa lo que ya sabemos de tu local, confirma y publica.';
    return `
      <div class="page-head">
        <div><h1 class="page-title">Tienda online</h1><p class="page-sub">${sub}</p></div>
      </div>
      ${first ? `<div class="intro-note" role="note"><i data-lucide="sparkles" class="icon"></i><p><b>Ya completamos casi todo con los datos de tu local.</b> Revisa cada sección, cambia lo que quieras y publica. Puedes dejarlo a medias: guardamos tu avance.</p><button class="icon-btn" data-action="dismiss-intro" aria-label="Cerrar aviso"><i data-lucide="x" class="icon icon-sm"></i></button></div>` : ''}
      ${S.role === 'admin' && !first ? `<div class="banner banner-info" role="note"><i data-lucide="user-round-check" class="icon"></i><div><b>Tú configuras, Lucía publica.</b><p>Cuando todo esté listo, la dueña acepta los términos y publica desde su cuenta.</p></div></div>` : ''}
      ${S.reviewEdit ? '<div class="btn-row lead"><button class="btn btn-ghost" data-action="back-review"><i data-lucide="arrow-left" class="icon icon-sm"></i>Volver al resumen</button></div>' : ''}
      <div class="hub ${mobileMode}">
        <div><div class="sections">${SECTIONS.map(renderSection).join('')}</div></div>
        ${renderRail()}
      </div>`;
  }

  function renderManage() {
    const st = storeStatus();
    return `
      <div class="page-head">
        <div><h1 class="page-title">Tienda online</h1><p class="page-sub">Tu tienda está en la app amiPASS. Cambia lo que necesites; cada sección se guarda por separado.</p></div>
      </div>
      ${S.migrated ? `<div class="banner banner-info" role="note"><i data-lucide="arrow-right-left" class="icon"></i><div><b>Trasladamos tu tienda desde amiPOS Legacy.</b><p>Tu configuración, tus zonas y tus productos online ya están aquí. Revisa que todo esté bien; los pedidos ya llegan a este amiPOS.</p></div></div>` : ''}
      <div class="hub">
        <div class="sections">${SECTIONS.map(renderSection).join('')}</div>
        <aside class="rail" aria-labelledby="stTitle">
          <h2 id="stTitle">Estado de la tienda</h2>
          <div class="status-line mt-12">${statusBadge(st)}<span class="muted-2">${st.sub}</span></div>
          <div class="divider"></div>
          <button class="btn btn-secondary btn-block" data-action="sound"><i data-lucide="volume-2" class="icon icon-sm"></i>Probar sonido de pedidos</button>
          <p class="field-help mt-8">Así suena un pedido nuevo. Déjalo con volumen en el equipo donde atiendes.</p>
          <div class="divider"></div>
          <button class="btn btn-ghost btn-sm" data-action="unpublish"><i data-lucide="eye-off" class="icon icon-sm"></i>Despublicar tienda</button>
        </aside>
      </div>`;
  }

  function renderDone() {
    const st = storeStatus();
    return `
      <div class="page-head"><div><h1 class="page-title">Tienda online</h1></div></div>
      <div class="done">
        <section class="panel done-hero" aria-labelledby="doneTitle">
          <div class="mark"><i data-lucide="check" class="icon"></i></div>
          <h2 id="doneTitle" tabindex="-1">Tu tienda ya está en la app amiPASS</h2>
          <p>${st.open ? `Está abierta y puede recibir pedidos desde ahora. ${st.sub}.` : `Está cerrada por horario. ${st.sub}: desde ese momento recibe pedidos.`}</p>
          <ul class="next-list">
            <li><span class="n-icon"><i data-lucide="bell-ring" class="icon icon-sm"></i></span><div><b>Los pedidos llegan a amiPOS con sonido</b><span>Avisan en cualquier pantalla mientras amiPOS esté abierto en este equipo.</span></div></li>
            <li><span class="n-icon"><i data-lucide="timer" class="icon icon-sm"></i></span><div><b>Tienes 15 minutos para responder cada pedido</b><span>Si no respondes, se cancela y amiPASS gestiona la devolución. Con 2 pedidos seguidos sin responder, la tienda se pausa sola.${MARKETS.some(k => S.ch[k] !== 'off') ? ' Cada app tiene su propio plazo: lo ves en Más canales de venta.' : ''}</span></div></li>
            ${MARKETS.some(k => S.ch[k] === 'review') ? `<li><span class="n-icon"><i data-lucide="layers" class="icon icon-sm"></i></span><div><b>${MARKETS.filter(k => S.ch[k] === 'review').map(k => MK[k]).join(' y ')}: en revisión</b><span>Cuando aprueben tu menú, sus pedidos llegan a la misma bandeja de Mis pedidos.</span></div></li>` : `<li><span class="n-icon"><i data-lucide="layers" class="icon icon-sm"></i></span><div><b>Suma Uber Eats, Rappi o PedidosYa</b><span>Desde Más canales de venta, cuando quieras.</span></div></li>`}
            <li><span class="n-icon"><i data-lucide="chart-column" class="icon icon-sm"></i></span><div><b>Cada pedido pagado es una venta</b><span>La ves en Resumen de ventas, separada por canal.</span></div></li>
          </ul>
          <div class="btn-row mt-24">
            <button class="btn btn-primary" data-action="sound"><i data-lucide="volume-2" class="icon icon-sm"></i>Probar sonido</button>
            <button class="btn btn-secondary" data-action="to-manage">Ver configuración</button>
            <button class="btn btn-ghost" data-action="outside" data-label="Mis pedidos (etapa 2 del prototipo)">Ir a Mis pedidos</button>
          </div>
        </section>
        <aside class="panel status-card">
          <h3>Estado ahora</h3>
          <div class="status-line">${statusBadge(st)}</div>
          <p>${st.sub}.</p>
          <div class="divider"></div>
          <h3>Horario de pedidos</h3>
          <p class="muted-2">${hoursSummary(S.data)}</p>
          <div class="divider"></div>
          <p class="field-help">Pausar o reabrir la recepción: desde el estado en el encabezado, en cualquier pantalla.</p>
        </aside>
      </div>`;
  }

  // ───────── Modal ─────────
  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    const f = [...$('#modal').querySelectorAll('button:not([disabled]), input:not([disabled]), [href], select, textarea, [tabindex]:not([tabindex="-1"])')];
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function openModal(html, focusSel) {
    if (!$('#modal').classList.contains('show')) S.lastFocus = document.activeElement;   // al redibujar un modal abierto (pasos), no se pierde el origen del foco
    const m = $('#modal');
    m.innerHTML = `<div class="modal">${html}</div>`;
    m.classList.add('show');
    document.querySelector('.app').setAttribute('inert', '');
    icons();
    const target = (focusSel && m.querySelector(focusSel)) || m.querySelector('input, button.btn-primary, button');
    target && target.focus();
    m.addEventListener('keydown', trapFocus);
  }
  function closeModal(restore = true) {
    const m = $('#modal');
    m.classList.remove('show');
    m.removeEventListener('keydown', trapFocus);
    document.querySelector('.app').removeAttribute('inert');
    setTimeout(() => { m.innerHTML = ''; }, 200);
    if (restore && S.lastFocus && document.contains(S.lastFocus)) S.lastFocus.focus();
  }

  function publishModal() {
    const d = S.data;
    const reviewed = readiness().ok === CORE.length;
    const pending = readiness().review.map(x => SECTIONS.find(s => s.id === x.id).title);
    openModal(`
      <div class="modal-head"><h2 id="modalTitle">Publicar tu tienda online</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body">
        ${reviewed ? '' : `<p>Tu tienda aparecerá en la app amiPASS con esta configuración:</p>
        <ul class="sum">
          <li><span>Horario de pedidos</span><b>${hoursSummary(d)}</b></li>
          <li><span>Entrega</span><b>${summary('entrega')}</b></li>
          <li><span>Productos online</span><b class="num">${d.products.size}</b></li>
          <li><span>Contacto</span><b class="num">${d.phone}<br>${d.email}</b></li>
        </ul>`}
        ${pending.length ? `<p class="urgent-note"><i data-lucide="eye" class="icon icon-sm"></i>Vas a publicar sin revisar: ${pending.join(', ')}. Quedará registrado así.</p>` : ''}
        ${MARKETS.some(k => S.ch[k] === 'review') ? `<p class="field-help"><i data-lucide="layers" class="icon icon-xs"></i> Otras apps: ${MARKETS.filter(k => S.ch[k] === 'review').map(k => MK[k]).join(' y ')} en revisión. Se activan cuando aprueben tu menú.</p>` : ''}
        <p><b>Términos y condiciones de la tienda online</b></p>
        <div class="terms-read" tabindex="0" role="region" aria-label="Términos y condiciones">
          <b>Lo principal</b>${TERMS_FACTS}
          <p class="muted">Texto legal completo y comisión: pendientes. Los entregan Producto y Legal; este espacio queda reservado para leerlos aquí mismo.</p>
        </div>
        <label class="check" id="termsCheck"><input type="checkbox" id="acceptTerms" data-action="accept-terms"><span><b>Acepto los términos y condiciones</b><small>En nombre de ${STORE.name}.</small></span></label>
      </div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal">Volver</button><button class="btn btn-primary" id="confirmPublish" data-action="do-publish" disabled><i data-lucide="rocket" class="icon icon-sm"></i>Publicar tienda</button></div>`, '#acceptTerms');
  }

  function unpublishModal() {
    openModal(`
      <div class="modal-head"><h2 id="modalTitle">¿Despublicar tu tienda?</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body"><p>Tu tienda deja de aparecer en la app amiPASS y no recibe pedidos nuevos. Los pedidos en curso siguen hasta que los entregues. Tu configuración queda guardada para volver a publicar.</p><p class="mt-8">Si solo necesitas una pausa por unas horas, usa <b>Pausar</b> en Mis pedidos.</p></div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal">Cancelar</button><button class="btn btn-danger-solid" data-action="do-unpublish">Despublicar</button></div>`, '.modal-foot .btn-secondary');
  }

  // ───────── Toasts y sonido ─────────
  function toast(title, text, kind = 'ok') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<i data-lucide="${kind === 'ok' ? 'circle-check' : 'info'}" class="icon icon-sm"></i><div><b>${title}</b>${text ? `<span>${text}</span>` : ''}</div>`;
    const box = $('#toasts');
    [...box.children].forEach(c => { if (c.querySelector('b') && c.querySelector('b').textContent === title) c.remove(); });
    box.appendChild(el);
    while (box.children.length > 2) box.firstElementChild.remove();
    icons();
    setTimeout(() => { el.style.transition = 'opacity 200ms'; el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, 5000);
  }
  let audioCtx;
  function chime() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [[880, 0], [1175, 0.18]].forEach(([f, t]) => {
        const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, audioCtx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.5);
        o.connect(g).connect(audioCtx.destination); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.55);
      });
    } catch (e) { /* sin audio disponible */ }
    toast('Así suena un pedido nuevo', 'Sonido activado en este equipo.', 'info');
  }

  // ───────── Selector de escenarios ─────────
  function renderDev() {
    const g = (label, key, opts) => `<div class="dev-group"><b>${label}</b><div class="chips">${opts.map(([v, t]) => `<button class="chip" data-action="dev" data-k="${key}" data-v="${v}" aria-pressed="${S[key] === v}">${t}</button>`).join('')}</div></div>`;
    $('#devPanel').innerHTML = `<h3>Escenarios del prototipo</h3><p>Solo para validar. No es parte del diseño.</p>
      ${g('Quién entra', 'role', [['owner', 'Dueño (Lucía)'], ['admin', 'Administrador (Martín)']])}
      ${g('Avance', 'progress', [['nuevo', 'Nueva'], ['medias', 'A medias'], ['listo', 'Lista para publicar'], ['publicada', 'Publicada'], ['migrada', 'Migrada desde Legacy']])}
      ${g('Despacho (tienda lista o publicada)', 'despacho', [['propio', 'Despacho propio'], ['amipass', 'Despacho con amiPASS']])}
      ${g('Otras apps de venta', 'canales', [['ninguno', 'Ninguna'], ['revision', 'Uber Eats en revisión'], ['activos', 'Uber Eats activa y Rappi en revisión']])}
      ${MARKETS.some(k => S.ch[k] === 'review') ? '<div class="dev-group"><button class="btn btn-secondary btn-sm" data-action="mk-approve">Simular aprobación del menú</button></div>' : ''}
      ${g('Cobertura del despacho', 'coverage', [['comunas', 'Comunas con precio'], ['radio', 'Radio con tramos']])}
      ${g('Catálogo', 'catalog', [['con', 'Con productos'], ['vacio', 'Vacío']])}
      ${g('Ubicación del local', 'location', [['con', 'Marcada'], ['sin', 'Sin marcar']])}
      ${g('Plan del local', 'plan', [['PRO', 'Pro'], ['STANDAR', 'Standard'], ['BASIC', 'Básico (sin tienda online)']])}
      ${g('Hora simulada', 'clock', [['real', 'Ahora'], ['10', 'Martes 10:00'], ['13', 'Martes 13:00']])}`;
  }

  // ───────── Render principal ─────────
  function icons() { if (window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } }); }

  function syncSidebar() {
    const sb = $('#sidebar');
    const hidden = !hasFixedSidebar() && !sb.classList.contains('open');
    if (hidden) sb.setAttribute('inert', ''); else sb.removeAttribute('inert');
  }

  function render(opts = {}) {
    const ae = opts.keepFocus ? document.activeElement : null;
    const ds = ae && ae.dataset ? ae.dataset : null;
    const focusSel = ds && ds.action ? `[data-action="${ds.action}"]${ds.k ? `[data-k="${ds.k}"]` : ''}${ds.i !== undefined ? `[data-i="${ds.i}"]` : ''}${ds.id ? `[data-id="${ds.id}"]` : ''}${ds.m ? `[data-m="${ds.m}"]` : ''}${ds.cat ? `[data-cat="${ds.cat}"]` : ''}` : null;
    const caret = ae && 'selectionStart' in ae ? ae.selectionStart : null;

    renderNav();
    $('#view').innerHTML = S.view === 'inicio' ? renderHome() : renderStore();
    document.body.classList.toggle('in-section', isMobile() && S.mobileSection);
    renderPublishBar();
    renderDev();
    syncSidebar();
    syncChannels();
    if (window.Shell) { window.__storePublished = S.published; window.__schedule = scheduleStatus(); window.Shell.render(); }
    icons();

    if (focusSel) {
      const el = document.querySelector(focusSel);
      if (el) { el.focus(); if (caret !== null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch (e) { /* sin selección */ } }
    }
    if (opts.justOk) document.querySelectorAll(`.rail-item[data-just="${opts.justOk}"]`).forEach(el => el.classList.add('just-ok'));
  }

  function nextPending(after) {
    const ids = CORE.map(s => s.id);
    const start = ids.indexOf(after);
    for (let k = 1; k <= ids.length; k++) {
      const id = ids[(start + k) % ids.length];
      if (status(id).k !== 'ok') return id;
    }
    return 'terminos';
  }

  function scrollToSection(id) {
    requestAnimationFrame(() => {
      const el = document.getElementById(`sec-${id}`);
      if (!el) return;
      if (isMobile()) window.scrollTo({ top: 0 });
      else el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      const head = el.querySelector('.sec-head');
      head && head.focus({ preventScroll: true });
    });
  }

  function openSection(id) {
    S.open = id;
    if (isMobile()) S.mobileSection = true;
    render();
    scrollToSection(id);
  }

  // ───────── Eventos ─────────
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const a = t.dataset.action;
    const d = D();
    switch (a) {
      case 'go':
        S.view = t.dataset.view; S.mobileSection = false; S.reviewEdit = false; closeMenu(false); render(); window.scrollTo({ top: 0 }); $('#view').focus({ preventScroll: true }); break;
      case 'outside':
        toast(t.dataset.label, 'Fuera del alcance de este prototipo.', 'info'); closeMenu(false); break;
      case 'open-menu': {
        $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); syncSidebar();
        const firstNav = $('#sidebar').querySelector('button'); firstNav && firstNav.focus(); break;
      }
      case 'close-menu': closeMenu(); break;
      case 'dismiss-intro': S.introDismissed = true; render(); break;
      case 'invite-later': S.inviteLater = true; try { localStorage.setItem('amipos-proto-invite-later', '1'); } catch (err) { /* sin almacenamiento */ } render(); { const b = document.querySelector('[data-action="invite-again"]'); b && b.focus(); } break;
      case 'invite-again': S.inviteLater = false; try { localStorage.removeItem('amipos-proto-invite-later'); } catch (err) { /* sin almacenamiento */ } render(); { const b = document.querySelector('[data-action="invite-later"]'); b && b.focus(); } break;
      case 'open': {
        const id = t.dataset.id;
        if (S.published) { S.editing = S.editing === id ? null : id; S.draft = S.editing ? cloneData(S.data) : null; render(); break; }
        if (ownerReview()) { S.reviewEdit = true; S.draft = cloneData(S.data); openSection(id); break; }
        if (isMobile()) { openSection(id); break; }
        S.open = S.open === id ? null : id; render(); if (S.open) scrollToSection(id); break;
      }
      case 'review-change': S.reviewEdit = true; S.draft = cloneData(S.data); openSection(t.dataset.id); break;
      case 'back-review': S.reviewEdit = false; S.draft = null; S.mobileSection = false; render(); window.scrollTo({ top: 0 }); toast('Cambios descartados', 'El resumen quedó como estaba.', 'info'); break;
      case 'mobile-back': S.mobileSection = false; render(); window.scrollTo({ top: 0 }); break;
      case 'confirm': {
        const id = t.dataset.id;
        if (check(id, D())) break;
        const title = SECTIONS.find(s => s.id === id).title;
        if (S.reviewEdit) {
          S.data = S.draft; S.draft = null;
          S.confirmed[id] = { by: me(), at: stamp() };
          S.reviewEdit = false; S.mobileSection = false; render(); window.scrollTo({ top: 0 }); toast(`${title}: guardado`, `Confirmado por ${me()}.`, 'ok'); break;
        }
        S.confirmed[id] = { by: me(), at: stamp() };
        if (isMobile()) toast(`${title}: listo`, null, 'ok');
        if (ownerReview()) { S.mobileSection = false; render(); window.scrollTo({ top: 0 }); break; }
        const next = nextPending(id);
        S.open = next;
        render({ justOk: id });
        scrollToSection(next);
        break;
      }
      case 'edit': S.editing = S.editing === t.dataset.id ? null : t.dataset.id; S.draft = S.editing ? cloneData(S.data) : null; render(); break;
      case 'cancel-edit': S.editing = null; S.draft = null; render(); break;
      case 'goto-sec': {
        const id = t.dataset.id;
        if (S.published) { S.editing = id; S.draft = cloneData(S.data); render(); scrollToSection(id); break; }
        openSection(id); break;
      }
      case 'back-review-keep': S.reviewEdit = false; S.draft = null; S.mobileSection = false; render(); window.scrollTo({ top: 0 }); break;
      case 'mk-connect': S.mk = { ch: t.dataset.ch, step: 1, account: null }; mkModal(); break;
      case 'mk-next': S.mk.step = 2; mkModal(); break;
      case 'mk-back': S.mk.step = 1; mkModal(); break;
      case 'mk-send': { const k = S.mk.ch; S.ch[k] = 'review'; S.mk = null; closeModal(false); render(); toast(`Enviamos tu menú a ${MK[k]}`, 'Te avisamos cuando lo apruebe. Mientras, todo sigue llegando desde amiPASS.'); const b = document.querySelector(`[data-action="mk-drop"][data-ch="${k}"]`); b && b.focus(); break; }
      case 'mk-drop': mkDropModal(t.dataset.ch); break;
      case 'mk-drop-do': { const k = t.dataset.ch; const was = S.ch[k]; S.ch[k] = 'off'; closeModal(false); render(); toast(was === 'review' ? `Cancelamos la solicitud a ${MK[k]}` : `${MK[k]} desconectada`, null, 'info'); const b = document.querySelector(`[data-action="mk-connect"][data-ch="${k}"]`); b && b.focus(); break; }
      case 'mk-pause': window.Shell.open(t.dataset.ch); break;
      case 'mk-approve': MARKETS.forEach(k => { if (S.ch[k] === 'review') S.ch[k] = 'on'; }); render(); toast('Menú aprobado', 'Las apps en revisión quedaron activas.'); break;
      case 'save-edit': S.confirmed[t.dataset.id] = { by: me(), at: stamp(), edited: true }; S.data = S.draft; S.editing = null; S.draft = null; render(); toast('Cambios guardados', 'Ya se ven en la app amiPASS.'); break;
      case 'pickup-only': D().delivery = false; D().amipassDelivery = false; D().pickup = true; render(); toast('Solo retiro en el local', 'Puedes sumar el despacho cuando marques la ubicación.', 'info'); break;
      case 'preset': d.hours = PRESETS[t.dataset.p].days.map(x => ({ ...x })); render(); break;
      case 'prep': d.prep = +t.dataset.m; render({ keepFocus: true }); break;
      case 'zone-add': {
        const v = $('#zonePick') && $('#zonePick').value;
        if (v) { d.zones.push({ comuna: v, cost: '' }); render(); const inp = document.querySelector(`[data-action="zone-cost"][data-i="${d.zones.length - 1}"]`); inp && inp.focus(); }
        break;
      }
      case 'zone-del': d.zones.splice(+t.dataset.i, 1); render(); break;
      case 'band-add': {
        d.bands.push({ km: '', cost: '' }); render();
        const nb = document.querySelector(`[data-action="band"][data-i="${d.bands.length - 1}"][data-k="km"]`); nb && nb.focus(); break;
      }
      case 'band-del': d.bands.splice(+t.dataset.i, 1); render(); break;
      case 'cat-all': {
        const on = t.dataset.on === '1';
        visibleProducts().filter(p => p.cat === t.dataset.cat).forEach(p => on ? d.products.add(p.id) : d.products.delete(p.id));
        render({ keepFocus: true }); break;
      }
      case 'prod-clear': S.prodQuery = ''; render(); break;
      case 'publish': {
        const p = publishState();
        if (!p.can) { if (p.target) { if (ownerReview()) { S.reviewEdit = true; S.draft = cloneData(S.data); } openSection(p.target); } break; }
        publishModal(); break;
      }
      case 'do-publish':
        SECTIONS.forEach(s => { if (!S.confirmed[s.id]) S.confirmed[s.id] = { by: me(), at: stamp(), unreviewed: s.id !== 'terminos' }; });
        S.published = true; S.justPublished = true; S.open = null; S.reviewEdit = false; S.mobileSection = false;
        closeModal(false); render(); window.scrollTo({ top: 0 });
        $('#doneTitle') && $('#doneTitle').focus();
        toast('Tu tienda está publicada', 'Ya aparece en la app amiPASS.'); break;
      case 'close-modal': closeModal(); break;
      case 'to-manage': S.justPublished = false; render(); window.scrollTo({ top: 0 }); break;
      case 'sound': chime(); break;
      case 'unpublish': unpublishModal(); break;
      case 'do-unpublish':
        S.published = false; S.migrated = false; S.justPublished = false; S.editing = null; S.progress = 'listo'; closeModal(false); render();
        toast('Tu tienda ya no está publicada', 'Tu configuración quedó guardada.', 'info'); break;
      case 'toggle-dev':
        S.devOpen = !S.devOpen; $('#devPanel').classList.toggle('show', S.devOpen); t.setAttribute('aria-expanded', S.devOpen); break;
      case 'dev': {
        const k = t.dataset.k;
        S[k] = t.dataset.v;
        if (k === 'progress' || k === 'catalog' || k === 'despacho' || k === 'canales') applyScenario();
        if (k === 'progress' && S.progress === 'nuevo') S.introDismissed = false;
        S.reviewEdit = false;
        render(); break;
      }
      default: break;
    }
  });

  document.addEventListener('change', e => {
    const t = e.target;
    const a = t.dataset.action;
    const d = D();
    if (a === 'hmode') {
      d.always = t.value === 'always';
      d.sameHours = t.value === 'same';
      if (t.value === 'custom') d.hours = (d.hours || STORE_HOURS).map(x => ({ ...x }));
      render({ keepFocus: true });
    } else if (a === 'day-open') { d.hours[+t.dataset.i].open = t.checked; render({ keepFocus: true }); }
    else if (a === 'day-time') { d.hours[+t.dataset.i][t.dataset.k] = t.value; render({ keepFocus: true }); }
    else if (a === 'mk-acc') { S.mk.account = t.value; mkModal(); const r = document.querySelector(`input[name="mkAcc"][value="${t.value}"]`); r && r.focus(); }
    else if (a === 'toggle') {
      d[t.dataset.k] = t.checked;
      if (t.checked && t.dataset.k === 'delivery') d.amipassDelivery = false;
      if (t.checked && t.dataset.k === 'amipassDelivery') d.delivery = false;
      if (t.dataset.k === 'delivery' && t.checked) {
        if (!d.zones.length) d.zones = [{ comuna: STORE.comuna, cost: '' }];
        if (!d.bands.length) d.bands = [{ km: '3', cost: '' }];
      }
      render({ keepFocus: true });
    }
    else if (a === 'prod') { t.checked ? d.products.add(t.dataset.id) : d.products.delete(t.dataset.id); render({ keepFocus: true }); }
    else if (a === 'prod-cat') { S.prodCat = t.value; render({ keepFocus: true }); }
    else if (a === 'accept-terms') { $('#confirmPublish').disabled = !t.checked; t.closest('.check').classList.toggle('is-on', t.checked); }
  });

  let softTimer;
  function renderSoft() { clearTimeout(softTimer); softTimer = setTimeout(() => render({ keepFocus: true }), 250); }

  document.addEventListener('input', e => {
    const t = e.target;
    const a = t.dataset.action;
    const d = D();
    if (a === 'field') { d[t.dataset.k] = t.dataset.k === 'minOrder' ? t.value.replace(/\D/g, '') : t.value; renderSoft(); }
    else if (a === 'zone-cost') { d.zones[+t.dataset.i].cost = t.value.replace(/\D/g, ''); renderSoft(); }
    else if (a === 'band') { d.bands[+t.dataset.i][t.dataset.k] = t.value.replace(t.dataset.k === 'km' ? /[^\d.,]/g : /\D/g, ''); renderSoft(); }
    else if (a === 'prod-q') { S.prodQuery = t.value; renderSoft(); }
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if ($('#modal').classList.contains('show')) closeModal();
    else if ($('#sidebar').classList.contains('open')) closeMenu();
    else if (S.devOpen) { S.devOpen = false; $('#devPanel').classList.remove('show'); $('#devFab').setAttribute('aria-expanded', 'false'); $('#devFab').focus(); }
  });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

  function closeMenu(restore = true) {
    const wasOpen = $('#sidebar').classList.contains('open');
    $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show');
    syncSidebar();
    if (wasOpen && restore) { const tg = document.querySelector('.menu-toggle'); tg && tg.focus(); }
  }
  function cloneData(d) { return { ...d, hours: d.hours.map(h => ({ ...h })), zones: d.zones.map(z => ({ ...z })), bands: d.bands.map(b => ({ ...b })), products: new Set(d.products) }; }

  let lastMobile = isMobile(), lastRail = hasRail();
  window.addEventListener('resize', () => {
    syncSidebar();
    if (isMobile() !== lastMobile || hasRail() !== lastRail) { lastMobile = isMobile(); lastRail = hasRail(); S.mobileSection = false; render(); }
  });

  window.__rerender = () => render();

  // Arranque: la URL puede fijar un escenario
  const q = new URLSearchParams(location.search);
  ['role', 'progress', 'coverage', 'despacho', 'canales', 'catalog', 'location', 'clock', 'view'].forEach(k => { if (q.get(k)) S[k] = q.get(k); });
  if (q.get('plan')) S.plan = { pro: 'PRO', standar: 'STANDAR', basic: 'BASIC' }[q.get('plan')] || 'PRO';
  if (S.plan === 'BASIC') S.view = 'inicio';
  applyScenario();
  if (q.get('open')) { S.open = q.get('open'); if (S.role === 'owner' && readiness().ok === CORE.length) S.reviewEdit = true; }
  if (q.get('section') && isMobile()) { S.open = q.get('section'); S.mobileSection = true; }
  render();
})();
