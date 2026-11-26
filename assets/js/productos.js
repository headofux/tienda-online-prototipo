/* Producto online · amiPOS Global — prototipo etapa 3.
   "Vender online", grupos de opciones (modelo ACS-612), copiar grupos, vista del Cliente final e IA (plan Pro).
   Front-only: datos de ejemplo en memoria.
   URL: ?location=producto|aparte&plan=pro|standar&ai=ok|error&view=catalogo|producto|opciones&id=p1 */

(() => {
  'use strict';

  const $ = s => document.querySelector(s);
  const STORE = 'Sanguchería El Roble';
  const money = v => '$' + Math.round(+v || 0).toLocaleString('es-CL');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const isMobile = () => window.matchMedia('(max-width: 767px)').matches;
  const hasFixedSidebar = () => window.matchMedia('(min-width: 1367px)').matches;
  let uid = 100;
  const nid = p => `${p}${uid++}`;

  // ───────── Datos de ejemplo ─────────
  const opt = (name, price = '', avail = true) => ({ id: nid('o'), name, price: String(price), avail });
  const grp = (name, multi, required, max, options) => ({ id: nid('g'), name, multi, required, max, options });
  const PRODUCTS = [
    { id: 'p1', name: 'Hamburguesa El Roble', cat: 'Sándwiches', price: 6490, online: true, food: true, photo: false, desc: 'Hamburguesa a la plancha con lechuga y tomate.', groups: [
      grp('Carne', false, true, 1, [opt('Vacuno'), opt('Pollo'), opt('Angus', 2000)]),
      grp('Queso', false, false, 1, [opt('Cheddar'), opt('Mantecoso'), opt('Sin queso')]),
      grp('Extras', true, false, 3, [opt('Tocino', 1000), opt('Queso extra', 700), opt('Palta', 800, false), opt('Huevo frito', 600)]),
    ] },
    { id: 'p2', name: 'Churrasco italiano', cat: 'Sándwiches', price: 6990, online: true, food: true, photo: true, desc: 'Churrasco de vacuno con tomate, palta y mayonesa casera.', groups: [
      grp('Pan', false, true, 1, [opt('Frica'), opt('Marraqueta'), opt('Integral', 300)]),
    ] },
    { id: 'p3', name: 'Completo italiano', cat: 'Completos', price: 2990, online: true, food: true, photo: true, desc: 'Vienesa con tomate, palta y mayonesa.', groups: [] },
    { id: 'p4', name: 'Papas fritas medianas', cat: 'Acompañamientos', price: 2990, online: true, food: true, photo: false, desc: '', groups: [
      grp('Salsas', true, false, 2, [opt('Mayonesa'), opt('Kétchup'), opt('Mostaza'), opt('Ají')]),
    ] },
    { id: 'p5', name: 'Bebida lata 350 ml', cat: 'Bebidas', price: 1490, online: true, food: true, photo: true, desc: '', groups: [
      grp('Sabor', false, true, 1, [opt('Coca-Cola'), opt('Coca-Cola Zero'), opt('Sprite'), opt('Fanta')]),
    ] },
    { id: 'p6', name: 'Kuchen de manzana', cat: 'Postres', price: 2590, online: false, food: true, photo: true, desc: 'Kuchen casero de manzana.', groups: [] },
  ];

  // ───────── Estado ─────────
  const q = new URLSearchParams(location.search);
  const S = {
    view: q.get('view') || 'producto',
    location: q.get('location') === 'aparte' ? 'aparte' : 'producto',
    plan: q.get('plan') === 'standar' ? 'STANDAR' : 'PRO',
    aiOutcome: q.get('ai') === 'error' ? 'error' : 'ok',
    id: q.get('id') || 'p1',
    draft: null,
    openGroups: new Set(),
    activeGroup: null,
    pv: {},                 // selección en la vista del Cliente final: groupId -> [optionId]
    pvOpen: new Set(),
    ai: null,
    devOpen: false,
    pendingNav: null,
    lastFocus: null,
    saveError: false,
    fresh: new Set(),        // grupos recién creados: no se muestran errores hasta que se editen o se intente guardar
    picked: new Set(),       // selección en el catálogo para acciones en lote
  };
  const wide = () => window.matchMedia('(min-width: 900px)').matches;
  const product = () => PRODUCTS.find(p => p.id === S.id);
  function loadDraft() {
    S.draft = clone(product());
    S.openGroups = new Set(S.draft.groups.slice(0, 1).map(g => g.id));
    S.activeGroup = S.draft.groups[0] ? S.draft.groups[0].id : null;
    S.pv = {}; S.pvOpen = new Set();
    S.ai = { state: 'idle', ingredients: '', parts: { desc: true, photo: true }, proposal: null, decided: { desc: null, photo: null } };
    S.saveError = false;
    S.fresh = new Set();
  }
  const dirty = () => S.draft && JSON.stringify(S.draft) !== JSON.stringify(product());

  // ───────── Reglas del grupo (ACS-612) ─────────
  function ruleText(g) {
    if (g.multi) return g.required ? `Obligatorio · Selecciona hasta ${g.max}` : `Selecciona hasta ${g.max}`;
    return g.required ? 'Obligatorio · Elige 1' : 'Opcional · Elige 1';
  }
  function issues(g) {
    const out = [];
    const avail = g.options.filter(o => o.avail);
    if (!g.name.trim()) out.push({ k: 'error', t: 'Ponle un nombre al grupo (por ejemplo, "Tipo de pan").' });
    if (!g.options.length) out.push({ k: 'error', t: 'Agrega al menos una opción.' });
    if (g.options.some(o => !o.name.trim())) out.push({ k: 'error', t: 'Hay una opción sin nombre.' });
    if (g.multi && g.max > g.options.length && g.options.length) out.push({ k: 'error', t: `El máximo (${g.max}) no puede ser mayor que la cantidad de opciones (${g.options.length}).` });
    if (!g.multi && g.options.length === 1) out.push({ k: 'warn', t: 'Con una sola opción, el Cliente final no tiene nada que elegir.' });
    if (g.required && g.options.length && !avail.length) out.push({ k: 'warn', t: 'Todas las opciones están pausadas: el producto no se puede pedir online.' });
    if (g.multi && avail.length && g.max > avail.length) out.push({ k: 'warn', t: `Hoy solo hay ${avail.length} ${avail.length === 1 ? 'opción disponible' : 'opciones disponibles'}: el Cliente final podrá elegir hasta ${avail.length}.` });
    return out;
  }
  const errorsOf = d => d.groups.flatMap(g => issues(g).filter(i => i.k === 'error').map(i => ({ g, ...i })));
  function summaryLine(g) {
    const paused = g.options.filter(o => !o.avail).length;
    return `${ruleText(g)} · ${g.options.length} ${g.options.length === 1 ? 'opción' : 'opciones'}${paused ? ` (${paused} ${paused === 1 ? 'pausada' : 'pausadas'})` : ''}`;
  }

  // ───────── Menú ─────────
  function renderNav() {
    const out = l => `<button class="nav-item" data-action="outside" data-label="${l}">${l}</button>`;
    $('#nav').innerHTML = `
      <a class="nav-item" href="pedidos.html?view=inicio"><i data-lucide="house" class="icon icon-sm"></i>Inicio</a>
      <details class="nav-group">
        <summary>Impulsa tus ventas<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Promociones')}${out('Fidelización')}
          <a class="nav-item" href="index.html?progress=publicada">Tienda online <span class="nav-tag live">Publicada</span></a>
          <a class="nav-item" href="pedidos.html">Mis pedidos</a>
        </div>
      </details>
      <details class="nav-group" open>
        <summary>Administra tu negocio<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Gestión de caja')}
          <button class="nav-item active" data-action="nav-catalog" aria-current="page">Gestión de productos</button>
          <a class="nav-item" href="ventas.html">Resumen de ventas</a></div>
      </details>
      <details class="nav-group">
        <summary>Mi cuenta<i data-lucide="chevron-right" class="icon icon-sm chev"></i></summary>
        <div class="nav-sub">${out('Mis locales')}</div>
      </details>`;
    $('#planPill').innerHTML = `Suscripción: <b>Plan ${S.plan === 'PRO' ? 'Pro' : 'Standard'}</b>`;
  }

  // ───────── Catálogo ─────────
  function renderCatalog() {
    const rows = PRODUCTS.map(p => `<tr class="${S.picked.has(p.id) ? 'is-picked' : ''}">
      <td class="pick-cell"><input type="checkbox" data-action="pick" data-id="${p.id}" ${S.picked.has(p.id) ? 'checked' : ''} aria-label="Seleccionar ${p.name}"></td>
      <td><span class="p-name">${p.name}</span><div class="field-help">${p.cat}</div></td>
      <td class="num c-hide">${money(p.price)}</td>
      <td>${p.online ? '<span class="cat-tag on">Se vende online</span>' : '<span class="cat-tag off">Solo en local</span>'}${p.online && !p.food ? '<div class="field-help">Sin saldo de alimentación</div>' : ''}</td>
      <td class="c-hide">${p.groups.length ? `${p.groups.length} ${p.groups.length === 1 ? 'grupo' : 'grupos'} de opciones` : '<span class="muted">Sin opciones</span>'}</td>
      <td><div class="p-actions">
        <button class="btn btn-secondary btn-sm" data-action="open-product" data-id="${p.id}"><i data-lucide="pencil" class="icon icon-xs"></i>Editar</button>
        ${S.location === 'aparte' ? `<button class="btn btn-secondary btn-sm" data-action="open-options" data-id="${p.id}"><i data-lucide="list-checks" class="icon icon-xs"></i>Opciones</button>` : ''}
      </div></td></tr>`).join('');
    return `<div class="page-head"><div><h1 class="page-title">Gestión de productos</h1><p class="page-sub">Versión simplificada del catálogo actual, para entrar a cada producto.</p></div></div>
      <div class="bulk-bar" ${S.picked.size ? '' : 'hidden'} role="region" aria-label="Acciones en lote"><b class="num">${S.picked.size} ${S.picked.size === 1 ? 'producto seleccionado' : 'productos seleccionados'}</b>
        <button class="btn btn-secondary btn-sm" data-action="bulk-online" data-v="1"><i data-lucide="shopping-bag" class="icon icon-sm"></i>Vender online</button>
        <button class="btn btn-secondary btn-sm" data-action="bulk-online" data-v="0">Solo en local</button>
        <button class="btn btn-ghost btn-sm" data-action="bulk-clear">Quitar selección</button></div>
      <table class="catalog"><thead><tr><th scope="col" class="pick-cell"><input type="checkbox" data-action="pick-all" ${S.picked.size === PRODUCTS.length ? 'checked' : ''} aria-label="Seleccionar todos"></th><th scope="col">Producto</th><th scope="col" class="c-hide">Precio</th><th scope="col">Venta online</th><th scope="col" class="c-hide">Opciones</th><th scope="col"><span class="sr-only">Acciones</span></th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  // ───────── Editor de grupos ─────────
  function groupCard(g, i, n) {
    const open = S.openGroups.has(g.id);
    const iss = shownIssues(g);
    const hasErr = iss.some(x => x.k === 'error');
    const showErr = !S.fresh.has(g.id) || S.saveError;
    const nameErr = showErr && !g.name.trim();
    const opts = g.options.map((o, oi) => `
      <div class="opt ${o.avail ? '' : 'is-paused'}" data-opt="${o.id}">
        <input class="input ${showErr && !o.name.trim() ? 'invalid' : ''}" ${showErr && !o.name.trim() ? 'aria-invalid="true"' : ''} aria-label="Nombre de la opción ${oi + 1} de ${esc(g.name || 'este grupo')}" data-action="opt-name" data-g="${g.id}" data-o="${o.id}" value="${esc(o.name)}" placeholder="Nombre de la opción">
        <div class="input-money"><span>+$</span><input class="input num" inputmode="numeric" aria-label="Precio extra de ${esc(o.name || 'la opción')}" data-action="opt-price" data-g="${g.id}" data-o="${o.id}" value="${esc(o.price)}" placeholder="Sin costo"></div>
        <label class="opt-avail"><input type="checkbox" data-action="opt-avail" data-g="${g.id}" data-o="${o.id}" ${o.avail ? 'checked' : ''} aria-label="Disponible: ${esc(o.name || 'opción')}"><span aria-hidden="true">Disponible</span></label>
        <div class="opt-tools">
          <button class="icon-btn" data-action="opt-move" data-g="${g.id}" data-o="${o.id}" data-dir="-1" ${oi === 0 ? 'disabled' : ''} aria-label="Subir ${esc(o.name || 'opción')}"><i data-lucide="arrow-up" class="icon icon-sm"></i></button>
          <button class="icon-btn" data-action="opt-move" data-g="${g.id}" data-o="${o.id}" data-dir="1" ${oi === g.options.length - 1 ? 'disabled' : ''} aria-label="Bajar ${esc(o.name || 'opción')}"><i data-lucide="arrow-down" class="icon icon-sm"></i></button>
          <button class="icon-btn" data-action="opt-del" data-g="${g.id}" data-o="${o.id}" aria-label="Quitar ${esc(o.name || 'opción')}"><i data-lucide="trash-2" class="icon icon-sm"></i></button>
        </div>
      </div>`).join('');
    return `<section class="grp ${open ? 'is-open' : ''} ${S.activeGroup === g.id ? 'is-active' : ''} ${hasErr ? 'has-error' : ''}" id="grp-${g.id}" aria-labelledby="gt-${g.id}">
      <div class="grp-head">
        <button class="grp-toggle" data-action="grp-toggle" data-g="${g.id}" aria-expanded="${open}" aria-controls="gb-${g.id}">
          <i data-lucide="chevron-right" class="icon icon-sm chev"></i>
          <span><span class="grp-title" id="gt-${g.id}">${esc(g.name) || '<span class="muted">Grupo sin nombre</span>'}</span>
          <span class="grp-rule" data-rule="${g.id}">${g.options.some(o => !o.avail) ? '' : ''}${hasErr ? `<span class="warn-text">${iss.filter(x => x.k === 'error').length} por corregir</span> · ` : ''}${summaryLine(g)}</span></span>
        </button>
        <div class="grp-tools">
          <button class="icon-btn" data-action="grp-move" data-g="${g.id}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir grupo ${esc(g.name)}"><i data-lucide="arrow-up" class="icon icon-sm"></i></button>
          <button class="icon-btn" data-action="grp-move" data-g="${g.id}" data-dir="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Bajar grupo ${esc(g.name)}"><i data-lucide="arrow-down" class="icon icon-sm"></i></button>
          <button class="icon-btn" data-action="grp-dup" data-g="${g.id}" aria-label="Duplicar grupo ${esc(g.name || 'sin nombre')}"><i data-lucide="copy-plus" class="icon icon-sm"></i></button>
          <button class="icon-btn" data-action="grp-del" data-g="${g.id}" aria-label="Quitar grupo ${esc(g.name || 'sin nombre')}"><i data-lucide="trash-2" class="icon icon-sm"></i></button>
        </div>
      </div>
      <div class="grp-body" id="gb-${g.id}">
        <div class="grp-settings">
          <div class="field" style="margin:0"><label class="field-label" for="gn-${g.id}">Nombre del grupo</label>
            <input class="input ${nameErr ? 'invalid' : ''}" id="gn-${g.id}" data-action="grp-name" data-g="${g.id}" value="${esc(g.name)}" placeholder="Por ejemplo, Tipo de pan" ${nameErr ? `aria-invalid="true" aria-describedby="gne-${g.id}"` : ''}>
            ${nameErr ? `<span class="field-error" id="gne-${g.id}"><i data-lucide="circle-alert" class="icon icon-sm"></i>Ponle un nombre al grupo</span>` : ''}</div>
          <div class="field" style="margin:0"><span class="field-label" id="gs-${g.id}">El Cliente final elige</span>
            <div class="seg" role="group" aria-labelledby="gs-${g.id}">
              <button data-action="grp-multi" data-g="${g.id}" data-v="0" aria-pressed="${!g.multi}">Una opción</button>
              <button data-action="grp-multi" data-g="${g.id}" data-v="1" aria-pressed="${g.multi}">Varias</button>
            </div></div>
          <label class="req-check"><input type="checkbox" data-action="grp-req" data-g="${g.id}" ${g.required ? 'checked' : ''}>Obligatorio</label>
        </div>
        ${g.multi ? `<div class="max-field lead"><span class="field-label" id="gm-${g.id}">Máximo que puede elegir</span>
          <div class="stepper" role="group" aria-labelledby="gm-${g.id}">
            <button data-action="grp-max" data-g="${g.id}" data-d="-1" ${g.max <= 1 ? 'disabled' : ''} aria-label="Bajar máximo"><i data-lucide="minus" class="icon icon-sm"></i></button>
            <output aria-live="polite">${g.max}</output>
            <button data-action="grp-max" data-g="${g.id}" data-d="1" ${g.max >= Math.max(1, g.options.length) ? 'disabled' : ''} aria-label="Subir máximo"><i data-lucide="plus" class="icon icon-sm"></i></button>
          </div></div>` : ''}
        <div class="opt-head" aria-hidden="true"><span>Opción</span><span>Precio extra</span><span>Estado</span><span></span></div>
        <div class="opts">${opts}</div>
        <div class="btn-row mt-8"><button class="btn btn-ghost btn-sm" data-action="opt-add" data-g="${g.id}"><i data-lucide="plus" class="icon icon-sm"></i>Agregar opción</button></div>
        <div class="grp-issues" data-issues="${g.id}" aria-live="polite">${issuesHtml(g)}</div>
      </div>
    </section>`;
  }
  const shownIssues = g => (S.fresh.has(g.id) && !S.saveError) ? [] : issues(g);
  const issuesHtml = g => shownIssues(g).map(x => `<div class="grp-issue ${x.k}"><i data-lucide="${x.k === 'error' ? 'circle-alert' : 'triangle-alert'}" class="icon icon-sm"></i>${x.t}</div>`).join('');

  function groupsEditor() {
    const d = S.draft;
    const others = PRODUCTS.some(p => p.id !== d.id && p.groups.length);
    const H = S.view === 'opciones' ? 'h2' : 'h3';
    return `<div class="groups-toolbar"><${H} class="groups-title">Grupos de opciones</${H}>
        ${others ? '<button class="btn btn-secondary btn-sm" data-action="copy-open"><i data-lucide="copy" class="icon icon-sm"></i>Copiar grupos de…</button>' : ''}
        <button class="btn btn-secondary btn-sm" data-action="grp-add"><i data-lucide="plus" class="icon icon-sm"></i>Agregar grupo</button></div>
      <p class="field-help lead">El Cliente final elige entre estas opciones antes de agregar el producto al carro. Lo mismo llega en el pedido y en la comanda.</p>
      ${d.groups.length ? `<div class="groups">${d.groups.map((g, i) => groupCard(g, i, d.groups.length)).join('')}</div>`
        : `<div class="groups-empty"><b>Este producto no tiene opciones</b>Se agrega directo al carro. Si el Cliente final debe elegir algo (pan, carne, sabor), agrega un grupo.</div>`}`;
  }

  // ───────── Vista del Cliente final ─────────
  function pvTotal(d) {
    let t = +d.price;
    d.groups.forEach(g => (S.pv[g.id] || []).forEach(oid => { const o = g.options.find(x => x.id === oid); if (o && o.avail) t += +o.price || 0; }));
    return t;
  }
  function renderPreview() {
    const d = S.draft;
    if (!d.online) return `<div class="pv"><div class="pv-off"><b>Este producto no se vende online.</b><br>Activa "Vender online" para que aparezca en la app amiPASS.</div></div>`;
    const missing = d.groups.filter(g => g.required && g.options.some(o => o.avail) && !(S.pv[g.id] || []).length);
    const blocked = d.groups.filter(g => g.required && g.options.length && !g.options.some(o => o.avail));
    const groups = d.groups.filter(g => g.options.length).map(g => {
      const sel = (S.pv[g.id] || []).filter(oid => g.options.some(o => o.id === oid && o.avail));
      const open = S.pvOpen.has(g.id) || S.activeGroup === g.id;
      const names = sel.map(oid => g.options.find(o => o.id === oid).name);
      const ruleCls = sel.length && (g.required || g.multi) ? 'done' : g.required ? 'req' : '';
      const rule = ruleText(g);
      const full = g.multi && sel.length >= g.max;
      return `<div class="pv-grp ${S.activeGroup === g.id ? 'is-editing' : ''}">
        <button class="pv-grp-head" data-action="pv-toggle" data-g="${g.id}" aria-expanded="${open}"><span><b>${esc(g.name) || 'Grupo sin nombre'}</b>${names.length ? `<span class="pv-sel">${esc(names.join(', '))}</span>` : ''}</span><span class="pv-rule ${ruleCls}">${rule}</span></button>
        ${open ? `<div class="pv-opts" role="group" aria-label="${esc(g.name)}">${g.options.map(o => {
          const on = sel.includes(o.id);
          const off = !o.avail || (full && !on);
          return `<label class="pv-opt ${!o.avail ? 'off' : ''}"><input type="${g.multi ? 'checkbox' : 'radio'}" name="pv-${g.id}" data-action="pv-pick" data-g="${g.id}" data-o="${o.id}" ${on ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${esc(o.name) || 'Opción sin nombre'}</span><span>${!o.avail ? 'No disponible' : +o.price ? `+${money(o.price)}` : ''}</span></label>`;
        }).join('')}</div>` : ''}
      </div>`;
    }).join('');
    return `<div class="pv">
      <div class="pv-top">${d.photo ? `<div class="pv-photo">${d.photo === 'ai' ? 'Foto generada con IA' : 'Foto del producto'}</div>` : ''}<b>${esc(d.name)}</b><p>${esc(d.desc) || '<span class="muted">Sin descripción</span>'}</p><p class="num"><b>${money(d.price)}</b></p></div>
      ${groups}
      <div class="pv-foot"><button class="btn btn-primary" ${missing.length || blocked.length ? 'disabled' : ''}>Agregar al carro · <span class="num">${money(pvTotal(d))}</span></button>
        ${blocked.length ? `<p class="pv-msg">No se puede pedir: ${blocked.map(g => esc(g.name)).join(', ')} no tiene opciones disponibles.</p>` : missing.length ? `<p class="pv-msg">Falta elegir: ${missing.map(g => esc(g.name)).join(', ')}</p>` : ''}</div>
    </div>`;
  }
  function previewBlock() {
    return `<aside class="preview" aria-labelledby="pvTitle">
      <div class="preview-head"><h2 id="pvTitle">Así lo verá el Cliente final</h2><button class="btn btn-ghost btn-sm" data-action="pv-reset">Reiniciar</button></div>
      <p class="preview-note">Vista de referencia para revisar tus opciones. El diseño final de la app amiPASS lo define el equipo de la app amiPASS (ACS-612).</p>
      <div id="pvBody">${renderPreview()}</div>
    </aside>`;
  }

  // ───────── IA (solo plan Pro) ─────────
  function aiCard() {
    if (S.plan !== 'PRO') return '';
    const a = S.ai, d = S.draft;
    const canGen = a.ingredients.trim() && (a.parts.desc || a.parts.photo);
    let body = '';
    if (a.state === 'loading') body = `<div class="ai-loading" role="status"><span class="spinner" aria-hidden="true"></span>Generando ${a.parts.desc && a.parts.photo ? 'descripción y foto' : a.parts.desc ? 'descripción' : 'foto'}. Toma entre 30 segundos y 1 minuto; puedes seguir editando.</div>`;
    if (a.state === 'error') body = `<div class="banner banner-warn" role="alert"><i data-lucide="circle-alert" class="icon"></i><div><b>No pudimos generar el contenido.</b><p>No se cambió nada en tu producto. Vuelve a intentarlo con "Generar propuesta".</p></div></div>`;
    else if (a.state === 'done') {
      const part = (k, title, current, proposal) => {
        const dec = a.decided[k];
        return `<div class="ai-cmp"><h4>${title}${dec === 'ok' ? `<span class="ai-done ok"><i data-lucide="check" class="icon icon-xs"></i>Aceptada · se guarda con "Guardar cambios"</span><button class="link" data-action="ai-undo" data-k="${k}">Deshacer</button>` : dec === 'no' ? '<span class="ai-done no">Descartada</span>' : ''}</h4>
          <div class="ai-cols"><div class="ai-col"><small>Guardado hoy</small>${current}</div><div class="ai-col prop"><small>Propuesta</small>${proposal}</div></div>
          ${dec ? '' : `<div class="ai-actions"><button class="btn btn-primary btn-sm" data-action="ai-accept" data-k="${k}">Usar ${k === 'desc' ? 'esta descripción' : 'esta foto'}</button><button class="btn btn-ghost btn-sm" data-action="ai-discard" data-k="${k}">Descartar</button></div>`}</div>`;
      };
      body = `<div class="ai-result">
        ${a.proposal.desc ? part('desc', 'Descripción', `<p>${esc(product().desc) || '<span class="muted">Sin descripción</span>'}</p>`, `<p>${esc(a.proposal.desc)}</p>`) : ''}
        ${a.proposal.photo ? part('photo', 'Foto', `<div class="ai-photo">${product().photo ? '<i data-lucide="image" class="icon"></i>Tu foto actual' : '<i data-lucide="image-off" class="icon"></i>Sin foto'}</div>`, `<div class="ai-photo"><i data-lucide="sparkles" class="icon"></i>Foto propuesta por IA<br>(en el prototipo no se genera una imagen real)</div>`) : ''}
        <div class="btn-row"><button class="btn btn-ghost btn-sm" data-action="ai-reset"><i data-lucide="refresh-cw" class="icon icon-sm"></i>Generar otra vez</button></div>
      </div>`;
    }
    return `<section class="card ai-card" aria-labelledby="aiTitle">
      <div class="card-head"><i data-lucide="sparkles" class="icon"></i><h2 id="aiTitle">Descripción y foto con IA</h2><span class="badge badge-info">Plan Pro</span>
        <p>Escribe los ingredientes y te proponemos un texto y una foto. Lo que aceptes pasa al borrador y se guarda con "Guardar cambios".</p></div>
      <div class="card-body">
        ${a.state === 'idle' || a.state === 'error' ? `
        <div class="field"><label class="field-label" for="aiIng">Ingredientes</label>
          <textarea class="input" id="aiIng" data-action="ai-ing" placeholder="Por ejemplo: carne de vacuno 180 g, queso cheddar, lechuga, tomate, pan brioche">${esc(a.ingredients)}</textarea>
          <span class="field-help">Los usamos solo para generar la propuesta; no se guardan en el producto.</span></div>
        <div class="ai-parts" role="group" aria-label="Qué generar">
          <label class="req-check"><input type="checkbox" data-action="ai-part" data-k="desc" ${a.parts.desc ? 'checked' : ''}>Descripción</label>
          <label class="req-check"><input type="checkbox" data-action="ai-part" data-k="photo" ${a.parts.photo ? 'checked' : ''}>Foto</label>
        </div>
        ${d.photo && a.parts.photo ? '<p class="field-help lead">Usaremos tu foto actual como referencia, para que la propuesta se parezca a tu plato real.</p>' : ''}
        <button class="btn btn-primary" data-action="ai-gen" ${canGen ? '' : 'disabled'} aria-describedby="aiHint"><i data-lucide="sparkles" class="icon icon-sm"></i>Generar propuesta</button>
        <span class="field-help" id="aiHint">${canGen ? '' : 'Escribe los ingredientes y elige al menos una parte.'}</span>` : ''}
        ${body}
      </div>
    </section>`;
  }

  // ───────── Páginas ─────────
  function saveBar() {
    const errs = errorsOf(S.draft);
    const msg = S.saveError && errs.length ? `<span class="msg err">Corrige ${errs.length} ${errs.length === 1 ? 'problema' : 'problemas'} en los grupos antes de guardar.</span>`
      : dirty() ? '<span class="msg dirty">Tienes cambios sin guardar</span>' : '<span class="msg">Todo guardado</span>';
    const pvBtn = !wide() && (S.view === 'opciones' || S.location === 'producto') ? '<button class="btn btn-secondary" data-action="pv-sheet"><i data-lucide="eye" class="icon icon-sm"></i>Ver como Cliente final</button>' : '';
    return `<div class="save-bar" id="saveBar">${msg}${pvBtn}<button class="btn btn-secondary" data-action="discard" ${dirty() ? '' : 'disabled'}>Descartar</button><button class="btn btn-primary" data-action="save" ${dirty() ? '' : 'disabled'}><i data-lucide="save" class="icon icon-sm"></i>Guardar cambios</button></div>`;
  }
  function onlineToggle() {
    const d = S.draft;
    return `<label class="online-toggle ${d.online ? 'is-on' : ''}"><input type="checkbox" data-action="online" ${d.online ? 'checked' : ''}>
      <span><b>Vender online</b><small>Aparece en tu tienda de la app amiPASS al mismo precio que en el local.</small></span></label>
      ${d.online ? `<label class="online-toggle food-toggle mt-12 ${d.food ? 'is-on' : ''}"><input type="checkbox" data-action="food" ${d.food ? 'checked' : ''}>
      <span><b>Se puede pagar con saldo de alimentación</b><small>${d.food ? 'El Cliente final puede pagarlo con su bolsillo de alimentación de amiPASS.' : 'En la app amiPASS se paga solo con otro medio, como su tarjeta.'} Desactívalo en productos que no son alimentos, como alcohol, cigarros o artículos de aseo. En otras apps de venta no aplica.</small></span></label>` : ''}`;
  }
  function headFor(title, sub) {
    const d = S.draft;
    return `<p class="crumb"><button class="link" data-action="nav-catalog">Gestión de productos</button> / ${esc(product().name)}</p>
      <div class="page-head"><div><h1 class="page-title">${title}</h1><p class="page-sub">${sub}</p></div>${d.online ? '<span class="cat-tag on">Se vende online</span>' : '<span class="cat-tag off">Solo en local</span>'}</div>`;
  }

  function renderProduct() {
    const d = S.draft;
    const optionsBlock = S.location === 'producto'
      ? groupsEditor()
      : `<div class="mt-16"><b>Grupos de opciones</b><p class="field-help">${d.groups.length ? `${d.groups.length} ${d.groups.length === 1 ? 'grupo' : 'grupos'}: ${d.groups.map(g => esc(g.name)).join(', ')}.` : 'Este producto no tiene opciones.'}</p><button class="btn btn-secondary btn-sm mt-8" data-action="open-options" data-id="${d.id}"><i data-lucide="list-checks" class="icon icon-sm"></i>Editar opciones</button></div>`;
    return `${headFor(esc(product().name), 'Cada sección se guarda junta con "Guardar cambios".')}
      <div class="prod-page">
        <div class="prod-col">
          <section class="card" aria-labelledby="biTitle"><div class="card-head"><i data-lucide="info" class="icon"></i><h2 id="biTitle">Información básica</h2></div>
            <div class="card-body ro-grid">
              <div class="field" style="margin:0"><label class="field-label" for="fName">Nombre</label><input class="input" id="fName" data-action="f" data-k="name" value="${esc(d.name)}"></div>
              <div class="field" style="margin:0"><label class="field-label" for="fPrice">Precio de venta</label><div class="input-money"><span>$</span><input class="input num" id="fPrice" inputmode="numeric" data-action="f" data-k="price" value="${d.price}"></div></div>
              <div class="field full" style="margin:0"><label class="field-label" for="fDesc">Descripción</label><textarea class="input" id="fDesc" data-action="f" data-k="desc" maxlength="300">${esc(d.desc)}</textarea><span class="field-help">La ve el Cliente final en la app. Hasta 300 caracteres.</span></div>
              <div class="field full" style="margin:0"><span class="field-label">Categoría</span><p>${d.cat}</p></div>
            </div></section>
          <section class="card" aria-labelledby="voTitle"><div class="card-head"><i data-lucide="shopping-bag" class="icon"></i><h2 id="voTitle">Venta online</h2></div>
            <div class="card-body">${onlineToggle()}${optionsBlock}</div></section>
          ${aiCard()}
          ${saveBar()}
        </div>
        <div class="prod-col">
          <section class="card" aria-labelledby="imTitle"><div class="card-head"><i data-lucide="image" class="icon"></i><h2 id="imTitle">Imagen del producto</h2></div>
            <div class="card-body"><div class="img-box ${d.photo === 'ai' ? 'has-ai' : ''}">${d.photo === 'ai' ? 'Foto generada con IA (aceptada)' : d.photo ? 'Foto actual del producto' : S.plan === 'PRO' ? 'Sin foto. Súbela o genérala con IA.' : 'Sin foto.'}</div>
              <button class="btn btn-secondary btn-sm mt-12" data-action="outside" data-label="Subir foto"><i data-lucide="upload" class="icon icon-sm"></i>${d.photo ? 'Cambiar foto' : 'Subir foto'}</button></div></section>
          ${S.location === 'producto' && wide() ? previewBlock() : ''}
        </div>
      </div>`;
  }

  function renderOptions() {
    return `${headFor(`Opciones de ${esc(product().name)}`, 'Lo que el Cliente final elige antes de agregar este producto al carro.')}
      <div class="prod-page">
        <div class="prod-col"><section class="card"><div class="card-body">${onlineToggle()}${groupsEditor()}</div></section>${saveBar()}</div>
        ${wide() ? `<div class="prod-col">${previewBlock()}</div>` : ''}
      </div>`;
  }

  // ───────── Modales ─────────
  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    const f = [...$('#modal').querySelectorAll('button:not([disabled]), input:not([disabled]), select, textarea')];
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  function openModal(html, focusSel) {
    if (!$('#modal').classList.contains('show')) S.lastFocus = document.activeElement;
    const m = $('#modal');
    m.innerHTML = `<div class="modal">${html}</div>`;
    m.classList.add('show');
    document.querySelector('.app').setAttribute('inert', '');
    icons();
    const t = (focusSel && m.querySelector(focusSel)) || m.querySelector('.modal-foot .btn-primary') || m.querySelector('button');
    t && t.focus();
    m.addEventListener('keydown', trapFocus);
  }
  function closeModal(restore = true) {
    const m = $('#modal');
    m.classList.remove('show'); m.removeEventListener('keydown', trapFocus);
    document.querySelector('.app').removeAttribute('inert');
    setTimeout(() => { if (!m.classList.contains('show')) m.innerHTML = ''; }, 200);
    if (restore && S.lastFocus && document.contains(S.lastFocus)) S.lastFocus.focus();
  }
  function copyModal() {
    const others = PRODUCTS.filter(p => p.id !== S.draft.id && p.groups.length);
    S.copyFrom = others[0].id;
    const list = others.map(p => `<div><label class="check ${p.id === S.copyFrom ? 'is-on' : ''}"><input type="radio" name="copyFrom" value="${p.id}" data-action="copy-from" ${p.id === S.copyFrom ? 'checked' : ''}><span><b>${p.name}</b><small>${p.groups.map(g => g.name).join(', ')}</small></span></label>
      <div class="copy-groups" data-copy-groups="${p.id}" ${p.id === S.copyFrom ? '' : 'hidden'}>${p.groups.map(g => `<label><input type="checkbox" data-copy-g="${g.id}" checked>${g.name} <span class="muted">· ${ruleText(g)}</span></label>`).join('')}</div></div>`).join('');
    openModal(`<div class="modal-head"><h2 id="modalTitle">Copiar grupos de otro producto</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
      <div class="modal-body"><p>Se agregan como copias a ${esc(S.draft.name)}. Después puedes cambiarlas sin afectar el producto original.</p><fieldset class="fieldset-reset copy-list"><legend class="sr-only">Producto de origen</legend>${list}</fieldset></div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal">Cancelar</button><button class="btn btn-primary" data-action="copy-do">Copiar grupos</button></div>`, 'input[name="copyFrom"]:checked');
  }
  function leaveModal(target) {
    S.pendingNav = target;
    openModal(`<div class="modal-head"><h2 id="modalTitle">Tienes cambios sin guardar</h2></div>
      <div class="modal-body"><p>Si sales ahora, los cambios en ${esc(product().name)} se pierden.</p></div>
      <div class="modal-foot"><button class="btn btn-secondary" data-action="close-modal">Seguir editando</button><button class="btn btn-danger" data-action="leave-discard">Descartar y salir</button><button class="btn btn-primary" data-action="leave-save">Guardar y salir</button></div>`);
  }

  // ───────── Toasts y anuncios ─────────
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
  const announce = t => { const a = $('#announcer'); a.textContent = ''; setTimeout(() => { a.textContent = t; }, 50); };

  // ───────── Render ─────────
  function icons() { if (window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } }); }
  function syncSidebar() { const sb = $('#sidebar'); if (!hasFixedSidebar() && !sb.classList.contains('open')) sb.setAttribute('inert', ''); else sb.removeAttribute('inert'); }
  function renderDev() {
    const g = (label, key, opts) => `<div class="dev-group"><b>${label}</b><div class="chips">${opts.map(([v, t]) => `<button class="chip" data-action="dev" data-k="${key}" data-v="${v}" aria-pressed="${S[key] === v}">${t}</button>`).join('')}</div></div>`;
    $('#devPanel').innerHTML = `<h3>Escenarios del prototipo</h3><p>Solo para validar. No es parte del diseño.</p>
      ${g('Dónde se editan las opciones', 'location', [['producto', 'En la página del producto'], ['aparte', 'Pantalla aparte']])}
      ${g('Plan del local', 'plan', [['PRO', 'Pro (con IA)'], ['STANDAR', 'Standard (sin IA)']])}
      ${g('Resultado de la IA', 'aiOutcome', [['ok', 'Genera bien'], ['error', 'Falla']])}
      ${g('Producto', 'id', PRODUCTS.map(p => [p.id, p.name.split(' ')[0] + (p.groups.length ? '' : ' (sin opciones)')]))}
      ${g('Pantalla', 'view', [['catalogo', 'Catálogo'], ['producto', 'Producto'], ['opciones', 'Opciones']])}`;
  }

  function render(opts = {}) {
    const ae = document.activeElement;
    const ds = ae && ae.dataset ? ae.dataset : null;
    const sel = opts.focus || (ds && ds.action ? `[data-action="${ds.action}"]${ds.g ? `[data-g="${ds.g}"]` : ''}${ds.o ? `[data-o="${ds.o}"]` : ''}${ds.k ? `[data-k="${ds.k}"]` : ''}${ds.dir ? `[data-dir="${ds.dir}"]` : ''}${ds.d ? `[data-d="${ds.d}"]` : ''}${ds.v ? `[data-v="${ds.v}"]` : ''}` : null);
    const caret = ae && 'selectionStart' in ae ? ae.selectionStart : null;
    renderNav();
    if (S.view === 'opciones' && S.location !== 'aparte') S.view = 'producto';
    $('#view').innerHTML = S.view === 'catalogo' ? renderCatalog() : S.view === 'opciones' ? renderOptions() : renderProduct();
    renderDev();
    window.Shell.render();
    syncSidebar();
    icons();
    if (sel) {
      let el = document.querySelector(sel);
      if (el && el.disabled) el = el.closest('.opt-tools, .grp-tools') ? el.parentElement.querySelector('button:not([disabled])') : null;
      if (el) { el.focus({ preventScroll: true }); if (caret !== null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch (e) { /* sin selección */ } }
    }
  }

  // Al escribir: solo se actualiza la vista del Cliente final, el resumen del grupo y la barra (sin perder el foco)
  function softUpdate(gid) {
    const pv = $('#pvBody'); if (pv) { pv.innerHTML = renderPreview(); }
    if (gid) {
      const g = S.draft.groups.find(x => x.id === gid);
      const r = document.querySelector(`[data-rule="${gid}"]`);
      if (g && r) { const errs = shownIssues(g).filter(x => x.k === 'error').length; r.innerHTML = `${errs ? `<span class="warn-text">${errs} por corregir</span> · ` : ''}${summaryLine(g)}`; document.getElementById(`grp-${gid}`).classList.toggle('has-error', !!errs); const t = document.getElementById(`gt-${gid}`); if (t) t.innerHTML = esc(g.name) || '<span class="muted">Grupo sin nombre</span>'; }
      const iss = document.querySelector(`[data-issues="${gid}"]`); if (iss && g) iss.innerHTML = issuesHtml(g);
    }
    const sb = $('#saveBar'); if (sb) sb.outerHTML = saveBar();
    icons();
  }

  const G = id => S.draft.groups.find(g => g.id === id);
  const O = (g, id) => g.options.find(o => o.id === id);

  function save() {
    const errs = errorsOf(S.draft);
    if (errs.length) {
      S.saveError = true;
      errs.forEach(e => { S.openGroups.add(e.g.id); S.fresh.delete(e.g.id); });
      S.activeGroup = errs[0].g.id;
      render();
      const first = document.querySelector(`#grp-${errs[0].g.id} [aria-invalid="true"]`) || document.querySelector(`#grp-${errs[0].g.id} .grp-toggle`);
      first && first.scrollIntoView({ block: 'center' });
      first && first.focus({ preventScroll: true });
      announce(`No se guardó. Corrige ${errs.length} ${errs.length === 1 ? 'problema' : 'problemas'} en los grupos de opciones.`);
      return false;
    }
    const ix = PRODUCTS.findIndex(p => p.id === S.draft.id);
    PRODUCTS[ix] = clone(S.draft);
    S.saveError = false;
    render();
    toast('Cambios guardados', S.draft.online ? 'Ya se ven en tu tienda de la app amiPASS.' : 'El producto sigue solo en el local.');
    return true;
  }

  function go(view, id) {
    const target = { view, id: id || S.id };
    if (dirty() && (target.id !== S.id || view === 'catalogo')) { leaveModal(target); return; }
    if (target.id !== S.id || !S.draft) { S.id = target.id; loadDraft(); }
    S.view = view; render(); window.scrollTo({ top: 0 }); $('#view').focus({ preventScroll: true });
  }

  // ───────── Eventos ─────────
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const a = t.dataset.action;
    const d = S.draft;
    const g = t.dataset.g ? G(t.dataset.g) : null;
    switch (a) {
      case 'outside': toast(t.dataset.label, 'Fuera del alcance de este prototipo.', 'info'); break;
      case 'open-menu': { $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); syncSidebar(); const f = $('#sidebar').querySelector('a, button'); f && f.focus(); break; }
      case 'close-menu': $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); syncSidebar(); break;
      case 'nav-catalog': go('catalogo'); break;
      case 'open-product': go('producto', t.dataset.id); break;
      case 'open-options': go('opciones', t.dataset.id); break;
      case 'grp-toggle': S.openGroups.has(g.id) ? S.openGroups.delete(g.id) : S.openGroups.add(g.id); S.activeGroup = g.id; render(); break;
      case 'grp-add': {
        const ng = grp('', false, false, 1, [opt(''), opt('')]);
        d.groups.push(ng); S.openGroups.add(ng.id); S.activeGroup = ng.id; S.fresh.add(ng.id);
        render({ focus: `#gn-${ng.id}` }); announce('Grupo nuevo agregado. Ponle un nombre.'); break;
      }
      case 'grp-dup': {
        const c = clone(g); c.id = nid('g'); c.options.forEach(o => { o.id = nid('o'); }); c.name = g.name ? `${g.name} (copia)` : '';
        d.groups.splice(d.groups.indexOf(g) + 1, 0, c); S.openGroups.add(c.id); S.activeGroup = c.id;
        render({ focus: `#gn-${c.id}` }); announce(`Duplicaste ${g.name || 'el grupo'}.`); break;
      }
      case 'grp-del': {
        const ix = d.groups.indexOf(g); const removed = d.groups.splice(ix, 1)[0];
        render({ focus: '[data-action="grp-add"]' });
        toast(`Quitaste "${removed.name || 'Grupo sin nombre'}"`, 'Se aplica al guardar.', 'info', { label: 'Deshacer', fn: () => { d.groups.splice(ix, 0, removed); render(); } });
        break;
      }
      case 'grp-move': { const ix = d.groups.indexOf(g); const to = ix + +t.dataset.dir; [d.groups[ix], d.groups[to]] = [d.groups[to], d.groups[ix]]; render(); announce(`${g.name || 'Grupo sin nombre'} ahora es el grupo ${to + 1} de ${d.groups.length}.`); break; }
      case 'grp-multi': g.multi = t.dataset.v === '1'; if (g.multi && g.max < 2) g.max = Math.min(2, Math.max(1, g.options.length)); S.activeGroup = g.id; render(); break;
      case 'grp-max': g.max = Math.max(1, Math.min(g.options.length || 1, g.max + +t.dataset.d)); S.activeGroup = g.id; render(); break;
      case 'opt-add': { const no = opt(''); g.options.push(no); S.activeGroup = g.id; render({ focus: `[data-action="opt-name"][data-o="${no.id}"]` }); break; }
      case 'opt-del': {
        const ix = g.options.findIndex(o => o.id === t.dataset.o); const removed = g.options.splice(ix, 1)[0];
        const prevMax = g.max;
        if (g.max > Math.max(1, g.options.length)) g.max = Math.max(1, g.options.length);
        S.activeGroup = g.id; render({ focus: `[data-action="opt-add"][data-g="${g.id}"]` });
        toast(`Quitaste "${removed.name || 'opción sin nombre'}"`, null, 'info', { label: 'Deshacer', fn: () => { g.options.splice(ix, 0, removed); g.max = prevMax; render(); } });
        break;
      }
      case 'opt-move': { const ix = g.options.findIndex(o => o.id === t.dataset.o); const to = ix + +t.dataset.dir; [g.options[ix], g.options[to]] = [g.options[to], g.options[ix]]; S.activeGroup = g.id; render(); break; }
      case 'pv-toggle': S.pvOpen.has(t.dataset.g) ? S.pvOpen.delete(t.dataset.g) : S.pvOpen.add(t.dataset.g); $('#pvBody').innerHTML = renderPreview(); icons(); { const b = document.querySelector(`[data-action="pv-toggle"][data-g="${t.dataset.g}"]`); b && b.focus(); } break;
      case 'pv-reset': S.pv = {}; S.pvOpen = new Set(); $('#pvBody').innerHTML = renderPreview(); icons(); break;
      case 'copy-open': copyModal(); break;
      case 'copy-do': {
        const src = PRODUCTS.find(p => p.id === S.copyFrom);
        const picked = [...document.querySelectorAll(`[data-copy-groups="${src.id}"] input:checked`)].map(i => i.dataset.copyG);
        const copies = src.groups.filter(x => picked.includes(x.id)).map(x => {
          const c = clone(x); c.id = nid('g'); c.options.forEach(o => { o.id = nid('o'); });
          if (d.groups.some(y => y.name === c.name)) c.name += ' (copia)';
          return c;
        });
        d.groups.push(...copies); copies.forEach(c => S.openGroups.add(c.id)); if (copies[0]) S.activeGroup = copies[0].id;
        closeModal(false); render();
        toast(copies.length ? `Copiaste ${copies.length} ${copies.length === 1 ? 'grupo' : 'grupos'} de ${src.name}` : 'No elegiste grupos', copies.length ? 'Ajústalos si este producto es distinto.' : null, copies.length ? 'ok' : 'info');
        const f = copies[0] && document.querySelector(`#grp-${copies[0].id} .grp-toggle`); f && f.focus();
        break;
      }
      case 'save': save(); break;
      case 'discard': { const before = clone(S.draft); loadDraft(); render(); toast('Cambios descartados', null, 'info', { label: 'Deshacer', fn: () => { S.draft = before; render(); } }); break; }
      case 'pv-sheet': openModal(`<div class="modal-head"><h2 id="modalTitle">Así lo verá el Cliente final</h2><button class="icon-btn" data-action="close-modal" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
        <div class="modal-body"><p class="preview-note">Vista de referencia. El diseño final de la app amiPASS lo define el equipo de la app amiPASS (ACS-612).</p><div id="pvBody">${renderPreview()}</div></div>
        <div class="modal-foot"><button class="btn btn-primary" data-action="close-modal">Volver a editar</button></div>`); break;
      case 'ai-undo': {
        const k = t.dataset.k;
        if (k === 'desc') d.desc = product().desc; else d.photo = product().photo;
        S.ai.decided[k] = null; render(); break;
      }
      case 'pick-all': break;
      case 'bulk-online': {
        const v = t.dataset.v === '1'; const ids = [...S.picked];
        const before = ids.map(id => [id, PRODUCTS.find(p => p.id === id).online]);
        ids.forEach(id => { PRODUCTS.find(p => p.id === id).online = v; });
        S.picked = new Set(); render();
        toast(`${ids.length} ${ids.length === 1 ? 'producto' : 'productos'} ${v ? 'ahora se venden online' : 'quedaron solo en el local'}`, null, 'ok', { label: 'Deshacer', fn: () => { before.forEach(([id, on]) => { PRODUCTS.find(p => p.id === id).online = on; }); render(); } });
        break;
      }
      case 'bulk-clear': S.picked = new Set(); render(); break;
      case 'close-modal': closeModal(); break;
      case 'leave-discard': { const tg = S.pendingNav; closeModal(false); loadDraft(); S.id = tg.id; loadDraft(); S.view = tg.view; render(); window.scrollTo({ top: 0 }); break; }
      case 'leave-save': { const tg = S.pendingNav; closeModal(false); if (save()) { S.id = tg.id; loadDraft(); S.view = tg.view; render(); window.scrollTo({ top: 0 }); } break; }
      case 'ai-gen': {
        const ai = S.ai;
        ai.state = 'loading'; render({ focus: '#aiTitle' });
        announce('Generando la propuesta.');
        setTimeout(() => {
          if (S.aiOutcome === 'error') { ai.state = 'error'; render(); announce('No pudimos generar el contenido.'); return; }
          const ing = ai.ingredients.trim().replace(/\.$/, '');
          ai.proposal = {
            desc: ai.parts.desc ? `${d.name} con ${ing}. Preparado al momento.` : null,
            photo: ai.parts.photo,
          };
          ai.decided = { desc: null, photo: null };
          ai.state = 'done'; render(); announce('La propuesta está lista. Revisa y acepta o descarta cada parte.');
          const b = document.querySelector('[data-action="ai-accept"]'); b && b.focus();
        }, 2200);
        break;
      }
      case 'ai-accept': {
        const k = t.dataset.k;
        if (k === 'desc') d.desc = S.ai.proposal.desc.slice(0, 300); else d.photo = 'ai';
        S.ai.decided[k] = 'ok'; render({ focus: `[data-action="ai-undo"][data-k="${k}"]` }); announce(`${k === 'desc' ? 'Descripción' : 'Foto'} aceptada. Se guarda con Guardar cambios.`); break;
      }
      case 'ai-discard': S.ai.decided[t.dataset.k] = 'no'; render(); break;
      case 'ai-reset': S.ai.state = 'idle'; S.ai.proposal = null; render({ focus: '#aiIng' }); break;
      case 'toggle-dev': S.devOpen = !S.devOpen; $('#devPanel').classList.toggle('show', S.devOpen); t.setAttribute('aria-expanded', S.devOpen); break;
      case 'dev': {
        const k = t.dataset.k, v = t.dataset.v;
        if (k === 'id') { S.id = v; loadDraft(); if (S.view === 'catalogo') S.view = 'producto'; }
        else if (k === 'view') { if (v === 'opciones') S.location = 'aparte'; S.view = v; }
        else S[k] = v;
        if (k === 'location' && v === 'producto' && S.view === 'opciones') S.view = 'producto';
        render(); break;
      }
      default: break;
    }
  });

  document.addEventListener('change', e => {
    const t = e.target, a = t.dataset.action, d = S.draft;
    const g = t.dataset.g ? G(t.dataset.g) : null;
    if (a === 'online') { d.online = t.checked; render(); }
    if (a === 'food') { d.food = t.checked; render(); }
    else if (a === 'grp-req') { g.required = t.checked; S.activeGroup = g.id; render(); }
    else if (a === 'opt-avail') { O(g, t.dataset.o).avail = t.checked; S.activeGroup = g.id; render(); }
    else if (a === 'pv-pick') {
      const pg = G(t.dataset.g);
      let sel = S.pv[pg.id] || [];
      if (pg.multi) sel = t.checked ? [...sel, t.dataset.o] : sel.filter(x => x !== t.dataset.o);
      else sel = [t.dataset.o];
      S.pv[pg.id] = sel;
      $('#pvBody').innerHTML = renderPreview(); icons();
      const b = document.querySelector(`[data-action="pv-pick"][data-o="${t.dataset.o}"]`); b && b.focus();
    }
    else if (a === 'ai-part') { S.ai.parts[t.dataset.k] = t.checked; render(); }
    else if (a === 'pick') { t.checked ? S.picked.add(t.dataset.id) : S.picked.delete(t.dataset.id); render({ focus: `[data-action="pick"][data-id="${t.dataset.id}"]` }); }
    else if (a === 'pick-all') { S.picked = t.checked ? new Set(PRODUCTS.map(p => p.id)) : new Set(); render({ focus: '[data-action="pick-all"]' }); }
    else if (a === 'copy-from') {
      S.copyFrom = t.value;
      document.querySelectorAll('[data-copy-groups]').forEach(x => { x.hidden = x.dataset.copyGroups !== t.value; });
      document.querySelectorAll('.copy-list .check').forEach(c => c.classList.toggle('is-on', c.querySelector('input').checked));
    }
  });

  document.addEventListener('input', e => {
    const t = e.target, a = t.dataset.action, d = S.draft;
    const g = t.dataset.g ? G(t.dataset.g) : null;
    if (a === 'grp-name') { g.name = t.value; S.activeGroup = g.id; S.fresh.delete(g.id); softUpdate(g.id); }
    else if (a === 'opt-name') { O(g, t.dataset.o).name = t.value; S.activeGroup = g.id; softUpdate(g.id); }
    else if (a === 'opt-price') { const v = t.value.replace(/\D/g, ''); if (v !== t.value) t.value = v; O(g, t.dataset.o).price = v; S.activeGroup = g.id; softUpdate(g.id); }
    else if (a === 'f') { d[t.dataset.k] = t.dataset.k === 'price' ? +t.value.replace(/\D/g, '') || 0 : t.value; softUpdate(); }
    else if (a === 'ai-ing') {
      S.ai.ingredients = t.value;
      const b = document.querySelector('[data-action="ai-gen"]'); if (b) b.disabled = !(t.value.trim() && (S.ai.parts.desc || S.ai.parts.photo));
      const h = $('#aiHint'); if (h) h.textContent = b && b.disabled ? 'Escribe los ingredientes y elige al menos una parte.' : '';
    }
  });

  document.addEventListener('click', e => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || t.dataset.action !== 'pv-pick' || t.type !== 'radio') return;
    const g = G(t.dataset.g);
    if (!g || g.required) return;
    if (t.dataset.was === '1') { S.pv[g.id] = []; const pv = document.querySelectorAll('#pvBody'); pv.forEach(x => { x.innerHTML = renderPreview(); }); icons(); }
  }, true);
  document.addEventListener('pointerdown', e => { const t = e.target.closest && e.target.closest('label.pv-opt'); if (t) { const i = t.querySelector('input'); if (i) i.dataset.was = i.checked ? '1' : '0'; } }, true);

  // El grupo en foco se marca en la vista del Cliente final
  document.addEventListener('focusin', e => {
    const host = e.target.closest && e.target.closest('.grp');
    if (!host) return;
    const gid = host.id.replace('grp-', '');
    if (S.activeGroup !== gid) {
      S.activeGroup = gid;
      document.querySelectorAll('.grp').forEach(x => x.classList.toggle('is-active', x.id === host.id));
      const pv = $('#pvBody'); if (pv) { pv.innerHTML = renderPreview(); icons(); }
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if ($('#modal').classList.contains('show')) closeModal();
    else if ($('#sidebar').classList.contains('open')) { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); syncSidebar(); }
    else if (S.devOpen) { S.devOpen = false; $('#devPanel').classList.remove('show'); $('#devFab').setAttribute('aria-expanded', 'false'); $('#devFab').focus(); }
  });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
  window.addEventListener('beforeunload', e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });
  let lastWide = wide();
  window.addEventListener('resize', () => { syncSidebar(); if (wide() !== lastWide) { lastWide = wide(); render(); } });

  // ───────── Arranque ─────────
  window.Shell.init({ headerEl: $('#gh'), title: STORE, pedidosHref: 'pedidos.html', getPending: () => { try { return { count: +(localStorage.getItem('amipos-proto-pending') || 0) }; } catch (err) { return { count: 0 }; } } });
  loadDraft();
  render();
})();
