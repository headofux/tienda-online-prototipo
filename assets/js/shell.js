/* Encabezado global compartido (prototipo): estado de recepción de pedidos, pausa y contador de nuevos.
   Lo usan index.html (Tienda online) y pedidos.html (Inicio, Cobrar, Mis pedidos).
   El estado de pausa se guarda en localStorage solo para que ambas páginas del prototipo coincidan. */

(() => {
  'use strict';

  // Reglas de cada canal: una sola fuente para Activación, Más canales de venta y Mis pedidos.
  // respond = minutos para responder (null = llega aceptado); proposal = valor propuesto, no confirmado.
  const CHANNELS = {
    amipass: { name: 'amiPASS', short: 'A', future: false, respond: 15, proposal: true, refundBy: 'amiPASS' },
    uber: { name: 'Uber Eats', short: 'U', future: true, respond: 11.5, refundBy: 'Uber Eats' },
    rappi: { name: 'Rappi', short: 'R', future: true, respond: 4, refundBy: 'Rappi' },
    pedidosya: { name: 'PedidosYa', short: 'P', future: true, respond: null, refundBy: 'PedidosYa' },
  };
  const fmtMin = m => String(m).replace('.', ',');
  const RULES = {
    respondText: k => { const c = CHANNELS[k]; return c.respond ? `${fmtMin(c.respond)} min para responder` : 'Llega aceptado'; },
    refundText: k => `La devolución al Cliente final la gestiona ${CHANNELS[k].refundBy}.`,
    refundShort: k => `${CHANNELS[k].refundBy} gestiona la devolución`,
  };
  const REASONS = ['Mucha demanda en cocina', 'Problema técnico', 'Cerramos por un rato', 'Otro motivo'];
  const DURATIONS = [
    { id: '30', label: '30 min', min: 30 },
    { id: '60', label: '1 hora', min: 60 },
    { id: '120', label: '2 horas', min: 120 },
    { id: 'day', label: 'Resto del día' },
    { id: 'manual', label: 'Hasta que reabra' },
  ];
  const KEY = 'amipos-proto-pause';

  const st = {
    headerEl: null,
    title: '',
    multichannel: false,
    activeList: null,            // canales externos conectados (Activación); null = todos cuando es multicanal
    getPending: () => ({ count: 0 }),
    onChange: () => {},
    pedidosHref: 'pedidos.html',
    onOpenPedidos: null,
    isPublished: () => true,
    // Estado de horario de la tienda: { open, sub }. Lo entrega cada página (fuente única: publicada → horario → pausa)
    getSchedule: () => ({ open: true, sub: '' }),
    sound: null,                 // { state: 'activo' | 'bloqueado', test: fn }
    popOpen: false,
    draft: { scope: 'all', dur: '30', reason: REASONS[0], other: '' },
    pause: load(),
    lastFocus: null,
  };

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { all: null, ch: {} }; } catch (e) { return { all: null, ch: {} }; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st.pause)); } catch (e) { /* sin almacenamiento */ } }

  const pad = n => String(n).padStart(2, '0');
  const hhmm = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  function expire() {
    const now = Date.now();
    let changed = false;
    if (st.pause.all && st.pause.all.until && st.pause.all.until <= now) { st.pause.all = null; changed = true; }
    Object.keys(st.pause.ch).forEach(k => { const p = st.pause.ch[k]; if (p && p.until && p.until <= now) { delete st.pause.ch[k]; changed = true; } });
    if (changed) { save(); st.onChange(); }
    return changed;
  }

  function pauseOf(ch) { return st.pause.all || (ch && st.pause.ch[ch]) || null; }
  function untilText(p) {
    if (!p) return '';
    if (p.kind === 'day') return 'hasta el cierre de hoy';
    if (!p.until) return p.auto ? 'hasta que la reabras o mañana al abrir' : 'hasta que la reabras';
    return `hasta las ${hhmm(p.until)}`;
  }
  function activeChannels() { if (st.activeList) return ['amipass', ...st.activeList]; return Object.keys(CHANNELS).filter(k => st.multichannel || !CHANNELS[k].future); }

  function summary() {
    if (!st.isPublished()) return { tone: 'paused', label: 'Tienda sin publicar', short: 'Sin publicar', sub: 'No recibe pedidos' };
    const all = st.pause.all;
    if (all && all.auto) return { tone: 'warn', label: 'Pausa automática', short: 'Pausa automática', sub: '2 pedidos sin responder' };
    if (all) return { tone: 'paused', label: 'Pausada', short: 'Pausada', sub: untilText(all) };
    const sch = st.getSchedule() || { open: true };
    if (!sch.open) return { tone: 'paused', label: 'Cerrada por horario', short: 'Cerrada', sub: sch.sub || '' };
    const pausedCh = activeChannels().filter(k => st.pause.ch[k]);
    if (pausedCh.length) return { tone: 'partial', label: 'Recibiendo pedidos', short: 'Abierta', sub: `${pausedCh.map(k => CHANNELS[k].name).join(', ')} en pausa` };
    return { tone: 'live', label: 'Recibiendo pedidos', short: 'Abierta', sub: 'Toca para pausar' };
  }

  function render() {
    if (!st.headerEl) return;
    expire();
    const s = summary();
    const pend = st.getPending() || { count: 0 };
    const chip = pend.count ? `<a class="gh-new" href="${st.pedidosHref}" data-shell="go-pedidos"><span class="gh-new-dot" aria-hidden="true"></span>${pend.count} <span class="gh-new-long">${pend.count === 1 ? 'pedido nuevo' : 'pedidos nuevos'}</span><span class="gh-new-short">${pend.count === 1 ? 'nuevo' : 'nuevos'}</span></a>` : '';
    st.headerEl.innerHTML = `
      <button class="icon-btn menu-toggle" data-action="open-menu" aria-label="Abrir menú" aria-controls="sidebar"><i data-lucide="menu" class="icon"></i></button>
      <span class="gh-title">${st.title}</span>
      <div class="gh-right">
        ${chip}
        <button class="gh-status gh-${s.tone}" data-shell="toggle" aria-haspopup="dialog" aria-expanded="${st.popOpen}" aria-label="Recepción de pedidos: ${s.label}, ${s.sub}. Abrir opciones de pausa">
          <span class="gh-dot" aria-hidden="true"></span>
          <span class="gh-status-text"><b><span class="gh-long">${s.label}</span><span class="gh-short">${s.short}</span></b><small>${s.sub}</small></span>
          <i data-lucide="chevron-down" class="icon icon-sm"></i>
        </button>
      </div>
      ${st.popOpen ? popover() : ''}`;
    if (window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
  }

  function chRows() {
    if (!st.multichannel) return '';
    const list = st.pause.all ? activeChannels() : activeChannels().filter(k => st.pause.ch[k]);
    if (!list.length) return '';
    return `<div class="gp-channels"><b class="gp-label">${st.pause.all ? 'Canales' : 'Canales en pausa'}</b>${list.map(k => {
      const c = CHANNELS[k];
      const p = st.pause.all || st.pause.ch[k];
      return `<div class="gp-ch">
        <span class="ch-chip ch-${k}"><span class="ch-mark" aria-hidden="true">${c.short}</span>${c.name}</span>
        ${c.future ? '<span class="future-tag">Futuro</span>' : ''}
        <span class="gp-ch-state ${p ? 'is-paused' : ''}">${p ? `Pausado ${untilText(p)}` : 'Recibiendo'}</span>
        ${!st.pause.all && p ? `<button class="btn btn-ghost btn-sm" data-shell="resume" data-ch="${k}">Reabrir</button>` : ''}
      </div>`;
    }).join('')}</div>`;
  }

  function soundRow() {
    if (!st.sound) return '';
    const ok = st.sound.state === 'activo';
    return `<div class="gp-sound ${ok ? '' : 'is-off'}"><i data-lucide="${ok ? 'volume-2' : 'volume-x'}" class="icon icon-sm"></i>
      <div><b>Sonido de pedidos: ${ok ? 'activo' : 'bloqueado'}</b><span>${ok ? 'Suena en este equipo cuando llega un pedido.' : 'El navegador lo bloquea hasta que toques la pantalla.'}</span></div>
      <button class="btn btn-secondary btn-sm" data-shell="test-sound">${ok ? 'Probar' : 'Activar'}</button></div>`;
  }

  function popover() {
    const all = st.pause.all;
    const d = st.draft;
    let body;
    if (!st.isPublished()) {
      return `<div class="gh-scrim" data-shell="close"></div>
      <div class="gh-pop" role="dialog" aria-modal="true" aria-labelledby="gpTitle">
        <div class="gp-head"><h2 id="gpTitle">Recepción de pedidos</h2><button class="icon-btn" data-shell="close" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
        <p class="gp-lead">Tu tienda online todavía no está publicada, así que no recibe pedidos. Cuando la publiques, aquí podrás pausarla.</p>
      </div>`;
    }
    if (all) {
      body = `
        <div class="gp-state ${all.auto ? 'gp-warn' : ''}">
          <i data-lucide="${all.auto ? 'circle-alert' : 'circle-pause'}" class="icon"></i>
          <div><b>${all.auto ? 'Pausamos tu tienda para que no se acumulen pedidos' : `Tienda pausada ${untilText(all)}`}</b>
          <p>${all.auto ? 'Llegaron 2 pedidos seguidos que no alcanzaste a responder. Reábrela cuando puedas atender; si no, vuelve sola mañana a la hora de apertura.' : `Motivo: ${all.reason}. La app amiPASS muestra tu tienda cerrada mientras tanto.`}</p></div>
        </div>
        ${chRows()}
        <div class="gp-foot"><button class="btn btn-primary btn-block" data-shell="resume" data-ch="all"><i data-lucide="play" class="icon icon-sm"></i>Reabrir ahora</button></div>${soundRow()}`;
    } else {
      const scopeName = d.scope === 'all' ? (st.multichannel ? 'todos los canales' : 'la tienda') : CHANNELS[d.scope].name;
      body = `
        <p class="gp-lead">Mientras esté en pausa, ${d.scope === 'all' ? 'la tienda se ve cerrada y no llegan pedidos nuevos' : `${CHANNELS[d.scope].name} no envía pedidos nuevos`}. Los pedidos en curso siguen.</p>
        ${chRows()}
        ${st.multichannel ? `<div class="gp-scope"><b class="gp-label">Qué pausar</b><div class="chips">
          <button class="chip" data-shell="scope" data-ch="all" aria-pressed="${d.scope === 'all'}">Todos los canales</button>
          ${activeChannels().map(k => `<button class="chip" data-shell="scope" data-ch="${k}" aria-pressed="${d.scope === k}">${CHANNELS[k].name}</button>`).join('')}
        </div></div>` : ''}
        <div class="gp-block"><b class="gp-label" id="gpDur">Por cuánto tiempo</b><div class="chips" role="group" aria-labelledby="gpDur">
          ${DURATIONS.map(x => `<button class="chip" data-shell="dur" data-v="${x.id}" aria-pressed="${d.dur === x.id}">${x.label}</button>`).join('')}
        </div></div>
        <div class="gp-block"><label class="gp-label" for="gpReason">Motivo</label>
          <select class="select" id="gpReason" data-shell="reason">${REASONS.map(r => `<option ${d.reason === r ? 'selected' : ''}>${r}</option>`).join('')}</select>
          ${d.reason === 'Otro motivo' ? `<input class="input mt-8" id="gpOther" data-shell="other" placeholder="Cuéntanos el motivo" aria-label="Otro motivo" value="${d.other.replace(/"/g, '&quot;')}">` : ''}
        </div>
        <div class="gp-foot"><button class="btn btn-primary btn-block" data-shell="do-pause"><i data-lucide="circle-pause" class="icon icon-sm"></i>Pausar ${scopeName}</button></div>${soundRow()}`;
    }
    return `<div class="gh-scrim" data-shell="close"></div>
      <div class="gh-pop" role="dialog" aria-modal="true" aria-labelledby="gpTitle">
        <div class="gp-head"><h2 id="gpTitle">Recepción de pedidos</h2><button class="icon-btn" data-shell="close" aria-label="Cerrar"><i data-lucide="x" class="icon icon-sm"></i></button></div>
        ${body}
      </div>`;
  }

  function focusPop() {
    requestAnimationFrame(() => {
      const pop = st.headerEl.querySelector('.gh-pop');
      if (!pop) return;
      const f = pop.querySelector('[aria-pressed="true"], .btn-primary, button');
      f && f.focus();
    });
  }
  function openPop(scope) { st.lastFocus = document.activeElement; if (typeof scope === 'string' && activeChannels().includes(scope)) st.draft.scope = scope; st.popOpen = true; render(); focusPop(); }
  function closePop() { st.popOpen = false; render(); const b = st.headerEl.querySelector('[data-shell="toggle"]'); b && b.focus(); }

  function doPause() {
    const d = st.draft;
    const dur = DURATIONS.find(x => x.id === d.dur);
    const reason = d.reason === 'Otro motivo' ? (d.other.trim() || 'Otro motivo') : d.reason;
    const p = { reason, kind: dur.id, until: dur.min ? Date.now() + dur.min * 60000 : null, auto: false };
    if (dur.id === 'day') { const e = new Date(); e.setHours(23, 59, 0, 0); p.until = e.getTime(); }
    if (d.scope === 'all') st.pause.all = p; else st.pause.ch[d.scope] = p;
    save();
    st.popOpen = false;
    st.onChange({ type: 'paused', scope: d.scope, pause: p });
    render();
  }

  function resume(ch) {
    if (ch === 'all') st.pause.all = null; else delete st.pause.ch[ch];
    save();
    st.onChange({ type: 'resumed', scope: ch });
    render();
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-shell]');
    if (!t || !st.headerEl || !st.headerEl.contains(t)) return;
    const a = t.dataset.shell;
    if (a === 'toggle') { st.popOpen ? closePop() : openPop(); }
    else if (a === 'close') closePop();
    else if (a === 'scope') { st.draft.scope = t.dataset.ch; render(); focusPop(); }
    else if (a === 'dur') { st.draft.dur = t.dataset.v; render(); const b = st.headerEl.querySelector(`[data-shell="dur"][data-v="${t.dataset.v}"]`); b && b.focus(); }
    else if (a === 'do-pause') doPause();
    else if (a === 'resume') resume(t.dataset.ch);
    else if (a === 'go-pedidos' && st.onOpenPedidos) { e.preventDefault(); st.onOpenPedidos(); }
    else if (a === 'test-sound' && st.sound) { st.sound.test(); setTimeout(render, 150); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (!st.headerEl || !st.headerEl.contains(t)) return;
    if (t.dataset.shell === 'reason') { st.draft.reason = t.value; render(); const s = st.headerEl.querySelector('#gpOther') || st.headerEl.querySelector('#gpReason'); s && s.focus(); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset && t.dataset.shell === 'other') st.draft.other = t.value;
  });
  document.addEventListener('keydown', e => {
    if (!st.popOpen) return;
    if (e.key === 'Escape') { e.stopPropagation(); closePop(); return; }
    if (e.key === 'Tab') {
      const pop = st.headerEl.querySelector('.gh-pop');
      const f = [...pop.querySelectorAll('button, select, input')].filter(x => !x.disabled);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }, true);

  setInterval(() => { if (expire()) render(); }, 15000);

  window.Shell = {
    CHANNELS,
    RULES,
    init(opts) { Object.assign(st, opts); st.pause = load(); render(); },
    render,
    setTitle(t) { st.title = t; render(); },
    setSound(s) { st.sound = s; },
    setChannels(list) { st.activeList = list; st.multichannel = list.length > 0; Object.keys(st.pause.ch).forEach(k => { if (k !== 'amipass' && !list.includes(k)) delete st.pause.ch[k]; }); save(); render(); },
    setMultichannel(v) { st.multichannel = v; if (!v) { Object.keys(st.pause.ch).forEach(k => { if (CHANNELS[k].future) delete st.pause.ch[k]; }); save(); } if (st.draft.scope !== 'all' && !activeChannels().includes(st.draft.scope)) st.draft.scope = 'all'; render(); },
    isPaused(ch) { expire(); return !!pauseOf(ch); },
    pauseInfo(ch) { const p = pauseOf(ch); return p ? { ...p, text: untilText(p) } : null; },
    autoPause() { st.pause.all = { reason: '2 pedidos seguidos sin responder', kind: 'auto', until: null, auto: true }; save(); st.onChange({ type: 'auto' }); render(); },
    setPauseScenario(kind) {
      st.pause = { all: null, ch: {} };
      if (kind === 'manual') st.pause.all = { reason: 'Mucha demanda en cocina', kind: '30', until: Date.now() + 30 * 60000, auto: false };
      if (kind === 'auto') st.pause.all = { reason: '2 pedidos seguidos sin responder', kind: 'auto', until: null, auto: true };
      if (kind === 'canal') st.pause.ch.rappi = { reason: 'Mucha demanda en cocina', kind: '60', until: Date.now() + 60 * 60000, auto: false };
      save(); render();
    },
    resume,
    open: openPop,
    get isOpen() { return st.popOpen; },
  };
})();
