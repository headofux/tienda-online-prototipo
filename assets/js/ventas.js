/* Resumen de ventas con canal · amiPOS Global — prototipo etapa 4.
   Basado en el Resumen de ventas de producción (filtros, indicadores, lista con detalle) + filtro y etiqueta de canal.
   URL: ?channels=multi&canal=online&despacho=propio|amipass */

(() => {
  'use strict';

  const $ = s => document.querySelector(s);
  const STORE = 'Sanguchería El Roble';
  const money = v => '$' + Math.round(v).toLocaleString('es-CL');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hasFixedSidebar = () => window.matchMedia('(min-width: 1367px)').matches;

  const CHANNELS = {
    local: { name: 'En el local', short: 'L', seg: 'seg-local', color: 'var(--navy)' },
    amipass: { name: 'Tienda online', short: 'A', seg: 'seg-online', color: 'var(--action)' },
    uber: { name: 'Uber Eats', short: 'U', seg: 'seg-mkt', color: 'var(--line-hover)', future: true },
    rappi: { name: 'Rappi', short: 'R', seg: 'seg-mkt', color: 'var(--line-hover)', future: true },
    pedidosya: { name: 'PedidosYa', short: 'P', seg: 'seg-mkt', color: 'var(--line-hover)', future: true },
  };
  const it = (q, name, price, base = [], extras = []) => ({ q, name, price, base, extras });

  // Ventas de hoy (datos de ejemplo)
  const SALES = [
    { id: 's1', time: '11:12', ch: 'local', who: 'Caja 1 · Pedro', method: 'Efectivo', amount: 9970, status: 'ok', receipt: 'Boleta 18.231', items: [it(1, 'Churrasco italiano', 6990), it(2, 'Bebida lata 350 ml', 1490)] },
    { id: 's2', time: '11:40', ch: 'amipass', order: 'A-1041', type: 'Retiro', method: 'amiPASS · Bolsillo empresa', amount: 10980, status: 'ok', tx: '230 213', items: [it(1, 'Hamburguesa El Roble', 8490, ['Carne: Angus (+$2.000)', 'Queso: cheddar'], [['Extra tocino', 1000]]), it(1, 'Bebida lata 350 ml', 1490, ['Sabor: Coca-Cola Zero'])] },
    { id: 's3', time: '12:05', ch: 'local', who: 'Caja 1 · Pedro', method: 'Débito', amount: 7290, status: 'ok', receipt: 'Boleta 18.232', items: [it(1, 'Chacarero', 7290)] },
    { id: 's4', time: '12:18', ch: 'amipass', order: 'A-1043', type: 'Despacho propio', method: 'amiPASS · Bolsillo propio', amount: 10470, status: 'ok', tx: '418 902', items: [it(2, 'Completo italiano', 2990), it(1, 'Papas fritas medianas', 2990, ['Salsas: Mayonesa, Ají'])], fee: 1500 },
    { id: 's5', time: '12:31', ch: 'local', who: 'Caja 2 · Camila', method: 'amiPASS', amount: 6990, status: 'ok', receipt: 'Sin boleta', items: [it(1, 'Churrasco italiano', 6990, ['Pan: frica'])] },
    { id: 's6', time: '12:47', ch: 'amipass', order: 'A-1044', type: 'Retiro', method: 'amiPASS · Bolsillo empresa', amount: 6990, status: 'void', voidReason: 'Pedido cancelado: no respondido a tiempo', tx: '552 108', items: [it(1, 'Churrasco italiano', 6990, ['Pan: marraqueta'])] },
    { id: 's7', time: '13:02', ch: 'local', who: 'Caja 1 · Pedro', method: 'Crédito', amount: 15180, status: 'ok', receipt: 'Boleta 18.233', items: [it(2, 'Lomito palta', 7590)] },
    { id: 's8', time: '13:15', ch: 'amipass', order: 'A-1045', type: 'Retiro', method: 'amiPASS · Bolsillo empresa', amount: 4480, status: 'ok', tx: '771 230', items: [it(1, 'Kuchen de manzana', 2590), it(1, 'Café americano', 1890)] },
    { id: 's9', time: '13:22', ch: 'local', who: 'Caja 2 · Camila', method: 'Efectivo', amount: 4490, status: 'void', voidReason: 'Anulada en caja: error de digitación', receipt: 'Boleta 18.234 (anulada)', items: [it(1, 'As italiano', 4490)] },
    { id: 's10', time: '13:40', ch: 'amipass', order: 'A-1046', type: 'Despacho propio', method: 'amiPASS · Bolsillo propio', amount: 18670, status: 'ok', tx: '120 664', items: [it(2, 'Hamburguesa El Roble', 6490, ['Carne: Vacuno', 'Queso: mantecoso'], [['Huevo frito', 600]]), it(1, 'Jugo natural 500 ml', 2490)], fee: 2000 },
  ];
  const FUTURE_SALES = [
    { id: 'f1', time: '12:50', ch: 'rappi', order: 'R-58213', type: 'Repartidor de Rappi', method: 'Pagado en Rappi', amount: 9980, status: 'ok', items: [it(1, 'Hamburguesa El Roble', 8490, ['Carne: Angus (+$2.000)']), it(1, 'Bebida lata 350 ml', 1490)] },
    { id: 'f2', time: '13:30', ch: 'uber', order: 'U-77120', type: 'Repartidor de Uber Eats', method: 'Pagado en Uber Eats', amount: 11960, status: 'ok', items: [it(2, 'Completo italiano', 2990), it(2, 'Papas fritas medianas', 2990)] },
  ];
  const METHODS = ['Todos los medios', 'Efectivo', 'Débito', 'Crédito', 'amiPASS', 'Pagado en el canal'];
  const MKT = ['uber', 'rappi', 'pedidosya'];
  const PERIOD = { hoy: 'hoy', ayer: 'ayer', 7: 'últimos 7 días' };

  const q = new URLSearchParams(location.search);
  const S = { multi: q.get('channels') === 'multi', canal: q.get('canal') || 'todos', date: 'hoy', method: 'Todos los medios', query: '', open: null, devOpen: false, despacho: q.get('despacho') === 'amipass' ? 'amipass' : 'propio' };
  // El despacho que eligió el local en Activación cambia cómo se nombran los pedidos con despacho
  const typeOf = s => s.type === 'Despacho propio' && S.despacho === 'amipass' ? 'Despacho con amiPASS' : s.type;

  const all = () => (S.multi ? [...SALES, ...FUTURE_SALES] : SALES).slice().sort((a, b) => b.time.localeCompare(a.time));
  const methodOf = s => s.ch === 'local' ? s.method : s.method.startsWith('amiPASS') ? 'amiPASS' : 'Pagado en el canal';
  const filtered = () => S.date !== 'hoy' ? [] : all()
    .filter(s => S.canal === 'todos' || (S.canal === 'online' ? s.ch !== 'local' : S.canal === 'mkt' ? MKT.includes(s.ch) : s.ch === S.canal))
    .filter(s => S.method === 'Todos los medios' || methodOf(s) === S.method)
    .filter(s => !S.query.trim() || `${s.order || ''} ${s.tx || ''} ${s.receipt || ''}`.toLowerCase().replace(/\s/g, '').includes(S.query.toLowerCase().replace(/[#\s]/g, '')));
  const valid = list => list.filter(s => s.status === 'ok');
  const sum = list => valid(list).reduce((a, s) => a + s.amount, 0);
  const chChip = ch => `<span class="ch-chip ch-${ch}"><span class="ch-mark" aria-hidden="true">${CHANNELS[ch].short}</span>${CHANNELS[ch].name}</span>`;
  const announce = t => { const a = $('#announcer'); a.textContent = ''; setTimeout(() => { a.textContent = t; }, 60); };
  const wide = () => window.matchMedia('(min-width: 860px)').matches;

  function renderNav() {
    const out = l => `<button class="nav-item" data-action="outside" data-label="${l}">${l}</button>`;
    $('#nav').innerHTML = `
      <a class="nav-item" href="index.html?view=inicio&progress=publicada"><i data-lucide="house" class="icon icon-sm"></i>Inicio</a>
      <details class="nav-group">
        <summary>Impulsa tus ventas<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Promociones')}${out('Fidelización')}
          <a class="nav-item" href="index.html?progress=publicada">Tienda online <span class="nav-tag live">Publicada</span></a>
          <a class="nav-item" href="pedidos.html">Mis pedidos</a></div>
      </details>
      <details class="nav-group" open>
        <summary>Administra tu negocio<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Gestión de caja')}<a class="nav-item" href="productos.html?view=catalogo">Gestión de productos</a>
          <button class="nav-item active" aria-current="page">Resumen de ventas</button></div>
      </details>
      <details class="nav-group">
        <summary>Mi cuenta<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Mis locales')}</div>
      </details>`;
  }

  function splitBlock() {
    const base = S.date === 'hoy' ? all().filter(s => S.method === 'Todos los medios' || methodOf(s) === S.method) : [];
    const total = sum(base) || 1;
    const groups = [
      { k: 'local', name: 'En el local', color: 'var(--navy)', seg: 'seg-local', v: sum(base.filter(s => s.ch === 'local')) },
      { k: 'amipass', name: 'Tienda online', color: 'var(--action)', seg: 'seg-online', v: sum(base.filter(s => s.ch === 'amipass')) },
    ];
    if (S.multi) groups.push({ k: 'mkt', name: 'Marketplaces', future: true, color: 'var(--line-hover)', seg: 'seg-mkt', v: sum(base.filter(s => MKT.includes(s.ch))) });
    return `<section class="split" aria-labelledby="splitTitle">
      <div class="split-head"><h2 id="splitTitle">Ventas por canal</h2><small>Toca un canal para ver solo sus ventas</small></div>
      <div class="split-bar" aria-hidden="true">${groups.filter(g => g.v).map(g => `<i class="${g.seg}" style="width:${(g.v / total) * 100}%"></i>`).join('')}</div>
      <div class="split-legend" role="group" aria-label="Filtrar por canal">
        ${groups.map(g => `<button class="split-item" data-action="canal" data-v="${g.k}" aria-pressed="${S.canal === g.k}" ${g.v ? '' : 'disabled'}><span class="sw" style="background:${g.color}" aria-hidden="true"></span><span class="si-name">${g.name}${g.future ? ' <span class="future-tag">Futuro</span>' : ''}</span><span class="si-val"><b>${money(g.v)}</b> <span class="muted num">${Math.round((g.v / total) * 100)}%</span></span></button>`).join('')}
        ${S.canal !== 'todos' ? '<button class="split-item split-all" data-action="canal" data-v="todos">Ver todos los canales</button>' : ''}
      </div>
    </section>`;
  }

  function detailRow(s) {
    const online = s.ch !== 'local';
    const lineTotal = i => i.q * (i.price + i.extras.reduce((a, e) => a + e[1], 0));
    const lines = s.items.map(i => `<li class="d-line"><span><b>${i.q}× ${i.name}</b>${i.base.length ? `<span class="opt-line">${i.base.join(', ')}</span>` : ''}${i.extras.map(e => `<span class="opt-line">+ ${e[0]} (+${money(e[1])})</span>`).join('')}</span><span class="num">${money(lineTotal(i))}</span></li>`).join('');
    const sub = s.items.reduce((a, i) => a + lineTotal(i), 0);
    return `<tr class="detail-row" id="d-${s.id}"><td colspan="7"><div class="sale-detail">
      <div><h3>Productos</h3><ul>${lines}</ul>
        <div class="d-totals"><div><span>Subtotal productos</span><span class="num">${money(sub)}</span></div>${s.fee ? `<div><span>Envío (${typeOf(s).toLowerCase().replace('amipass', 'amiPASS')})</span><span class="num">${money(s.fee)}</span></div>` : ''}<div class="d-total"><span>Total cobrado</span><span class="num">${money(s.amount)}</span></div></div></div>
      <div><h3>Detalle</h3><dl>
        <dt>Canal</dt><dd>${CHANNELS[s.ch].name}${CHANNELS[s.ch].future ? ' <span class="future-tag">Futuro</span>' : ''}</dd>
        ${online ? `<dt>Pedido</dt><dd><a class="link" href="pedidos.html?tab=historial">#${s.order}</a> · ${typeOf(s)}</dd>` : `<dt>Caja</dt><dd>${s.who}</dd>`}
        <dt>Pago</dt><dd>${s.method}</dd>
        ${s.tx ? `<dt>Código de transacción</dt><dd class="num">${s.tx}</dd>` : ''}
        <dt>Boleta</dt><dd>${online ? (s.ch === 'amipass' ? 'No aplica: va en tu Factura Comercio a amiPASS' : 'Por definir con cada canal') : s.receipt === 'Sin boleta' ? 'Sin boleta: amiPASS no emite boleta' : s.receipt}</dd>
        ${online ? '<dt>Caja</dt><dd>Sin caja: no entra al cierre de caja</dd>' : ''}
        ${s.status === 'void' ? `<dt>Anulación</dt><dd>${s.voidReason}${online ? `. La devolución al Cliente final la gestiona ${CHANNELS[s.ch].name}` : ''}</dd>` : ''}
      </dl></div>
    </div></td></tr>`;
  }

  function renderSales() {
    const list = filtered();
    const v = valid(list);
    const total = sum(list);
    const onlineTotal = sum(list.filter(s => s.ch !== 'local'));
    const rows = list.map(s => {
      const online = s.ch !== 'local';
      const open = S.open === s.id;
      return `<tr class="${s.status === 'void' ? 'is-void' : ''}">
        <td class="num">${s.time}<span class="m-sub">${online ? `#${s.order} · ${typeOf(s)}` : s.who}</span></td>
        <td>${chChip(s.ch)}</td>
        <td class="who s-hide">${online ? `Pedido #${s.order}<small>${typeOf(s)}</small>` : `${s.who}<small>${s.receipt}</small>`}</td>
        <td class="s-hide">${s.method}</td>
        <td>${s.status === 'ok' ? '<span class="st st-ok">Completada</span>' : '<span class="st st-void">Anulada</span>'}</td>
        <td class="amt">${money(s.amount)}</td>
        <td><button class="btn btn-ghost btn-sm row-btn" data-action="toggle" data-id="${s.id}" aria-expanded="${open}" ${open ? `aria-controls="d-${s.id}"` : ''} aria-label="${open ? 'Ocultar' : 'Ver'} detalle: ${s.time}, ${CHANNELS[s.ch].name}, ${money(s.amount)}">${open ? 'Ocultar' : 'Ver detalle'}</button></td>
      </tr>${open ? detailRow(s) : ''}`;
    }).join('');
    return `
      <div class="page-head"><div><h1 class="page-title">Resumen de ventas</h1><p class="page-sub">${STORE} · ${PERIOD[S.date]}. Cada pedido online pagado es una venta, separada por canal.</p></div></div>
      <details class="filters" ${wide() || S.filtersOpen ? 'open' : ''} id="filtersBox"><summary><h2 id="fTitle"><i data-lucide="sliders-horizontal" class="icon icon-sm"></i>Filtros${activeFilters() ? ` <span class="pill-count">${activeFilters()}</span>` : ''}</h2></summary>
        <div class="filter-row">
          <div class="field f-search"><label class="field-label" for="fQuery">Pedido, código o boleta</label><input class="input" id="fQuery" type="search" data-action="fq" placeholder="Ej: A-1046 o 230 213" value="${esc(S.query)}"></div>
          <div class="field"><label class="field-label" for="fDate">Fecha</label><select class="select" id="fDate" data-action="f" data-k="date"><option value="hoy" ${S.date === 'hoy' ? 'selected' : ''}>Hoy</option><option value="ayer" ${S.date === 'ayer' ? 'selected' : ''}>Ayer</option><option value="7" ${S.date === '7' ? 'selected' : ''}>Últimos 7 días</option></select></div>
          <div class="field"><label class="field-label" for="fCanal">Canal</label><select class="select" id="fCanal" data-action="f" data-k="canal">
            <option value="todos">Todos los canales</option><option value="local" ${S.canal === 'local' ? 'selected' : ''}>En el local</option><option value="amipass" ${S.canal === 'amipass' ? 'selected' : ''}>Tienda online</option>
            ${S.multi ? `<option value="online" ${S.canal === 'online' ? 'selected' : ''}>Todo lo online</option><option value="mkt" ${S.canal === 'mkt' ? 'selected' : ''}>Marketplaces (futuro)</option>` + MKT.map(k => `<option value="${k}" ${S.canal === k ? 'selected' : ''}>${CHANNELS[k].name} (futuro)</option>`).join('') : ''}
          </select></div>
          <div class="field"><label class="field-label" for="fMethod">Medio de pago</label><select class="select" id="fMethod" data-action="f" data-k="method">${METHODS.filter(m => S.multi || m !== 'Pagado en el canal').map(m => `<option ${S.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
          <button class="btn btn-secondary" data-action="clear" ${activeFilters() ? '' : 'disabled'}>Limpiar filtros</button>
        </div>
      </details>
      <div class="metrics">
        <div class="metric"><span>Ventas</span><b>${money(total)}</b><small>${S.canal === 'todos' ? `${money(onlineTotal)} online` : 'según el canal elegido'}</small></div>
        <div class="metric"><span>Transacciones</span><b>${v.length}</b><small>${list.length - v.length ? (list.length - v.length === 1 ? '1 anulada no suma' : `${list.length - v.length} anuladas no suman`) : 'sin anuladas'}</small></div>
        <div class="metric"><span>Ticket Promedio</span><b>${v.length ? money(total / v.length) : '$0'}</b><small>sobre ventas completadas</small></div>
      </div>
      ${splitBlock()}
      <p class="till-note"><i data-lucide="info" class="icon icon-sm"></i>Las ventas online no pasan por la caja: no entran al cierre de caja y no emiten boleta, porque van en tu Factura Comercio a amiPASS.</p>
      <div class="sales-head"><h2 id="sTitle">Ventas <span class="muted num">(${list.length})</span></h2><button class="btn btn-secondary btn-sm" data-action="outside" data-label="Exportar Excel con los filtros aplicados" ${list.length ? '' : 'disabled'}><i data-lucide="file-spreadsheet" class="icon icon-sm"></i>Exportar Excel (con filtros)</button></div>
      ${list.length ? `<table class="sales" aria-labelledby="sTitle"><thead><tr><th scope="col">Hora</th><th scope="col">Canal</th><th scope="col" class="s-hide">Caja o pedido</th><th scope="col" class="s-hide">Medio de pago</th><th scope="col">Estado</th><th scope="col" style="text-align:right">Monto</th><th scope="col"><span class="sr-only">Detalle</span></th></tr></thead><tbody>${rows}</tbody></table>`
        : `<div class="inbox-empty"><i data-lucide="calendar-x" class="icon"></i><h3>Sin ventas para estos filtros</h3><p>No hay ventas que coincidan con el período, canal, medio de pago o búsqueda elegidos.</p><button class="btn btn-secondary btn-sm mt-12" data-action="clear">Limpiar filtros</button></div>`}
`;
  }

  function activeFilters() { return (S.canal !== 'todos') + (S.method !== 'Todos los medios') + (S.date !== 'hoy') + (!!S.query.trim()); }
  function announceResult() { const l = filtered(); announce(`Mostrando ${l.length} ${l.length === 1 ? 'venta' : 'ventas'}${S.canal !== 'todos' ? ` de ${S.canal === 'mkt' ? 'marketplaces' : S.canal === 'online' ? 'todo lo online' : CHANNELS[S.canal].name}` : ''}, ${money(sum(l))} en ventas completadas.`); }
  function toast(title, text) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast info';
    el.innerHTML = `<i data-lucide="info" class="icon icon-sm"></i><div><b>${title}</b>${text ? `<span>${text}</span>` : ''}</div>`;
    box.appendChild(el); while (box.children.length > 2) box.firstElementChild.remove();
    icons(); setTimeout(() => el.remove(), 5000);
  }
  function icons() { if (window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } }); }
  function syncSidebar() { const sb = $('#sidebar'); if (!hasFixedSidebar() && !sb.classList.contains('open')) sb.setAttribute('inert', ''); else sb.removeAttribute('inert'); }
  function renderDev() {
    $('#devPanel').innerHTML = `<h3>Escenarios del prototipo</h3><p>Solo para validar. No es parte del diseño.</p>
      <div class="dev-group"><b>Canales</b><div class="chips"><button class="chip" data-action="dev-multi" data-v="0" aria-pressed="${!S.multi}">Solo amiPASS (release 1)</button><button class="chip" data-action="dev-multi" data-v="1" aria-pressed="${S.multi}">Multicanal (futuro)</button></div></div>
      <div class="dev-group"><b>Despacho del local</b><div class="chips"><button class="chip" data-action="dev-desp" data-v="propio" aria-pressed="${S.despacho === 'propio'}">Despacho propio</button><button class="chip" data-action="dev-desp" data-v="amipass" aria-pressed="${S.despacho === 'amipass'}">Despacho con amiPASS</button></div></div>`;
  }
  function render(focusSel) {
    renderNav();
    $('#view').innerHTML = renderSales();
    renderDev(); window.Shell.render(); syncSidebar(); icons();
    if (focusSel) { const el = document.querySelector(focusSel); el && el.focus(); }
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const a = t.dataset.action;
    if (a === 'outside') toast(t.dataset.label, 'Fuera del alcance de este prototipo.');
    else if (a === 'canal') { S.canal = S.canal === t.dataset.v ? 'todos' : t.dataset.v; S.open = null; render(`[data-action="canal"][data-v="${S.canal === 'todos' ? t.dataset.v : t.dataset.v}"]`); if (!document.activeElement || document.activeElement === document.body) { const f = document.querySelector('[data-action="canal"]'); f && f.focus(); } announceResult(); }
    else if (a === 'toggle') { S.open = S.open === t.dataset.id ? null : t.dataset.id; render(`[data-action="toggle"][data-id="${t.dataset.id}"]`); }
    else if (a === 'clear') { S.canal = 'todos'; S.method = 'Todos los medios'; S.date = 'hoy'; S.query = ''; S.open = null; render('#fQuery'); announceResult(); }
    else if (a === 'open-menu') { $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); syncSidebar(); const f = $('#sidebar').querySelector('a, button'); f && f.focus(); }
    else if (a === 'close-menu') { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); syncSidebar(); }
    else if (a === 'toggle-dev') { S.devOpen = !S.devOpen; $('#devPanel').classList.toggle('show', S.devOpen); t.setAttribute('aria-expanded', S.devOpen); }
    else if (a === 'dev-desp') { S.despacho = t.dataset.v; render(); }
    else if (a === 'dev-multi') { S.multi = t.dataset.v === '1'; if (!S.multi && (S.canal === 'mkt' || S.canal === 'online' || (CHANNELS[S.canal] && CHANNELS[S.canal].future))) S.canal = 'todos'; window.Shell.setMultichannel(S.multi); render(); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.action === 'f') { S[t.dataset.k] = t.value; S.open = null; render(`#${t.id}`); announceResult(); }
  });
  let qt;
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.action !== 'fq') return;
    S.query = t.value; clearTimeout(qt);
    qt = setTimeout(() => { const caret = t.selectionStart; render('#fQuery'); const el = $('#fQuery'); if (el) el.setSelectionRange(caret, caret); announceResult(); }, 250);
  });
  document.addEventListener('toggle', e => { if (e.target.id === 'filtersBox') S.filtersOpen = e.target.open; }, true);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if ($('#sidebar').classList.contains('open')) { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); syncSidebar(); }
    else if (S.devOpen) { S.devOpen = false; $('#devPanel').classList.remove('show'); $('#devFab').setAttribute('aria-expanded', 'false'); $('#devFab').focus(); }
  });
  let lastWide = wide();
  window.addEventListener('resize', () => { syncSidebar(); if (wide() !== lastWide) { lastWide = wide(); render(); } });

  window.Shell.init({ headerEl: $('#gh'), title: STORE, multichannel: S.multi, pedidosHref: 'pedidos.html', getPending: () => { try { return { count: +(localStorage.getItem('amipos-proto-pending') || 0) }; } catch (err) { return { count: 0 }; } } });
  render();
})();
