/* Mis pedidos · amiPOS Global — prototipo etapa 2.
   Bandeja única multicanal (amiPASS en release 1; Uber Eats, Rappi y PedidosYa como escenario futuro rotulado).
   Front-only: datos de ejemplo en memoria; los plazos corren con el reloj real.
   URL: ?channels=amipass (por defecto multicanal)&layout=columns&alert=modal&load=punta&pause=manual|auto|canal&despacho=propio|amipass&view=inicio|cobrar|pedidos&tab=historial&simulate=1 */

(() => {
  'use strict';

  const $ = s => document.querySelector(s);
  const CH = window.Shell.CHANNELS;
  const RULES = window.Shell.RULES;
  // Plazo de respuesta por canal (min), desde las reglas comunes de shell.js. PedidosYa: llega aceptado (ilustrativo)
  const WINDOW_MIN = Object.fromEntries(Object.keys(CH).filter(k => CH[k].respond).map(k => [k, CH[k].respond]));
  const STORE = 'Sanguchería El Roble';
  const PREP_CHOICES = [15, 30, 45, 60, 75, 90];
  const TABS = [
    { id: 'nuevo', label: 'Nuevos' },
    { id: 'preparacion', label: 'En preparación', short: 'Preparando' },
    { id: 'listo', label: 'Listos' },
    { id: 'camino', label: 'En camino' },
    { id: 'historial', label: 'Historial' },
  ];
  const REJECT_REASONS = ['Sin stock de un producto', 'Cocina saturada', 'Estamos por cerrar', 'Dirección fuera de cobertura', 'Otro motivo'];
  const CANCEL_REASONS = ['Sin stock de un producto', 'Problema en cocina', 'El Cliente final lo pidió', 'Dirección fuera de cobertura', 'Otro motivo'];

  // ───────── Utilidades ─────────
  const money = v => '$' + Math.round(v).toLocaleString('es-CL');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const hhmm = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
  const ago = ms => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? 'recién' : `hace ${m} min`; };
  const isMobile = () => window.matchMedia('(max-width: 767px)').matches;
  const wideDetail = () => window.matchMedia('(min-width: 1180px)').matches;
  const hasFixedSidebar = () => window.matchMedia('(min-width: 1367px)').matches;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ───────── Catálogo y plantillas de pedidos ─────────
  const P = {
    burger: { name: 'Hamburguesa El Roble', unit: 8490, base: ['Carne: Angus (+$2.000)', 'Queso: cheddar'] },
    churrasco: { name: 'Churrasco italiano', unit: 6990, base: ['Pan: frica'] },
    barros: { name: 'Barros Luco', unit: 7490, base: ['Pan: marraqueta'] },
    lomito: { name: 'Lomito palta', unit: 7590, base: ['Pan: frica'] },
    completo: { name: 'Completo italiano', unit: 2990, base: [] },
    papasM: { name: 'Papas fritas medianas', unit: 2990, base: [] },
    bebida: { name: 'Bebida lata 350 ml', unit: 1490, base: ['Sabor: Coca-Cola Zero'] },
    jugo: { name: 'Jugo natural 500 ml', unit: 2490, base: ['Sabor: frambuesa'] },
    cafe: { name: 'Café americano', unit: 1890, base: [] },
    kuchen: { name: 'Kuchen de manzana', unit: 2590, base: [] },
  };
  const it = (k, q = 1, extras = [], note = '') => ({ ...P[k], q, extras, note });
  const ADDR = [
    { street: 'Av. Grecia 2150', unit: 'Depto 504, Torre B', comuna: 'Ñuñoa', note: 'El timbre no funciona: llamar al llegar.', fee: 1500 },
    { street: 'Los Leones 1385', unit: 'Casa 3', comuna: 'Providencia', note: '', fee: 2000 },
    { street: 'Pedro de Valdivia 3420', unit: 'Depto 1102', comuna: 'Ñuñoa', note: 'Dejar en conserjería.', fee: 1500 },
  ];
  const NAMES = ['Camila Rojas', 'Diego Fuentes', 'Javiera Soto', 'Matías Pérez', 'Valentina Díaz', 'Tomás Muñoz', 'Fernanda Silva', 'Ignacio Vera', 'Catalina Reyes', 'Benjamín Castro', 'Antonia Lagos', 'Sebastián Rivas', 'Josefa Morales', 'Martina Herrera'];
  let seq = 1040;
  let nameIx = 0;

  function makeOrder({ ch = 'amipass', type = 'retiro', state = 'nuevo', mins = 1, items, prep = 30, extra = {} }) {
    const now = Date.now();
    const createdAt = now - mins * 60000;
    const prefix = { amipass: 'A', uber: 'U', rappi: 'R', pedidosya: 'P' }[ch];
    seq += 1;
    const o = {
      id: `o${seq}`, code: `${prefix}-${seq}`, ch, type, state,
      customer: { name: NAMES[nameIx++ % NAMES.length], phone: `+56 9 ${5000 + (seq * 37) % 4999} ${1000 + (seq * 53) % 8999}` },
      items, prep,
      createdAt,
      deadline: WINDOW_MIN[ch] ? createdAt + WINDOW_MIN[ch] * 60000 : null,
      txCode: `${100 + (seq * 7) % 899} ${100 + (seq * 13) % 899}`,
      address: (type === 'propio' || type === 'repartidor') ? ADDR[seq % ADDR.length] : null,
      payment: ch === 'amipass' ? (seq % 2 ? 'amiPASS · Bolsillo empresa' : 'amiPASS · Bolsillo propio') : `Pagado en ${CH[ch].name}`,
      discount: 0,
      history: [{ at: createdAt, text: 'Recibido' }],
      ...extra,
    };
    o.fee = o.address ? o.address.fee : 0;
    return o;
  }
  const subtotal = o => o.items.reduce((s, i) => s + i.q * (i.unit + i.extras.reduce((a, e) => a + e[1], 0)), 0);
  const total = o => subtotal(o) + o.fee - o.discount;
  const units = o => o.items.reduce((s, i) => s + i.q, 0);

  // Despacho del local: propio o con amiPASS (repartidor que pide amiPASS al aceptar)
  const DESP = () => S.despacho === 'amipass' ? 'repartidor' : 'propio';
  const COURIERS = ['Pablo R.', 'Andrea M.', 'Luis C.', 'Carla V.'];
  function courierFor(o, st, minsAway = 8) { o.courier = { st, name: COURIERS[(+o.id.slice(1)) % COURIERS.length], eta: Date.now() + minsAway * 60000 }; return o; }

  function seed() {
    seq = 1040; nameIx = 0;
    const now = Date.now();
    const list = [];
    const add = o => { list.push(o); return o; };
    const accept = (o, minsAgo, prep) => { o.state = 'preparacion'; o.prep = prep; o.acceptedAt = now - minsAgo * 60000; o.deadline = null; o.history.push({ at: o.acceptedAt, text: `Aceptado · ${prep} min` }); return o; };
    const ready = (o, minsAgo) => { o.state = 'listo'; o.readyAt = now - minsAgo * 60000; o.history.push({ at: o.readyAt, text: 'Listo' }); return o; };
    const go = (o, minsAgo) => { o.state = 'camino'; o.dispatchedAt = now - minsAgo * 60000; o.history.push({ at: o.dispatchedAt, text: 'Salió a despacho' }); return o; };
    const done = (o, minsAgo, text = 'Entregado') => { o.state = 'entregado'; o.doneAt = now - minsAgo * 60000; o.history.push({ at: o.doneAt, text }); return o; };
    const cancel = (o, minsAgo, by, reason) => { o.state = 'cancelado'; o.deadline = null; o.cancel = { by, reason, at: now - minsAgo * 60000 }; o.history.push({ at: o.cancel.at, text: `Cancelado: ${reason}` }); return o; };

    add(makeOrder({ ch: 'amipass', type: 'retiro', mins: 2.6, items: [it('burger', 1, [['Extra tocino', 1000]], 'Sin cebolla, por favor'), it('bebida')] }));
    add(makeOrder({ ch: 'amipass', type: DESP(), mins: 10.2, items: [it('completo', 2, [], 'Uno sin mayo'), it('papasM')] }));
    add(accept(makeOrder({ ch: 'amipass', type: 'retiro', mins: 12, items: [it('churrasco', 1, [['Extra palta', 800]]), it('jugo')] }), 8, 30));
    add(ready(accept(makeOrder({ ch: 'amipass', type: 'retiro', mins: 34, items: [it('barros'), it('cafe')] }), 31, 30), 5));
    add(go(ready(accept(makeOrder({ ch: 'amipass', type: DESP(), mins: 50, items: [it('lomito'), it('kuchen')] }), 47, 30), 20), 9));

    list.forEach(o => { if (o.type === 'repartidor' && o.state === 'preparacion') courierFor(o, 'asignado', 7); if (o.type === 'repartidor' && o.state === 'camino') courierFor(o, 'retirado'); });
    if (S.load === 'punta') {
      add(makeOrder({ ch: 'amipass', type: 'retiro', mins: 13.4, items: [it('churrasco', 2, [], 'Uno sin tomate'), it('bebida', 2)] }));
      add(makeOrder({ ch: 'amipass', type: DESP(), mins: 0.5, items: [it('burger', 1, [['Extra tocino', 1000], ['Extra queso', 700]]), it('papasM')] }));
      add(accept(makeOrder({ ch: 'amipass', type: DESP(), mins: 9, items: [it('completo', 3), it('bebida', 3)] }), 6, 30));
      add(accept(makeOrder({ ch: 'amipass', type: 'retiro', mins: 22, items: [it('lomito', 2)] }), 20, 45));
      add(ready(accept(makeOrder({ ch: 'amipass', type: DESP(), mins: 40, items: [it('barros', 2), it('jugo', 2)] }), 37, 30), 3));
      add(go(ready(accept(makeOrder({ ch: 'amipass', type: DESP(), mins: 45, items: [it('churrasco')] }), 43, 30), 12), 4));
    }
    if (S.multi) {
      add(makeOrder({ ch: 'rappi', type: 'canal', mins: 1.3, items: [it('burger'), it('bebida')] }));
      add(makeOrder({ ch: 'uber', type: 'canal', mins: 3, items: [it('completo', 2), it('papasM', 2)] }));
      const py = add(accept(makeOrder({ ch: 'pedidosya', type: 'canal', mins: 6, items: [it('churrasco', 1, [['Extra palta', 800]])] }), 6, 30));
      py.autoAccepted = true; py.history[1].text = 'Llegó aceptado · 30 min';
      add(ready(accept(makeOrder({ ch: 'rappi', type: 'canal', mins: 28, items: [it('lomito'), it('cafe')] }), 27, 30), 2));
    }
    if (S.despacho === 'amipass') {
      const r = add(ready(accept(makeOrder({ ch: 'amipass', type: 'repartidor', mins: 36, items: [it('churrasco'), it('bebida')] }), 33, 30), 1));
      courierFor(r, 'llego', 0);
    }
    list.forEach(o => { if (o.type === 'repartidor' && !o.courier && o.state !== 'nuevo') courierFor(o, o.state === 'preparacion' ? 'asignado' : o.state === 'listo' ? 'llego' : 'retirado', 5); });
    // Historial de hoy
    add(done(ready(accept(makeOrder({ ch: 'amipass', type: 'retiro', mins: 150, items: [it('barros'), it('bebida')] }), 148, 30), 120), 110, 'Entregado al Cliente final'));
    add(cancel(makeOrder({ ch: 'amipass', type: DESP(), mins: 130, items: [it('completo', 2)] }), 115, 'Sistema', 'No respondido a tiempo'));
    add(cancel(makeOrder({ ch: 'amipass', type: 'retiro', mins: 95, items: [it('kuchen', 2)] }), 93, 'Lucía', 'Sin stock de un producto'));
    add(done(go(ready(accept(makeOrder({ ch: 'amipass', type: DESP(), mins: 90, items: [it('churrasco'), it('jugo')] }), 88, 30), 60), 55), 40));
    add(done(ready(accept(makeOrder({ ch: 'amipass', type: 'retiro', mins: 70, items: [it('cafe', 2), it('kuchen')] }), 69, 15), 55), 50, 'Entregado al Cliente final'));
    if (S.despacho === 'amipass') add(cancel(makeOrder({ ch: 'amipass', type: 'repartidor', mins: 80, items: [it('lomito', 2)] }), 76, 'Sistema', 'No encontramos repartidor'));
    return list;
  }

  // ───────── Estado ─────────
  const q = new URLSearchParams(location.search);
  const S = {
    view: q.get('view') || 'pedidos',
    tab: q.get('tab') || 'nuevo',
    layout: q.get('layout') === 'columns' ? 'columns' : 'tabs',
    alert: q.get('alert') === 'modal' ? 'modal' : 'banner',
    load: q.get('load') === 'punta' ? 'punta' : 'tranquilo',
    multi: q.get('channels') !== 'amipass',   // multicanal por defecto; ?channels=amipass muestra solo la app amiPASS
    despacho: q.get('despacho') === 'amipass' ? 'amipass' : 'propio',   // tipo de despacho que eligió el local en Activación
    chFilter: 'todos',
    query: '',
    histDate: 'hoy', histState: 'todos', histCh: 'todos',
    selected: q.get('order') || null,
    prepOpen: null,
    defaultPrep: 30,
    streak: 0,
    expiredToday: 1,
    lastChime: Date.now(),
    orders: [],
    devOpen: false,
    lastFocus: null,
    modalKind: null,
  };
  S.orders = seed();

  const visible = o => S.multi || o.ch === 'amipass';
  const byFilter = o => visible(o) && (S.chFilter === 'todos' || o.ch === S.chFilter) && (!S.query.trim() || `${o.code} ${o.customer.name} ${o.txCode}`.toLowerCase().includes(S.query.trim().toLowerCase().replace(/^#/, '')));
  const inState = st => S.orders.filter(o => o.state === st && byFilter(o));
  const newOrders = () => S.orders.filter(o => o.state === 'nuevo' && visible(o)).sort((a, b) => a.deadline - b.deadline);
  const find = id => S.orders.find(o => o.id === id);

  // ───────── Piezas ─────────
  const chChip = ch => `<span class="ch-chip ch-${ch}"><span class="ch-mark" aria-hidden="true">${CH[ch].short}</span>${CH[ch].name}</span>`;
  const FUL = {
    retiro: { icon: 'store', label: 'Retiro en el local' },
    propio: { icon: 'bike', label: 'Despacho propio' },
    repartidor: { icon: 'truck', label: 'Despacho con amiPASS' },
    canal: { icon: 'package-check', label: 'Repartidor del canal' },
  };
  const fulLabel = o => o.type === 'canal' ? `Repartidor de ${CH[o.ch].name}` : FUL[o.type].label;
  const STATE_LABEL = { nuevo: 'Nuevo', preparacion: 'En preparación', listo: 'Listo', camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado', noretirado: 'No retirado' };
  // Lo que ve el Cliente final en su app (mismo vocabulario para todos los canales)
  const customerState = o => ({ nuevo: 'Por confirmar', preparacion: 'En preparación', listo: o.type === 'retiro' ? 'Listo para retiro' : 'En preparación', camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado', noretirado: 'No retirado' }[o.state]);
  const customerNote = o => o.state === 'nuevo' ? 'Ya pagó y está esperando tu respuesta.'
    : o.state === 'listo' && o.type !== 'retiro' ? 'Ve «En camino» cuando el pedido sale de tu local.'
    : o.state === 'cancelado' ? `Recibe el motivo. ${RULES.refundText(o.ch)}` : '';
  const customerBlock = o => `<div class="d-block cf-block"><span class="d-label">Lo que ve el Cliente final${S.multi ? ` en ${o.ch === 'amipass' ? 'la app amiPASS' : CH[o.ch].name}` : ''}</span><p><span class="cf-state">${customerState(o)}</span>${customerNote(o) ? ` <span class="field-help">${customerNote(o)}</span>` : ''}</p></div>`;
  const ost = o => `<span class="ost ost-${o.state}">${STATE_LABEL[o.state]}</span>`;

  // Escala común a todos los canales: la barra muestra los últimos 5 minutos; el tono depende de minutos absolutos
  const SCALE_MS = 5 * 60000;
  function deadlineInfo(o) {
    const left = o.deadline - Date.now();
    const pct = Math.max(0, Math.min(100, (left / SCALE_MS) * 100));
    const cls = left <= 2 * 60000 ? 'crit' : left <= 5 * 60000 ? 'warn' : '';
    return { left, pct, cls };
  }
  function deadlineBar(o) {
    const d = deadlineInfo(o);
    return `<div class="deadline ${d.cls}" data-deadline="${o.id}" ${d.left > SCALE_MS ? 'hidden' : ''}>
      <div class="deadline-bar" aria-hidden="true"><i style="width:${d.pct}%"></i></div>
    </div>`;
  }
  function deadlineClock(o) {
    const d = deadlineInfo(o);
    return `<span class="clock ${d.cls}" data-clock="${o.id}"><span class="clock-t num" data-t>${mmss(d.left)}</span><span class="clock-l">para responder</span></span>`;
  }

  function courierText(o) {
    const c = o.courier; if (!c) return '';
    if (c.st === 'buscando') return 'Buscando repartidor…';
    if (c.st === 'asignado') { const m = Math.max(1, Math.ceil((c.eta - Date.now()) / 60000)); return `${c.name} llega en ${m} min`; }
    if (c.st === 'llego') return `${c.name} está en tu local`;
    return `Lo lleva ${c.name}`;
  }

  function lateClass(o) {
    return o.state === 'preparacion' && o.acceptedAt + o.prep * 60000 < Date.now() ? 'late' : '';
  }
  function whenText(o) {
    if (o.state === 'nuevo') return `Recibido ${hhmm(o.createdAt)}`;
    if (o.state === 'preparacion') {
      const left = o.acceptedAt + o.prep * 60000 - Date.now();
      return left > 0 ? `Listo en ${Math.ceil(left / 60000)} min` : `Atrasado ${Math.ceil(-left / 60000)} min`;
    }
    if (o.state === 'listo') return `Listo ${ago(o.readyAt)}`;
    if (o.state === 'camino') return o.type === 'repartidor' ? `Con el repartidor ${ago(o.dispatchedAt)}` : `En camino ${ago(o.dispatchedAt)}`;
    if (o.state === 'entregado') return `Entregado ${hhmm(o.doneAt)}`;
    if (o.state === 'noretirado') return `No retirado · cierre ${hhmm(o.closedAt)}`;
    return `Cancelado ${hhmm(o.cancel.at)}`;
  }

  function primaryAction(o, size = '') {
    const sm = size ? ` ${size}` : '';
    if (o.state === 'nuevo') {
      return `<div class="accept-group"><button class="btn btn-primary${sm}" data-action="accept" data-id="${o.id}" data-prep="${S.defaultPrep}"><i data-lucide="check" class="icon icon-sm"></i>Aceptar · ${S.defaultPrep} min</button><button class="btn btn-primary btn-more${sm}" data-action="prep-open" data-id="${o.id}" aria-expanded="${S.prepOpen === o.id}" aria-label="Elegir otro tiempo de preparación para ${o.code}"><i data-lucide="chevron-down" class="icon icon-sm"></i></button></div>
        <button class="btn btn-ghost btn-reject${sm}" data-action="reject" data-id="${o.id}">Rechazar</button>`;
    }
    if (o.state === 'preparacion') return `<button class="btn btn-primary${sm}" data-action="ready" data-id="${o.id}"><i data-lucide="bell" class="icon icon-sm"></i>Marcar listo</button>`;
    if (o.state === 'listo') {
      if (o.type === 'retiro') return `<button class="btn btn-primary${sm}" data-action="deliver" data-id="${o.id}"><i data-lucide="hand-platter" class="icon icon-sm"></i>Entregado al Cliente final</button>`;
      if (o.type === 'repartidor') return `<button class="btn btn-primary${sm}" data-action="deliver" data-id="${o.id}" ${o.courier && o.courier.st !== 'llego' ? 'disabled title="Se activa cuando el repartidor llega a tu local"' : ''}><i data-lucide="package-check" class="icon icon-sm"></i>Entregado al repartidor</button>`;
      if (o.type === 'propio') return `<button class="btn btn-primary${sm}" data-action="dispatch" data-id="${o.id}"><i data-lucide="bike" class="icon icon-sm"></i>Salió a despacho</button>`;
      return `<button class="btn btn-primary${sm}" data-action="deliver" data-id="${o.id}"><i data-lucide="package-check" class="icon icon-sm"></i>Entregado al repartidor</button>`;
    }
    if (o.state === 'camino' && o.type === 'repartidor') return '';
    if (o.state === 'camino') return `<button class="btn btn-primary${sm}" data-action="deliver" data-id="${o.id}"><i data-lucide="circle-check" class="icon icon-sm"></i>Entregado</button>`;
    return '';
  }
  const prepPick = o => S.prepOpen !== o.id ? '' : `<div class="prep-pick" role="group" aria-label="Tiempo de preparación para ${o.code}"><span>Estará listo en</span>${PREP_CHOICES.map(m => `<button class="chip num" data-action="accept" data-id="${o.id}" data-prep="${m}" aria-pressed="${m === S.defaultPrep}">${m} min</button>`).join('')}</div>`;

  function card(o, compact = false) {
    const crit = o.state === 'nuevo' && deadlineInfo(o).cls === 'crit';
    const pickup = o.state === 'listo' && o.type === 'retiro' ? ` · código <b class="num nowrap">${o.txCode}</b>` : '';
    return `<article class="order ${S.selected === o.id ? 'selected' : ''} ${crit ? 'is-crit' : ''}" data-card="${o.id}">
      <button class="order-open" data-action="select" data-id="${o.id}" aria-label="Ver detalle del pedido ${o.code}" aria-current="${S.selected === o.id}">
        <div class="order-top">${chChip(o.ch)}<span class="order-code">#${o.code}</span>${o.autoAccepted ? '<span class="order-auto">Llegó aceptado</span>' : ''}${o.state === 'nuevo' ? deadlineClock(o) : `<span class="order-when ${lateClass(o)}" data-when="${o.id}">${whenText(o)}</span>`}</div>
        <div class="order-who">${esc(o.customer.name)}<span class="sep" aria-hidden="true">·</span><span class="fulfil"><i data-lucide="${FUL[o.type].icon}" class="icon icon-xs"></i>${fulLabel(o)}</span></div>
        <div class="order-meta">${units(o)} ${units(o) === 1 ? 'producto' : 'productos'} · <span class="num">${money(total(o))}</span>${pickup}${o.state === 'nuevo' ? ` · recibido ${hhmm(o.createdAt)}` : ''}${o.courier && ['preparacion', 'listo', 'camino'].includes(o.state) ? ` · <span class="courier-inline">${courierText(o)}</span>` : ''}</div>
        ${o.state === 'nuevo' ? deadlineBar(o) : ''}
      </button>
      ${(() => { let a = primaryAction(o, compact ? 'btn-sm' : ''); if (compact && o.state !== 'nuevo') a = a.replace(/btn btn-primary/g, 'btn btn-secondary'); return a ? `<div class="order-actions">${a}</div>` : ''; })()}
      ${prepPick(o)}
    </article>`;
  }

  function itemsList(o) {
    return `<ul class="items">${o.items.map(i => {
      const extrasTotal = i.extras.reduce((a, e) => a + e[1], 0);
      return `<li class="item-row">
        <span class="item-qty">${i.q}×</span>
        <div><div class="item-name">${i.name}</div>
          ${i.base.length ? `<div class="item-opts">${i.base.join(', ')}</div>` : ''}
          ${i.extras.map(e => `<div class="item-extra">+ ${e[0]} <span class="num">(+${money(e[1])})</span></div>`).join('')}
          ${i.note ? `<div class="item-note"><i data-lucide="message-square-text" class="icon icon-xs"></i>${esc(i.note)}</div>` : ''}
        </div>
        <span class="item-price num">${money(i.q * (i.unit + extrasTotal))}</span>
      </li>`;
    }).join('')}</ul>`;
  }

  function detail(o, asSheet) {
    if (!o) return `<aside class="detail" aria-label="Detalle del pedido"><div class="detail-empty"><i data-lucide="mouse-pointer-click" class="icon"></i><p>Elige un pedido para ver el detalle.</p></div></aside>`;
    const delivery = o.type === 'retiro'
      ? `<span class="d-label">Código de retiro</span><div class="code-big">${o.txCode}</div><p class="field-help">El Cliente final lo muestra en su app amiPASS al retirar.</p>
         ${o.state === 'listo' ? '<p class="field-help mt-8"><b>Si no lo retira hoy:</b> al cierre del horario de pedidos queda como «No retirado». El pago no se devuelve: el Cliente final lo acepta al pagar. <span class="pending-tag">Por definir</span> cómo se ve en tus ventas.</p>' : ''}
         ${o.state === 'noretirado' ? `<p class="field-help mt-8">El Cliente final no lo retiró antes del cierre (${hhmm(o.closedAt)}). El pago no se devuelve.</p>` : ''}`
      : o.type === 'repartidor'
        ? `<span class="d-label">Despacho con amiPASS</span><div class="addr"><b>${o.address.street}, ${o.address.unit}</b><span>${o.address.comuna}</span>${o.address.note ? `<div class="item-note mt-8"><i data-lucide="message-square-text" class="icon icon-xs"></i>${esc(o.address.note)}</div>` : ''}</div>
           ${o.state === 'nuevo' ? '<p class="field-help mt-8">Al aceptar, pedimos un repartidor de amiPASS que retira el pedido en tu local.</p>' : o.courier ? `<div class="courier-box mt-12" role="status"><i data-lucide="${o.courier.st === 'buscando' ? 'loader' : o.courier.st === 'retirado' ? 'navigation' : 'user-round'}" class="icon icon-sm"></i><div><b>${courierText(o)}</b><span>${o.courier.st === 'retirado' ? 'Se marca entregado cuando el repartidor lo confirme.' : o.courier.st === 'llego' ? 'Entrégale el pedido y márcalo como entregado.' : o.courier.st === 'buscando' ? `Si no encontramos repartidor, el pedido se cancela y ${RULES.refundShort(o.ch)}.` : 'Te avisamos cuando llegue a tu local.'}</span></div></div>` : ''}`
      : o.type === 'propio'
        ? `<span class="d-label">Dirección de despacho</span><div class="addr"><b>${o.address.street}, ${o.address.unit}</b><span>${o.address.comuna}</span>${o.address.note ? `<div class="item-note mt-8"><i data-lucide="message-square-text" class="icon icon-xs"></i>${esc(o.address.note)}</div>` : ''}</div>`
        : `<span class="d-label">Entrega</span><p>Lo retira un repartidor de ${CH[o.ch].name}. ${CH[o.ch].future ? '<span class="future-tag">Futuro</span>' : ''}</p>`;
    const cancelable = ['preparacion', 'listo', 'camino'].includes(o.state);
    const actions = primaryAction(o);
    const contact = o.ch === 'amipass' ? `<a class="btn btn-secondary" href="tel:${o.customer.phone.replace(/\s/g, '')}"><i data-lucide="phone" class="icon icon-sm"></i>Llamar</a>` : '';
    return `<aside class="detail" aria-labelledby="dTitle">
      <div class="detail-scroll">
        <div class="detail-head">${chChip(o.ch)}<h2 id="dTitle" tabindex="-1">#${o.code}</h2>${ost(o)}${asSheet ? '<button class="icon-btn" data-action="close-sheet" aria-label="Cerrar detalle"><i data-lucide="x" class="icon icon-sm"></i></button>' : ''}</div>
        <div class="timeline">${o.history.map(h => `<span>${hhmm(h.at)} · ${h.text}</span>`).join('')}</div>
        ${o.state === 'nuevo' ? `<div class="d-block">${deadlineClock(o)}${deadlineBar(o)}<p class="field-help mt-8">${CH[o.ch].name} da ${String(WINDOW_MIN[o.ch]).replace('.', ',')} min para responder${CH[o.ch].proposal ? ' <span class="pending-tag">Propuesta</span>' : ''}. Si no respondes, se cancela solo y ${RULES.refundShort(o.ch)}.</p></div>` : ''}
        ${o.cancel ? `<div class="d-block"><span class="d-label">Motivo de cancelación</span><p><b>${esc(o.cancel.reason)}</b></p><p class="field-help">${o.cancel.by === 'Sistema' ? 'Lo canceló el sistema' : `Lo canceló ${o.cancel.by}`} a las ${hhmm(o.cancel.at)}.</p></div>` : ''}
        ${customerBlock(o)}
        <div class="d-block"><span class="d-label">Cliente final</span><p><b>${esc(o.customer.name)}</b></p><p class="field-help num">${o.ch === 'amipass' ? o.customer.phone : `Contacto a través de ${CH[o.ch].name}`}</p></div>
        <div class="d-block">${delivery}</div>
        <div class="d-block"><span class="d-label">Productos</span>${itemsList(o)}</div>
        <div class="d-block"><div class="money">
          <div><span>Subtotal</span><span class="num">${money(subtotal(o))}</span></div>
          ${o.fee ? `<div><span>Envío${o.type === 'repartidor' ? ' con amiPASS' : ''} (${o.address.comuna})</span><span class="num">${money(o.fee)}</span></div>` : ''}
          <div class="total"><span>Total</span><span class="num">${money(total(o))}</span></div>
          <div><span>Pago</span><span>${o.payment}</span></div>
        </div></div>
      </div>
      <div class="detail-foot">
        ${actions ? `<div class="row">${actions}</div>${prepPick(o)}` : ''}
        <div class="row"><button class="btn btn-secondary" data-action="ticket" data-id="${o.id}"><i data-lucide="printer" class="icon icon-sm"></i>Imprimir comanda</button>${contact}</div>
        ${cancelable ? `<button class="btn-text-danger" data-action="cancel" data-id="${o.id}">Cancelar pedido</button>` : ''}
      </div>
    </aside>`;
  }

  // ───────── Vistas ─────────
  function renderNav() {
    const n = newOrders().length;
    const out = l => `<button class="nav-item" data-action="outside" data-label="${l}">${l}</button>`;
    const nav = (v, label, icon, extra = '') => `<button class="nav-item ${S.view === v ? 'active' : ''}" data-action="go" data-view="${v}" ${S.view === v ? 'aria-current="page"' : ''}>${icon ? `<i data-lucide="${icon}" class="icon icon-sm"></i>` : ''}${label}${extra}</button>`;
    $('#nav').innerHTML = `
      ${nav('inicio', 'Inicio', 'house')}
      <details class="nav-group" open>
        <summary>Impulsa tus ventas<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Promociones')}${out('Fidelización')}
          <a class="nav-item" href="index.html?progress=publicada">Tienda online <span class="nav-tag live">Publicada</span></a>
          ${nav('pedidos', 'Mis pedidos', '', n ? ` <span class="nav-count" aria-label="${n} nuevos">${n}</span>` : '')}
        </div>
      </details>
      <details class="nav-group">
        <summary>Administra tu negocio<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Gestión de caja')}<a class="nav-item" href="productos.html?view=catalogo">Gestión de productos</a><a class="nav-item" href="ventas.html">Resumen de ventas</a></div>
      </details>
      <details class="nav-group">
        <summary>Mi cuenta<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Mis locales')}</div>
      </details>`;
  }

  function renderInicio() {
    const n = newOrders().length;
    const prep = S.orders.filter(o => o.state === 'preparacion' && visible(o)).length;
    return `<div class="page-head"><div><h1 class="page-title">Hola, Lucía</h1><p class="page-sub">Esto es lo que pasa hoy en ${STORE}.</p></div></div>
      <div class="home-grid">
        <section class="panel store-card" aria-labelledby="hPed">
          <div class="store-card-mark"><i data-lucide="shopping-bag" class="icon"></i></div>
          <div><h2 id="hPed">Pedidos online</h2><p class="num">${n} ${n === 1 ? 'nuevo' : 'nuevos'} · ${prep} en preparación</p></div>
          <button class="btn btn-primary" data-action="go" data-view="pedidos">Ver Mis pedidos<i data-lucide="arrow-right" class="icon icon-sm"></i></button>
        </section>
        <div class="placeholder-block"><i data-lucide="layout-dashboard" class="icon"></i>Resumen del día de Inicio (contenido actual, sin cambios en este prototipo)</div>
      </div>`;
  }

  function renderCobrar() {
    return `<div class="page-head"><div><h1 class="page-title">Cobrar</h1><p class="page-sub">Pantalla de referencia para ver cómo conviven los avisos con una venta en curso.</p></div><span class="ref-tag">Pantalla actual, sin cambios</span></div>
      <div class="ref-pos">
        <div class="placeholder-block" style="min-height:280px"><i data-lucide="layout-grid" class="icon"></i>Catálogo y buscador de productos (pantalla actual de Cobrar)</div>
        <section class="panel" aria-labelledby="cartT"><h2 id="cartT" class="sec-title">Venta en curso</h2>
          <div class="cart-line"><span>2× Completo italiano</span><span class="num">$5.980</span></div>
          <div class="cart-line"><span>1× Bebida lata 350 ml</span><span class="num">$1.490</span></div>
          <div class="cart-line"><span>1× Kuchen de manzana</span><span class="num">$2.590</span></div>
          <div class="cart-total"><span>Total</span><span class="num">$10.060</span></div>
          <button class="btn btn-primary btn-block" data-action="outside" data-label="Cobrar">Cobrar $10.060</button>
        </section>
      </div>`;
  }

  function pauseBanner() {
    const info = window.Shell.pauseInfo();
    if (!info) return '';
    if (info.auto) return `<div class="banner banner-warn" role="alert"><i data-lucide="circle-alert" class="icon"></i><div><b>Pausamos tu tienda: llegaron 2 pedidos seguidos sin respuesta.</b><p>No llegan pedidos nuevos. Reábrela cuando puedas atender.</p></div><button class="btn btn-primary btn-sm" data-action="resume" style="margin-left:auto">Reabrir</button></div>`;
    return `<div class="banner banner-info" role="note"><i data-lucide="circle-pause" class="icon"></i><div><b>Tu tienda está pausada ${info.text}.</b><p>${esc(info.reason)}. Los pedidos en curso siguen aquí.</p></div><button class="btn btn-secondary btn-sm" data-action="resume" style="margin-left:auto">Reabrir</button></div>`;
  }

  function emptyFor(tab) {
    const paused = window.Shell.isPaused();
    const m = {
      nuevo: paused ? ['circle-pause', 'No llegan pedidos nuevos', 'Tu tienda está pausada. Cuando la reabras, los pedidos llegan aquí con sonido.'] : ['bell', 'Sin pedidos nuevos', 'Cuando llegue uno, suena y aparece aquí con su plazo para responder.'],
      preparacion: ['chef-hat', 'Nada en preparación', 'Los pedidos que aceptes aparecen aquí.'],
      listo: ['package', 'Nada esperando retiro', 'Cuando marques un pedido como listo, aparece aquí.'],
      camino: ['bike', 'Nada en camino', S.despacho === 'amipass' ? 'Los pedidos que entregues al repartidor aparecen aquí.' : 'Los despachos propios que salgan aparecen aquí.'],
    }[tab];
    return `<div class="inbox-empty"><i data-lucide="${m[0]}" class="icon"></i><h3>${m[1]}</h3><p>${m[2]}</p></div>`;
  }

  function listFor(tab) {
    let list = inState(tab);
    list = tab === 'nuevo' ? list.sort((a, b) => a.deadline - b.deadline) : list.sort((a, b) => a.createdAt - b.createdAt);
    return list;
  }

  function renderHistorial() {
    const rows = S.orders.filter(o => ['entregado', 'cancelado', 'noretirado'].includes(o.state) && visible(o))
      .filter(o => S.histState === 'todos' || o.state === S.histState)
      .filter(o => S.histCh === 'todos' || o.ch === S.histCh)
      .filter(o => !S.query.trim() || `${o.code} ${o.customer.name} ${o.txCode}`.toLowerCase().includes(S.query.trim().toLowerCase().replace(/^#/, '')))
      .sort((a, b) => b.createdAt - a.createdAt);
    const list = S.histDate === 'hoy' ? rows : [];
    return `<div class="hist-filters">
        <select class="select" aria-label="Fecha" data-action="hist" data-k="histDate"><option value="hoy" ${S.histDate === 'hoy' ? 'selected' : ''}>Hoy</option><option value="ayer" ${S.histDate === 'ayer' ? 'selected' : ''}>Ayer</option><option value="7" ${S.histDate === '7' ? 'selected' : ''}>Últimos 7 días</option></select>
        <select class="select" aria-label="Estado" data-action="hist" data-k="histState"><option value="todos">Todos los estados</option><option value="entregado" ${S.histState === 'entregado' ? 'selected' : ''}>Entregados</option><option value="cancelado" ${S.histState === 'cancelado' ? 'selected' : ''}>Cancelados</option><option value="noretirado" ${S.histState === 'noretirado' ? 'selected' : ''}>No retirados</option></select>
        ${S.multi ? `<select class="select" aria-label="Canal" data-action="hist" data-k="histCh"><option value="todos">Todos los canales</option>${Object.keys(CH).map(k => `<option value="${k}" ${S.histCh === k ? 'selected' : ''}>${CH[k].name}</option>`).join('')}</select>` : ''}
      </div>
      ${list.length ? `<table class="hist-table"><thead><tr><th scope="col">Hora</th><th scope="col">Pedido</th>${S.multi ? '<th scope="col">Canal</th>' : ''}<th scope="col">Cliente final</th><th scope="col">Entrega</th><th scope="col">Estado</th><th scope="col">Total</th></tr></thead>
        <tbody>${list.map(o => `<tr data-action="select" data-id="${o.id}">
          <td class="num">${hhmm(o.createdAt)}</td><td><button class="link num" data-action="select" data-id="${o.id}">#${o.code}</button></td>${S.multi ? `<td class="h-hide">${chChip(o.ch)}</td>` : ''}<td>${esc(o.customer.name)}</td><td class="h-hide">${fulLabel(o)}</td><td>${ost(o)}${o.cancel ? `<div class="field-help">${esc(o.cancel.reason)}</div>` : ''}</td><td class="num">${money(total(o))}</td></tr>`).join('')}</tbody></table>
        <p class="hist-note">Mostrando ${list.length} pedidos de hoy. En el producto, los filtros y la paginación se resuelven en el servidor.</p>`
        : `<div class="inbox-empty"><i data-lucide="calendar-x" class="icon"></i><h3>Sin pedidos para estos filtros</h3><p>${S.histDate === 'hoy' ? 'Prueba con otro estado o canal.' : 'En este prototipo solo hay datos de hoy.'}</p></div>`}`;
  }

  function renderPedidos() {
    const mobile = isMobile();
    const layout = mobile ? 'tabs' : S.layout;
    const counts = Object.fromEntries(TABS.map(t => [t.id, t.id === 'historial' ? null : inState(t.id).length]));
    const head = `<div class="page-head"><div><h1 class="page-title">Mis pedidos</h1><p class="page-sub">${S.multi ? 'Todos tus canales en un solo lugar.' : 'Pedidos de la app amiPASS.'} Responde primero lo que vence antes.</p></div></div>
      ${pauseBanner()}
      ${S.multi ? `<div class="ch-filter" role="group" aria-label="Filtrar por canal">
        <button class="chip" data-action="chf" data-ch="todos" aria-pressed="${S.chFilter === 'todos'}">Todos</button>
        ${Object.keys(CH).map(k => `<button class="chip" data-action="chf" data-ch="${k}" aria-pressed="${S.chFilter === k}">${CH[k].name}${window.Shell.isPaused(k) ? ' <span class="paused-tag">En pausa</span>' : ''}${CH[k].future ? ' <span class="future-tag">Futuro</span>' : ''}</button>`).join('')}
      </div>` : ''}`;
    const search = `<div class="inbox-tools"><div class="search"><i data-lucide="search" class="icon icon-sm"></i><input class="input" type="search" data-action="q" placeholder="Buscar pedido, Cliente final o código" aria-label="Buscar pedido" value="${esc(S.query)}"></div>${layout === 'columns' ? `<button class="btn btn-secondary btn-sm" data-action="tab" data-tab="historial">Historial</button>` : ''}</div>`;

    if (layout === 'columns' && S.tab !== 'historial') {
      const cols = TABS.filter(t => t.id !== 'historial').map(t => {
        const list = listFor(t.id);
        return `<section class="board-col" aria-labelledby="col-${t.id}"><h2 id="col-${t.id}">${t.label} <span class="tab-count count num">${list.length}</span></h2>
          ${list.length ? list.map(o => card(o, true)).join('') : `<p class="board-empty">${t.id === 'nuevo' && window.Shell.isPaused() ? 'Tienda pausada' : 'Sin pedidos'}</p>`}</section>`;
      }).join('');
      return `${head}<div class="inbox-head">${search}</div><div class="board">${cols}</div>`;
    }

    const tabs = `<div class="tabs" role="tablist" aria-label="Estados de pedidos">${TABS.map(t => `<button class="tab ${t.id === 'nuevo' && counts.nuevo ? 'has-new' : ''}" role="tab" id="tab-${t.id}" aria-selected="${S.tab === t.id}" aria-controls="panel" data-action="tab" data-tab="${t.id}" tabindex="${S.tab === t.id ? 0 : -1}">${isMobile() && t.short ? t.short : t.label}${counts[t.id] !== null ? ` <span class="count num">${counts[t.id]}</span>` : ''}</button>`).join('')}</div>`;
    let body;
    const expiredNote = S.tab === 'nuevo' && S.expiredToday ? `<p class="expired-note"><i data-lucide="timer-off" class="icon icon-sm"></i>Hoy ${S.expiredToday === 1 ? 'venció 1 pedido' : `vencieron ${S.expiredToday} pedidos`} sin respuesta. <button class="link" data-action="see-expired">Ver en Historial</button>${S.streak === 1 && !window.Shell.isPaused() ? ' <b class="warn-text">Si vence 1 más seguido, pausamos la tienda automáticamente.</b>' : ''}</p>` : '';
    if (S.tab === 'historial') body = renderHistorial();
    else {
      const list = listFor(S.tab);
      const showSide = wideDetail() && !mobile;
      // En escritorio el panel nunca queda vacío si hay trabajo: muestra el pedido más urgente
      if (showSide && list.length && !list.some(x => x.id === S.selected)) S.selected = list[0].id;
      const sel = find(S.selected);
      body = `<div class="inbox ${showSide ? 'with-detail' : ''}">
        <div class="order-list">${list.length ? list.map(o => card(o)).join('') : emptyFor(S.tab)}</div>
        ${showSide ? detail(sel && sel.state !== 'entregado' && sel.state !== 'cancelado' && visible(sel) ? sel : null, false) : ''}
      </div>`;
    }
    return `${head}<div class="inbox-head">${search}<button class="btn btn-ghost btn-sm" data-action="shortcuts" aria-label="Ver atajos de teclado"><i data-lucide="keyboard" class="icon icon-sm"></i>Atajos</button></div>${tabs}<div id="panel" role="tabpanel" aria-labelledby="tab-${S.tab}"><h2 class="sr-only">${TABS.find(t => t.id === S.tab).label}</h2>${expiredNote}${body}</div>`;
  }

  // Detalle como hoja: columnas, historial, o pantallas sin espacio lateral
  function renderSheet() {
    const o = find(S.selected);
    const needSheet = o && S.view === 'pedidos' && (isMobile() || !wideDetail() || S.layout === 'columns' || S.tab === 'historial' || ['entregado', 'cancelado'].includes(o.state));
    const el = $('#sheet');
    if (!needSheet || !S.sheetOpen) { el.innerHTML = ''; document.body.style.overflow = ''; return; }
    el.innerHTML = `<div class="sheet-wrap" data-action="close-sheet-scrim">${detail(o, true)}</div>`;
    document.body.style.overflow = 'hidden';
  }

  // ───────── Aviso de pedido nuevo ─────────
  function renderBanner() {
    const el = $('#alertBanner');
    const list = newOrders();
    const show = list.length && !(S.view === 'pedidos' && S.tab === 'nuevo' && S.layout === 'tabs') && !(S.view === 'pedidos' && S.layout === 'columns' && !isMobile() && S.tab !== 'historial');
    el.hidden = !show;
    if (!show) return;
    const first = list[0];
    const d = deadlineInfo(first);
    el.innerHTML = `<i data-lucide="bell-ring" class="icon"></i>
      <div class="ab-text"><b>${list.length === 1 ? 'Pedido nuevo' : `${list.length} pedidos nuevos`}</b> · ${S.multi ? CH[first.ch].name + ' · ' : ''}el más urgente vence en <span class="num ab-clock ${d.cls}" data-banner-t>${mmss(d.left)}</span>${soundState() !== 'activo' ? ' · <span class="ab-sound">Toca la pantalla para activar el sonido</span>' : ''}</div>
      <button class="btn btn-sm" data-action="go-new" data-id="${first.id}">Ver ${list.length === 1 ? 'pedido' : 'pedidos'}</button>`;
  }

  function newOrderModal(o) {
    S.modalOrder = o.id;
    const urgent = newOrders()[0];
    const other = urgent && urgent.id !== o.id ? urgent : null;
    openModal(`
      <div class="modal-head"><h2 id="modalTitle">Pedido nuevo</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body">
        <div class="new-order-card">
          <div class="order-top">${chChip(o.ch)}<span class="order-code">#${o.code}</span>${deadlineClock(o)}</div>
          <div class="order-who">${esc(o.customer.name)} <span class="sep" aria-hidden="true">·</span> <span class="fulfil"><i data-lucide="${FUL[o.type].icon}" class="icon icon-xs"></i>${fulLabel(o)}</span></div>
          <div class="order-meta">${o.items.map(i => `${i.q}× ${i.name}`).join(', ')} · <span class="num">${money(total(o))}</span></div>
          ${deadlineBar(o)}
        </div>
        ${other ? `<p class="urgent-note" data-urgent-of="${other.id}"><i data-lucide="circle-alert" class="icon icon-sm"></i>Ojo: el pedido #${other.code} vence antes, en <span class="num" data-live-left="${other.id}">${mmss(other.deadline - Date.now())}</span>. <button class="link" data-action="go-new" data-id="${other.id}">Ver ese</button></p>` : ''}
        <div class="order-actions">
          <div class="accept-group"><button class="btn btn-primary" data-action="accept" data-id="${o.id}" data-prep="${S.defaultPrep}"><i data-lucide="check" class="icon icon-sm"></i>Aceptar · ${S.defaultPrep} min</button><button class="btn btn-primary btn-more" data-action="modal-prep" aria-expanded="false" aria-controls="modalPrep" aria-label="Elegir otro tiempo de preparación"><i data-lucide="chevron-down" class="icon icon-sm"></i></button></div>
          <button class="btn btn-ghost btn-reject" data-action="reject" data-id="${o.id}">Rechazar</button>
        </div>
        <div class="prep-pick" id="modalPrep" hidden role="group" aria-label="Tiempo de preparación"><span>Estará listo en</span>${PREP_CHOICES.map(m => `<button class="chip num" data-action="accept" data-id="${o.id}" data-prep="${m}" aria-pressed="${m === S.defaultPrep}">${m} min</button>`).join('')}</div>
      </div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal" id="laterBtn">Después</button><button class="btn btn-ghost" data-action="go-new" data-id="${o.id}">Ver en Mis pedidos</button></div>`, 'newOrder', '#laterBtn');
  }

  // ───────── Modales ─────────
  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    const f = [...$('#modal').querySelectorAll('button:not([disabled]), input:not([disabled]), select, textarea, [href]')];
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  function openModal(html, kind, focusSel) {
    if (!$('#modal').classList.contains('show')) S.lastFocus = document.activeElement;
    S.modalKind = kind;
    const m = $('#modal');
    m.innerHTML = `<div class="modal">${html}</div>`;
    m.classList.add('show');
    document.querySelector('.app').setAttribute('inert', '');
    icons();
    const t = (focusSel && m.querySelector(focusSel)) || m.querySelector('.modal-foot .btn-primary') || m.querySelector('input, button');
    t && t.focus();
    m.addEventListener('keydown', trapFocus);
  }
  function closeModal(restore = true) {
    const m = $('#modal');
    m.classList.remove('show');
    m.removeEventListener('keydown', trapFocus);
    document.querySelector('.app').removeAttribute('inert');
    S.modalKind = null;
    setTimeout(() => { if (!m.classList.contains('show')) m.innerHTML = ''; }, 200);
    if (restore && S.lastFocus && document.contains(S.lastFocus)) S.lastFocus.focus();
  }

  function reasonModal(o, kind) {
    const reject = kind === 'reject';
    const reasons = (reject ? REJECT_REASONS : CANCEL_REASONS).filter(r => r !== 'Dirección fuera de cobertura' || (o.type === 'propio' || o.type === 'repartidor'));
    const refund = `${RULES.refundText(o.ch)} <span class="pending-tag">Plazo por definir</span>`;
    const names = [...new Set(o.items.map(i => i.name))];
    openModal(`
      <div class="modal-head"><h2 id="modalTitle">${reject ? 'Rechazar' : 'Cancelar'} pedido #${o.code}</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body">
        <p>${refund} ${reject ? '' : 'El Cliente final recibe un aviso con el motivo.'}</p>
        ${!reject && o.courier && o.courier.st !== 'buscando' ? '<div class="placeholder-field mt-12"><b>Ya hay un repartidor asignado.</b> Cancelar ahora tiene un cargo por el viaje que se descuenta de la devolución. Por definir con Producto cómo se muestra el monto.</div>' : ''}
        <fieldset class="fieldset-reset check-list mt-12"><legend class="field-label lead">Motivo</legend>
          ${reasons.map((r, i) => `<label class="check"><input type="radio" name="reason" value="${r}" data-action="reason-pick" ${i === 0 ? '' : ''}><span><b>${r}</b></span></label>`).join('')}
        </fieldset>
        <div class="field" id="otherWrap" hidden><label class="field-label" for="otherReason">Cuéntanos el motivo</label><input class="input" id="otherReason" data-action="reason-other"></div>
        <fieldset class="fieldset-reset check-list mt-12" id="soldoutWrap" hidden><legend class="field-label lead">¿Qué se agotó? <span class="optional">(opcional)</span></legend>
          ${names.map(n => `<label class="check"><input type="checkbox" name="soldout" value="${esc(n)}" data-action="soldout-pick"><span><b>${esc(n)}</b></span></label>`).join('')}
          <p class="field-help">Lo marcamos agotado en ${S.multi ? 'todos tus canales' : 'tu tienda'} para que no llegue otro pedido con él. Lo vuelves a activar en Gestión de productos.</p>
        </fieldset>
      </div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal">Volver</button><button class="btn btn-danger-solid" id="confirmReason" data-action="do-${kind}" data-id="${o.id}" disabled>${reject ? 'Rechazar pedido' : 'Cancelar pedido'}</button></div>`, kind, 'input[name="reason"]');
  }

  function ticketHtml(o) {
    const lines = o.items.map(i => `<div class="t-row"><span>${i.q}x ${i.name}</span></div>${i.base.map(b => `<div class="t-opt">- ${b}</div>`).join('')}${i.extras.map(e => `<div class="t-opt">+ ${e[0]}</div>`).join('')}${i.note ? `<div class="t-opt t-b">NOTA: ${esc(i.note)}</div>` : ''}`).join('');
    const entrega = o.type === 'retiro' ? `RETIRO EN EL LOCAL<br>Código: ${o.txCode}` : o.type === 'repartidor' ? `DESPACHO CON AMIPASS<br>${o.courier ? `Repartidor: ${o.courier.name}<br>` : ''}${o.address.street}, ${o.address.unit}<br>${o.address.comuna}` : o.type === 'propio' ? `DESPACHO PROPIO<br>${o.address.street}, ${o.address.unit}<br>${o.address.comuna}${o.address.note ? `<br>${esc(o.address.note)}` : ''}` : `REPARTIDOR ${CH[o.ch].name.toUpperCase()}`;
    return `<div class="ticket">
      <div class="t-c t-b">${STORE.toUpperCase()}</div>
      <div class="t-c">COMANDA · PEDIDO #${o.code}</div>
      <div class="t-c">${CH[o.ch].name} · ${hhmm(o.createdAt)}${o.prep && o.state !== 'nuevo' ? ` · listo en ${o.prep} min` : ''}</div>
      <div class="t-sep"></div>
      <div class="t-b">${entrega}</div>
      <div>Cliente final: ${esc(o.customer.name)}</div>
      <div class="t-sep"></div>
      ${lines}
      <div class="t-sep"></div>
      <div class="t-c">PAGADO ONLINE · NO COBRAR</div>
    </div>`;
  }
  function ticketModal(o) {
    openModal(`
      <div class="modal-head"><h2 id="modalTitle">Comanda #${o.code}</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body">${ticketHtml(o)}<p class="field-help">Se imprime en la impresora de tickets de 72 mm que ya usa amiPOS.</p></div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal">Cerrar</button><button class="btn btn-primary" data-action="print" data-id="${o.id}"><i data-lucide="printer" class="icon icon-sm"></i>Imprimir</button></div>`, 'ticket');
  }

  // ───────── Toasts, sonido y anuncios ─────────
  function toast(title, text, kind = 'ok', action) {
    const box = $('#toasts');
    [...box.children].forEach(c => { const b = c.querySelector('b'); if (b && b.textContent === title) c.remove(); });
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<i data-lucide="${kind === 'ok' ? 'circle-check' : kind === 'warn' ? 'circle-alert' : 'info'}" class="icon icon-sm"></i><div><b>${title}</b>${text ? `<span>${text}</span>` : ''}</div>${action ? `<button class="toast-action">${action.label}</button>` : ''}`;
    if (action) el.querySelector('.toast-action').addEventListener('click', () => { action.fn(); el.remove(); });
    box.appendChild(el);
    while (box.children.length > 2) box.firstElementChild.remove();
    icons();
    setTimeout(() => { el.style.transition = 'opacity 200ms'; el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, action ? 10000 : 5000);
  }
  // Deshacer: guarda el pedido antes del cambio y lo restaura si se pide dentro del aviso
  const snap = o => JSON.parse(JSON.stringify(o));
  function undoable(o, title, text) {
    const before = S.undo && S.undo.id === o.id ? S.undo.before : null;
    toast(title, text, 'ok', { label: 'Deshacer', fn: () => {
      const ix = S.orders.findIndex(x => x.id === o.id);
      if (ix < 0 || !before) return;
      S.orders[ix] = before; S.selected = o.id;
      render(); toast(`Pedido #${o.code} restaurado`, 'Volvió a su estado anterior.', 'info');
      const c = document.querySelector(`[data-card="${o.id}"] .order-open`); c && c.focus();
    } });
  }
  const announce = t => { const a = $('#announcer'); a.textContent = ''; setTimeout(() => { a.textContent = t; }, 50); };
  let audioCtx;
  function soundState() { return audioCtx && audioCtx.state === 'running' ? 'activo' : 'bloqueado'; }
  function unlockSound() {
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state !== 'running') audioCtx.resume(); } catch (e) { /* sin audio */ }
    setTimeout(() => { window.Shell.render(); renderBanner(); }, 120);
  }
  document.addEventListener('pointerdown', () => { if (soundState() !== 'activo') unlockSound(); }, { once: false, passive: true });
  function chime() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      [[880, 0], [1175, 0.18], [1568, 0.36]].forEach(([f, t]) => {
        const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, audioCtx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.45);
        o.connect(g).connect(audioCtx.destination); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.5);
      });
    } catch (e) { /* sin audio */ }
  }

  // ───────── Acciones sobre pedidos ─────────
  function moveTo(o, state, text) {
    o.state = state;
    o.history.push({ at: Date.now(), text });
  }
  function acceptOrder(o, prep) {
    S.undo = { id: o.id, before: snap(o) };
    o.prep = prep; o.acceptedAt = Date.now(); o.deadline = null; S.prepOpen = null; S.streak = 0;
    moveTo(o, 'preparacion', `Aceptado · ${prep} min`);
    if (o.type === 'repartidor') {
      courierFor(o, 'buscando');
      setTimeout(() => { if (['preparacion', 'listo'].includes(o.state) && o.courier && o.courier.st === 'buscando') { courierFor(o, 'asignado', Math.min(prep, 12)); o.history.push({ at: Date.now(), text: `Repartidor asignado: ${o.courier.name}` }); render(); announce(`Pedido ${o.code}: repartidor asignado.`); if (o.state === 'listo') setTimeout(() => { if (o.state === 'listo' && o.courier.st === 'asignado') { o.courier.st = 'llego'; o.history.push({ at: Date.now(), text: 'Llegó el repartidor' }); render(); } }, 4000); } }, 4000);
    }
    undoable(o, `Pedido #${o.code} aceptado`, o.type === 'repartidor' ? `Estará listo en ${prep} min. Estamos buscando un repartidor.` : `Estará listo en ${prep} min.`);
  }
  function simulateNew() {
    const active = S.multi ? ['amipass', 'amipass', 'rappi', 'uber'] : ['amipass'];
    const ch = active[Math.floor(Math.random() * active.length)];
    if (window.Shell.isPaused(ch)) { toast('No llegan pedidos nuevos', `${S.multi ? CH[ch].name : 'Tu tienda'} está en pausa.`, 'info'); return; }
    const type = ch === 'amipass' ? (Math.random() > 0.5 ? 'retiro' : DESP()) : 'canal';
    const kinds = [[it('burger', 1, [['Extra tocino', 1000]], 'Bien cocida'), it('bebida')], [it('completo', 2), it('papasM')], [it('churrasco'), it('jugo')], [it('lomito'), it('cafe', 2)]];
    const o = makeOrder({ ch, type, mins: 0, items: kinds[Math.floor(Math.random() * kinds.length)] });
    S.orders.push(o);
    chime();
    announce(`Pedido nuevo de ${CH[ch].name}, número ${o.code}. Tienes ${String(WINDOW_MIN[ch]).replace('.', ',')} minutos para responder.`);
    render();
    if (S.alert === 'modal' && !S.modalKind) newOrderModal(o);
  }

  function expiredModal(o) {
    const m = $('#modal .modal');
    if (!m) return;
    m.innerHTML = `<div class="modal-head"><h2 id="modalTitle">Venció el pedido #${o.code}</h2></div>
      <div class="modal-body"><p>Se acabó el plazo para responder. El pedido se canceló solo. ${RULES.refundText(o.ch)}</p></div>
      <div class="modal-foot"><button class="btn btn-primary" data-action="close-modal">Entendido</button></div>`;
    S.modalKind = 'expired';
    m.querySelector('.btn-primary').focus();
  }

  // Plazos: cancelación automática y pausa tras 2 sin responder
  function tick() {
    const now = Date.now();
    const expired = [];
    S.orders.forEach(o => {
      if (o.state === 'nuevo' && o.deadline && o.deadline <= now) {
        o.state = 'cancelado'; o.cancel = { by: 'Sistema', reason: 'No respondido a tiempo', at: now }; o.history.push({ at: now, text: 'Cancelado: no respondido a tiempo' }); o.deadline = null;
        S.streak += 1; S.expiredToday += 1; expired.push(o);
        if (S.selected === o.id) { S.selected = null; S.sheetOpen = false; }
      } else if (o.state === 'nuevo' && o.deadline && o.deadline - now <= 60000 && !o.warned) {
        o.warned = true; announce(`Pedido ${o.code} de ${CH[o.ch].name} vence en menos de 1 minuto.`);
      }
    });
    if (expired.length) {
      if (S.modalKind === 'newOrder') {
        const mo = find(S.modalOrder);
        if (mo && mo.state !== 'nuevo') expiredModal(mo);
        else document.querySelectorAll('[data-urgent-of]').forEach(n => { const u = find(n.dataset.urgentOf); if (!u || u.state !== 'nuevo') n.remove(); });
      }
      const autopause = S.streak >= 2 && !window.Shell.isPaused();
      if (autopause) window.Shell.autoPause();
      toast(expired.length === 1 ? `Venció el pedido #${expired[0].code}` : `Vencieron ${expired.length} pedidos`, `Se cancelaron solos y el Cliente final recibe el aviso.${autopause ? ' Pausamos tu tienda para que no se acumulen más.' : ''}`, 'warn');
      announce(`${expired.length === 1 ? 'Venció un pedido' : `Vencieron ${expired.length} pedidos`}.${autopause ? ' La tienda quedó en pausa.' : ''}`);
      const focusSel = document.activeElement && document.activeElement.closest('[data-card]') ? null : null;
      render();
      if (focusSel) focusSel.focus();
      return;
    }
    // Recordatorio sonoro cada 30 s mientras haya pedidos nuevos sin responder
    if (newOrders().length && !window.Shell.isPaused() && now - S.lastChime > 30000) { S.lastChime = now; chime(); }
    document.querySelectorAll('[data-deadline]').forEach(el => {
      const o = find(el.dataset.deadline);
      if (!o || o.state !== 'nuevo') return;
      const d = deadlineInfo(o);
      el.className = `deadline ${d.cls}`;
      el.hidden = d.left > SCALE_MS;
      el.querySelector('.deadline-bar i').style.width = `${d.pct}%`;
      const art = el.closest('.order'); if (art) art.classList.toggle('is-crit', d.cls === 'crit');
    });
    document.querySelectorAll('[data-live-left]').forEach(el => { const o = find(el.dataset.liveLeft); if (o && o.deadline) el.textContent = mmss(o.deadline - Date.now()); });
    document.querySelectorAll('[data-clock]').forEach(el => {
      const o = find(el.dataset.clock);
      if (!o || o.state !== 'nuevo') return;
      const d = deadlineInfo(o);
      el.className = `clock ${d.cls}`;
      el.querySelector('[data-t]').textContent = mmss(d.left);
    });
    const bt = document.querySelector('[data-banner-t]');
    if (bt) { const f = newOrders()[0]; if (f) { const d = deadlineInfo(f); bt.textContent = mmss(d.left); bt.className = `num ab-clock ${d.cls}`; } }
    if (now % 30000 < 1000) document.querySelectorAll('[data-when]').forEach(el => { const o = find(el.dataset.when); if (o) { el.textContent = whenText(o); el.classList.toggle('late', !!lateClass(o)); } });
  }

  // ───────── Render ─────────
  function icons() { if (window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } }); }
  function syncSidebar() {
    const sb = $('#sidebar');
    if (!hasFixedSidebar() && !sb.classList.contains('open')) sb.setAttribute('inert', ''); else sb.removeAttribute('inert');
  }
  function renderDev() {
    const g = (label, key, opts) => `<div class="dev-group"><b>${label}</b><div class="chips">${opts.map(([v, t]) => `<button class="chip" data-action="dev" data-k="${key}" data-v="${v}" aria-pressed="${String(S[key]) === v}">${t}</button>`).join('')}</div></div>`;
    $('#devPanel').innerHTML = `<h3>Escenarios del prototipo</h3><p>Solo para validar. No es parte del diseño.</p>
      <button class="btn btn-primary btn-block lead" data-action="simulate"><i data-lucide="bell-plus" class="icon icon-sm"></i>Simular pedido nuevo</button>
      ${g('Canales', 'multi', [['false', 'Solo amiPASS (release 1)'], ['true', 'Multicanal (futuro)']])}
      ${g('Despacho del local', 'despacho', [['propio', 'Despacho propio'], ['amipass', 'Despacho con amiPASS']])}
      ${g('Vista', 'layout', [['tabs', 'Pestañas'], ['columns', 'Columnas']])}
      ${g('Aviso de pedido nuevo', 'alert', [['banner', 'Banner'], ['modal', 'Modal']])}
      ${g('Carga', 'load', [['tranquilo', 'Tranquilo'], ['punta', 'Hora punta']])}
      <div class="dev-group"><b>Recepción</b><div class="chips">
        <button class="chip" data-action="dev-pause" data-v="none">Abierta</button>
        <button class="chip" data-action="dev-pause" data-v="manual">Pausada a mano</button>
        <button class="chip" data-action="dev-pause" data-v="auto">Pausada sola</button>
        ${S.multi ? '<button class="chip" data-action="dev-pause" data-v="canal">Rappi en pausa</button>' : ''}
      </div></div>
      <div class="dev-group"><b>Fin del día</b><div class="chips"><button class="chip" data-action="dev-close">Cierre: retiros no recogidos</button></div></div>
      ${isMobile() ? '<p>En celular la vista es siempre en pestañas.</p>' : ''}`;
  }

  function syncStickyTop() {
    const h = ($('#gh').offsetHeight || 60) + (!$('#alertBanner').hidden ? $('#alertBanner').offsetHeight : 0);
    document.documentElement.style.setProperty('--stick-top', `${h + 16}px`);
  }
  function render(opts = {}) {
    try { localStorage.setItem('amipos-proto-pending', String(newOrders().length)); } catch (e) { /* sin almacenamiento */ }
    const ae = document.activeElement;
    const keepQ = ae && ae.dataset && ae.dataset.action === 'q';
    const caret = keepQ ? ae.selectionStart : null;
    renderNav();
    $('#view').innerHTML = S.view === 'inicio' ? renderInicio() : S.view === 'cobrar' ? renderCobrar() : renderPedidos();
    renderSheet();
    renderBanner();
    renderDev();
    window.Shell.render();
    syncSidebar();
    icons();
    syncStickyTop();
    if (keepQ) { const el = document.querySelector('[data-action="q"]'); if (el) { el.focus(); el.setSelectionRange(caret, caret); } }
    if (opts.focus) { const el = document.querySelector(opts.focus); el && el.focus({ preventScroll: !!opts.noScroll }); }
  }

  function selectOrder(id, fromKeyboard) {
    S.selected = id;
    S.prepOpen = null;
    S.sheetOpen = true;
    render();
    const inSheet = document.querySelector('#sheet .detail');
    const title = document.querySelector(inSheet ? '#sheet #dTitle' : '#dTitle');
    if (title && (inSheet || fromKeyboard)) title.focus({ preventScroll: !inSheet });
  }

  function advance(o, kind) {
    if (!o) return;
    S.undo = { id: o.id, before: snap(o) };
    if (kind === 'deliver' && o.type === 'repartidor') {
      if (o.state !== 'listo' || (o.courier && o.courier.st !== 'llego')) return;
      moveTo(o, 'camino', 'Entregado al repartidor'); o.dispatchedAt = Date.now(); courierFor(o, 'retirado');
      undoable(o, `Pedido #${o.code} con el repartidor`, 'Se marca entregado cuando el repartidor lo confirme.'); afterAction(o); return;
    }
    if (kind === 'ready' && o.type === 'repartidor' && o.courier && o.courier.st === 'asignado') { setTimeout(() => { if (o.state === 'listo' && o.courier.st === 'asignado') { o.courier.st = 'llego'; o.history.push({ at: Date.now(), text: 'Llegó el repartidor' }); render(); announce(`Pedido ${o.code}: llegó el repartidor.`); } }, 4000); }
    if (kind === 'ready') { moveTo(o, 'listo', 'Listo'); o.readyAt = Date.now(); undoable(o, `Pedido #${o.code} listo`, o.type === 'retiro' ? 'Avisamos al Cliente final que puede retirarlo.' : o.type === 'repartidor' ? 'Avisamos al repartidor que está listo.' : o.type === 'propio' ? 'Ahora sale a despacho.' : `Avisamos a ${CH[o.ch].name} para que venga el repartidor.`); }
    if (kind === 'dispatch') { moveTo(o, 'camino', 'Salió a despacho'); o.dispatchedAt = Date.now(); undoable(o, `Pedido #${o.code} en camino`, 'El Cliente final ve que va en camino.'); }
    if (kind === 'deliver') { moveTo(o, 'entregado', o.type === 'retiro' ? 'Entregado al Cliente final' : o.type === 'canal' ? 'Entregado al repartidor' : 'Entregado'); o.doneAt = Date.now(); undoable(o, `Pedido #${o.code} entregado`, 'Queda como venta en Resumen de ventas.'); }
    afterAction(o);
  }

  function afterAction(o) {
    // Tras una acción, el foco vuelve a la lista en el siguiente pedido pendiente del mismo estado
    render();
    if (S.view !== 'pedidos') { if (S.lastFocus && document.contains(S.lastFocus)) S.lastFocus.focus(); return; }
    const next = listFor(S.tab)[0];
    if (S.sheetOpen && !document.querySelector('#sheet .detail')) S.sheetOpen = false;
    const target = next ? `[data-card="${next.id}"] .order-open` : '#tab-' + S.tab;
    const el = document.querySelector(target); el && el.focus({ preventScroll: true });
  }

  // ───────── Eventos ─────────
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const a = t.dataset.action;
    const o = t.dataset.id ? find(t.dataset.id) : null;
    switch (a) {
      case 'go': S.view = t.dataset.view; S.sheetOpen = false; closeMenu(false); render(); window.scrollTo({ top: 0 }); $('#view').focus({ preventScroll: true }); break;
      case 'outside': toast(t.dataset.label, 'Fuera del alcance de este prototipo.', 'info'); closeMenu(false); break;
      case 'open-menu': { $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); syncSidebar(); const f = $('#sidebar').querySelector('button'); f && f.focus(); break; }
      case 'close-menu': closeMenu(); break;
      case 'tab': S.tab = t.dataset.tab; S.selected = null; S.sheetOpen = false; render({ focus: `#tab-${S.tab}` }); break;
      case 'chf': S.chFilter = t.dataset.ch; render(); break;
      case 'select': selectOrder(t.dataset.id, e.detail === 0); break;
      case 'close-sheet': S.sheetOpen = false; render(); { const c = document.querySelector(`[data-card="${S.selected}"] .order-open`) || document.querySelector(`tr[data-id="${S.selected}"]`); c && c.focus(); } break;
      case 'close-sheet-scrim': if (e.target === t) { S.sheetOpen = false; render(); } break;
      case 'prep-open': S.prepOpen = S.prepOpen === t.dataset.id ? null : t.dataset.id; render({ focus: `[data-action="accept"][data-id="${t.dataset.id}"][data-prep="${S.defaultPrep}"].chip`, noScroll: true }); break;
      case 'accept':
        if (o && o.state !== 'nuevo') { toast(`El pedido #${o.code} ya no está esperando respuesta`, o.state === 'cancelado' ? 'Venció o fue cancelado.' : 'Ya fue aceptado.', 'info'); if (S.modalKind) closeModal(); break; }
        if (o && o.state === 'nuevo') {
          const fromModal = S.modalKind === 'newOrder';
          if (fromModal) closeModal(false);
          acceptOrder(o, +t.dataset.prep);
          if (fromModal) { render(); if (S.lastFocus && document.contains(S.lastFocus)) S.lastFocus.focus(); } else afterAction(o);
        }
        break;
      case 'modal-prep': { const pp = $('#modalPrep'); pp.hidden = !pp.hidden; t.setAttribute('aria-expanded', String(!pp.hidden)); if (!pp.hidden) pp.querySelector('[aria-pressed="true"]').focus(); break; }
      case 'reject': if (o) reasonModal(o, 'reject'); break;
      case 'cancel': if (o) reasonModal(o, 'cancel'); break;
      case 'do-reject': case 'do-cancel': {
        const picked = document.querySelector('input[name="reason"]:checked');
        let reason = picked ? picked.value : '';
        if (reason === 'Otro motivo') reason = ($('#otherReason').value.trim() || 'Otro motivo');
        o.state = 'cancelado'; o.deadline = null; o.cancel = { by: 'Lucía', reason, at: Date.now() }; o.history.push({ at: Date.now(), text: `${a === 'do-reject' ? 'Rechazado' : 'Cancelado'}: ${reason}` });
        if (a === 'do-reject') S.streak = 0;
        const soldout = reason === 'Sin stock de un producto' ? [...document.querySelectorAll('input[name="soldout"]:checked')].map(x => x.value) : [];
        closeModal(false); S.sheetOpen = false;
        toast(`Pedido #${o.code} ${a === 'do-reject' ? 'rechazado' : 'cancelado'}`, RULES.refundText(o.ch), 'info');
        if (soldout.length) setTimeout(() => toast(`${soldout.join(', ')}: agotado`, `No se puede pedir en ${S.multi ? 'ningún canal' : 'tu tienda'} hasta que lo reactives en Gestión de productos.`, 'ok'), 300);
        afterAction(o); break;
      }
      case 'ready': advance(o, 'ready'); break;
      case 'dispatch': advance(o, 'dispatch'); break;
      case 'deliver': advance(o, 'deliver'); break;
      case 'ticket': ticketModal(o); break;
      case 'print': $('#printArea').innerHTML = ticketHtml(o); window.print(); break;
      case 'close-modal': closeModal(); break;
      case 'go-new': {
        closeModal(false);
        S.view = 'pedidos'; S.tab = 'nuevo'; S.chFilter = 'todos'; S.query = '';
        if (S.layout === 'columns' && !isMobile()) { S.selected = t.dataset.id; S.sheetOpen = true; render(); }
        else { selectOrder(t.dataset.id); }
        const c = document.querySelector(`[data-card="${t.dataset.id}"] .order-open`); if (c && !document.querySelector('#sheet .detail')) c.focus();
        break;
      }
      case 'shortcuts': shortcutsModal(); break;
      case 'see-expired': S.tab = 'historial'; S.histState = 'cancelado'; S.selected = null; render({ focus: '#tab-historial' }); break;
      case 'resume': window.Shell.resume('all'); S.streak = 0; break;
      case 'simulate': simulateNew(); break;
      case 'toggle-dev': S.devOpen = !S.devOpen; $('#devPanel').classList.toggle('show', S.devOpen); t.setAttribute('aria-expanded', S.devOpen); break;
      case 'dev': {
        const k = t.dataset.k; const v = t.dataset.v;
        S[k] = v === 'true' ? true : v === 'false' ? false : v;
        if (k === 'multi') { window.Shell.setMultichannel(S.multi); S.chFilter = 'todos'; S.histCh = 'todos'; }
        if (k === 'load' || k === 'multi' || k === 'despacho') { S.orders = seed(); S.selected = null; S.sheetOpen = false; S.streak = 0; }
        render(); break;
      }
      case 'dev-close': {
        const now = Date.now();
        const left = S.orders.filter(x => x.state === 'listo' && x.type === 'retiro' && visible(x));
        left.forEach(x => { x.state = 'noretirado'; x.closedAt = now; x.history.push({ at: now, text: 'No retirado al cierre' }); });
        toast(left.length ? `${left.length === 1 ? '1 pedido quedó' : `${left.length} pedidos quedaron`} como No retirado` : 'No había retiros pendientes', left.length ? 'Lo ves en Historial. El pago no se devuelve.' : null, 'info');
        render(); break;
      }
      case 'dev-pause': window.Shell.setPauseScenario(t.dataset.v); S.streak = 0; if (t.dataset.v === 'auto') S.expiredToday = Math.max(2, S.expiredToday); render(); break;
      default: break;
    }
  });

  function shortcutsModal() {
    const k = (key, text) => `<li><kbd>${key}</kbd><span>${text}</span></li>`;
    openModal(`<div class="modal-head"><h2 id="modalTitle">Atajos de teclado</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body"><p>Funcionan en Mis pedidos cuando no estás escribiendo en un campo.</p>
        <ul class="kbd-list">${k('↑ ↓', 'Moverse entre pedidos')}${k('A', `Aceptar el pedido seleccionado con ${S.defaultPrep} min (o el más urgente)`)}${k('R', 'Rechazar el pedido seleccionado')}${k('L', 'Marcar listo')}${k('E', 'Entregado o salió a despacho, según el pedido')}${k('Esc', 'Cerrar detalle o ventana')}${k('?', 'Ver estos atajos')}</ul>
        <p class="field-help">No usan F1–F10, así que no chocan con los atajos de Cobrar.</p></div>
      <div class="modal-foot"><button class="btn btn-primary" data-action="close-modal">Entendido</button></div>`, 'shortcuts');
  }
  function currentList() { return S.tab === 'historial' ? [] : listFor(S.tab); }
  function focusCard(id) { const c = document.querySelector(`[data-card="${id}"] .order-open`); c && c.focus(); }
  document.addEventListener('keydown', e => {
    const tg = e.target;
    const typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'SELECT' || tg.tagName === 'TEXTAREA');
    if (S.view !== 'pedidos' || typing || $('#modal').classList.contains('show') || e.metaKey || e.ctrlKey || e.altKey || window.Shell.isOpen) return;
    const list = currentList();
    const sel = find(S.selected) && list.find(x => x.id === S.selected) ? find(S.selected) : null;
    const k = e.key;
    if (k === '?') { e.preventDefault(); shortcutsModal(); return; }
    if ((k === 'ArrowDown' || k === 'ArrowUp') && list.length && !(tg.getAttribute && tg.getAttribute('role') === 'tab')) {
      e.preventDefault();
      const ix = sel ? list.indexOf(sel) : -1;
      const n = list[Math.max(0, Math.min(list.length - 1, ix + (k === 'ArrowDown' ? 1 : -1)))];
      S.selected = n.id; if (wideDetail() && S.layout === 'tabs') { render(); } focusCard(n.id); return;
    }
    const target = sel || (S.tab === 'nuevo' ? list[0] : null);
    if (!target) return;
    const key = k.toLowerCase();
    if (key === 'a' && target.state === 'nuevo') { e.preventDefault(); acceptOrder(target, S.defaultPrep); afterAction(target); }
    else if (key === 'r' && target.state === 'nuevo') { e.preventDefault(); reasonModal(target, 'reject'); }
    else if (key === 'l' && target.state === 'preparacion') { e.preventDefault(); advance(target, 'ready'); }
    else if (key === 'e' && (target.state === 'listo' || target.state === 'camino')) { e.preventDefault(); advance(target, target.state === 'listo' && target.type === 'propio' ? 'dispatch' : 'deliver'); }
  });

  document.addEventListener('keydown', e => {
    const t = e.target;
    if (e.key === 'Escape') {
      if ($('#modal').classList.contains('show')) { closeModal(); return; }
      if (S.sheetOpen && document.querySelector('#sheet .detail')) { S.sheetOpen = false; render(); const c = document.querySelector(`[data-card="${S.selected}"] .order-open`); c && c.focus(); return; }
      if ($('#sidebar').classList.contains('open')) { closeMenu(); return; }
      if (S.devOpen) { S.devOpen = false; $('#devPanel').classList.remove('show'); $('#devFab').setAttribute('aria-expanded', 'false'); $('#devFab').focus(); }
    }
    if (t.getAttribute && t.getAttribute('role') === 'tab' && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
      const ix = TABS.findIndex(x => x.id === S.tab);
      const n = e.key === 'Home' ? TABS[0] : e.key === 'End' ? TABS[TABS.length - 1] : TABS[(ix + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
      S.tab = n.id; S.selected = null; render({ focus: `#tab-${n.id}` }); e.preventDefault();
    }
    if (t.tagName === 'TR' && t.dataset.action === 'select' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectOrder(t.dataset.id, true); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.action === 'hist') { S[t.dataset.k] = t.value; render({ focus: `[data-k="${t.dataset.k}"]` }); }
    if (t.dataset.action === 'reason-pick') {
      const other = t.value === 'Otro motivo';
      const sw = $('#soldoutWrap'); if (sw) sw.hidden = t.value !== 'Sin stock de un producto';
      $('#otherWrap').hidden = !other;
      $('#confirmReason').disabled = other && !$('#otherReason').value.trim();
      document.querySelectorAll('#modal .check').forEach(c => c.classList.toggle('is-on', c.querySelector('input').checked));
      if (other) $('#otherReason').focus();
    }
  });
  let qTimer;
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.action === 'q') { S.query = t.value; clearTimeout(qTimer); qTimer = setTimeout(() => render(), 200); }
    if (t.dataset.action === 'reason-other') $('#confirmReason').disabled = !t.value.trim();
  });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

  function closeMenu(restore = true) {
    const was = $('#sidebar').classList.contains('open');
    $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); syncSidebar();
    if (was && restore) { const b = document.querySelector('.menu-toggle'); b && b.focus(); }
  }

  let lastMobile = isMobile(), lastWide = wideDetail();
  window.addEventListener('resize', () => { syncSidebar(); if (isMobile() !== lastMobile || wideDetail() !== lastWide) { lastMobile = isMobile(); lastWide = wideDetail(); render(); } });

  // ───────── Arranque ─────────
  window.Shell.setSound({ get state() { return soundState(); }, test: () => { unlockSound(); setTimeout(chime, 150); } });
  window.Shell.init({
    headerEl: $('#gh'),
    title: STORE,
    multichannel: S.multi,
    pedidosHref: '#',
    getPending: () => ({ count: S.view === 'pedidos' ? 0 : newOrders().length }),
    onOpenPedidos: () => { S.view = 'pedidos'; S.tab = 'nuevo'; render(); },
    onChange: ev => {
      if (!ev) { render(); return; }
      if (ev.type === 'paused') toast(ev.scope === 'all' ? 'Tienda pausada' : `${CH[ev.scope].name} en pausa`, `No llegan pedidos nuevos ${window.Shell.pauseInfo(ev.scope === 'all' ? undefined : ev.scope).text}.`, 'info');
      if (ev.type === 'resumed') { S.streak = 0; toast('Recepción reabierta', 'Ya llegan pedidos nuevos.'); }
      render();
    },
  });
  if (q.get('pause')) { window.Shell.setPauseScenario(q.get('pause')); if (q.get('pause') === 'auto') S.expiredToday = 2; }
  if (S.selected) S.sheetOpen = true;
  render();
  // Título de la pestaña: cuenta los pedidos nuevos y parpadea si la pestaña no está a la vista
  const BASE_TITLE = document.title;
  let blink = false;
  function syncTitle() {
    const n = newOrders().length;
    if (!n) { document.title = BASE_TITLE; return; }
    blink = !blink;
    document.title = document.hidden && blink ? `🔔 ${n === 1 ? 'Pedido nuevo' : `${n} pedidos nuevos`}` : `(${n}) ${BASE_TITLE}`;
  }
  setInterval(() => { tick(); syncTitle(); }, 1000);
  if (q.get('simulate')) setTimeout(simulateNew, 800);
})();
