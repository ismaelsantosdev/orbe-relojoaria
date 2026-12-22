/* ==========================================================================
   ORBE — interações da página
   GSAP + ScrollTrigger + SplitText + Lenis (locais em assets/vendor)
   e o relógio 3D em js/scene.js (Three.js empacotado).
   ========================================================================== */
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const motion = hasGsap && !reduce;
  let lenis = null;

  /* A tela de carregamento é controlada no próprio HTML (sai em ~1,5 s mesmo que
     este arquivo demore). Aqui só interessa quando ela terminou. */
  const loaderDone = window.ORBE_LOADED || Promise.resolve();
  const loaderGone = !window.ORBE_LOADED || !!window.ORBE_LOADED.done;

  const brl = (n) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');

  /* Demonstração do WhatsApp: a marca é fictícia, então nenhum botão abre conversa.
     Todos passam por aqui e mostram a mensagem exatamente como seria enviada. */
  const demo = $('#demo'), demoCopy = $('#demoCopy');
  let demoText = '', copyTimer = 0;
  function openDemo(msg) {
    demoText = msg;
    $('#demoMsg').textContent = msg;
    $('#demoMsg').scrollTop = 0;
    demoCopy.textContent = 'Copiar mensagem';
    demo.showModal();
    demoCopy.focus({ preventScroll: true });
    document.documentElement.style.overflow = 'hidden';
    if (lenis) lenis.stop();
  }
  demo.addEventListener('close', () => { document.documentElement.style.overflow = ''; if (lenis) lenis.start(); });
  $('#demoClose').addEventListener('click', () => demo.close());
  demo.addEventListener('click', (e) => { if (e.target === demo) demo.close(); }); // clique fora
  demoCopy.addEventListener('click', async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(demoText); } catch (err) {
      const r = document.createRange(); r.selectNodeContents($('#demoMsg'));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    }
    demoCopy.textContent = ok ? 'Mensagem copiada' : 'Selecione o texto e copie';
    clearTimeout(copyTimer); copyTimer = setTimeout(() => { demoCopy.textContent = 'Copiar mensagem'; }, 2400);
  });
  $$('[data-whats]').forEach((b) => b.addEventListener('click', () => openDemo(b.dataset.whats)));

  /* ==========================================================================
     Catálogo de conceito: nomes, preços e prazos
     ========================================================================== */
  const NAMES = {
    model: { classico: 'Clássico', mergulhador: 'Mergulhador', cronografo: 'Cronógrafo' },
    case: { aco: 'Aço', titanio: 'Titânio', ceramica: 'Cerâmica preta', rose: 'Ouro rosé' },
    dial: { azul: 'Azul-noite', marfim: 'Marfim', verde: 'Verde-garrafa', preto: 'Preto fosco' },
    strap: { couro: 'Couro italiano', borracha: 'Borracha', nato: 'NATO premium', metal: 'Metálica' }
  };
  /* Tabela única de preço: base do modelo + caixa + pulseira + gravação.
     O tamanho nunca altera o preço. A pulseira metálica é do mesmo material
     da caixa, então o valor dela depende da caixa escolhida. */
  const PRICE = {
    model: { classico: 4900, mergulhador: 5600, cronografo: 7900 },
    case: { aco: 0, titanio: 900, ceramica: 1400, rose: 6500 },
    strap: { couro: 0, borracha: 350, nato: 480 },
    metal: { aco: 1200, titanio: 1600, ceramica: 2100, rose: 4800 },
    engrave: 180
  };
  const DAYS = { model: { classico: 25, mergulhador: 30, cronografo: 38 }, case: { aco: 0, titanio: 3, ceramica: 7, rose: 10 }, engrave: 2 };
  const CALIBER = { classico: 'ORB-01', mergulhador: 'ORB-01M', cronografo: 'ORB-03C' };
  const WATER = {
    mergulhador: { short: '300 m, próprio para mergulho', msg: '300 m, próprio para mergulho' },
    classico: { short: 'chuva e mãos lavadas, não piscina', msg: 'chuva e mãos lavadas (não piscina)' },
    cronografo: { short: 'chuva e mãos lavadas, não piscina', msg: 'chuva e mãos lavadas (não piscina)' }
  };
  const BACK = { classico: 'safira, rotor à vista', cronografo: 'safira, rotor à vista', mergulhador: 'metal rosqueado, fechado' };
  const LUG = { 36: 18, 39: 20, 42: 21 }; // largura da pulseira por tamanho (igual a src/scene.js)
  const caseIn = (k) => NAMES.case[k].toLowerCase();
  const strapPrice = (c) => (c.strap === 'metal' ? PRICE.metal[c.case] : PRICE.strap[c.strap]);
  const strapName = (c) => (c.strap === 'metal' ? `Metálica em ${caseIn(c.case)}` : NAMES.strap[c.strap]);
  const strapPhrase = (c) => ({ couro: 'pulseira de couro italiano', borracha: 'pulseira de borracha', nato: 'pulseira NATO premium', metal: `pulseira metálica em ${caseIn(c.case)}` })[c.strap];
  /* As parcelas somadas aqui são as mesmas mostradas no detalhamento */
  const partsOf = (c) => [
    ['Base', PRICE.model[c.model]],
    [`caixa ${caseIn(c.case)}`, PRICE.case[c.case]],
    [strapPhrase(c), strapPrice(c)],
    ['gravação', c.engrave ? PRICE.engrave : 0]
  ];
  const priceOf = (c) => partsOf(c).reduce((sum, [, v]) => sum + v, 0);
  const daysOf = (c) => DAYS.model[c.model] + DAYS.case[c.case] + (c.engrave ? DAYS.engrave : 0);

  const COLLECTIONS = {
    mare: [
      { id: 'mare-300', name: 'Maré 300', cfg: { model: 'mergulhador', case: 'aco', dial: 'azul', strap: 'metal', size: 42 } },
      { id: 'mare-noturno', name: 'Maré Noturno', cfg: { model: 'mergulhador', case: 'titanio', dial: 'preto', strap: 'borracha', size: 42 } },
      { id: 'mare-verde', name: 'Maré Verde', cfg: { model: 'mergulhador', case: 'aco', dial: 'verde', strap: 'nato', size: 39 } }
    ],
    eclipse: [
      { id: 'eclipse-lunar', name: 'Eclipse Lunar', cfg: { model: 'cronografo', case: 'ceramica', dial: 'preto', strap: 'borracha', size: 42 } },
      { id: 'eclipse-cobre', name: 'Eclipse Cobre', cfg: { model: 'cronografo', case: 'rose', dial: 'azul', strap: 'couro', size: 42 } },
      { id: 'eclipse-aco', name: 'Eclipse Aço', cfg: { model: 'cronografo', case: 'aco', dial: 'marfim', strap: 'metal', size: 39 } }
    ],
    meridiano: [
      { id: 'meridiano-36', name: 'Meridiano 36', cfg: { model: 'classico', case: 'aco', dial: 'marfim', strap: 'couro', size: 36 } },
      { id: 'meridiano-rose', name: 'Meridiano Rosé', cfg: { model: 'classico', case: 'rose', dial: 'marfim', strap: 'couro', size: 39 } },
      { id: 'meridiano-verde', name: 'Meridiano Verde', cfg: { model: 'classico', case: 'aco', dial: 'verde', strap: 'metal', size: 39 } }
    ]
  };
  window.ORBE_COLLECTIONS = COLLECTIONS; // usado pelo gerador das fotos de produto

  /* ==========================================================================
     Relógio 3D
     ========================================================================== */
  let three = null;
  const canvas = $('#stage3d');
  function webglOk() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  const threeReady = (window.ORBE3D && webglOk())
    ? window.ORBE3D.init(canvas).then((o) => { three = o; o.onFace = renderFace; syncWatch(true); o.showBack(wantBack); return o; }).catch(() => null)
    : Promise.resolve(null);
  threeReady.then((o) => { if (!o) { canvas.hidden = true; $('.config__fallback').hidden = false; $('.config__tools').hidden = true; $('.config__stage').classList.add('no-3d'); } });

  // arrastar para girar (horizontal gira; a rolagem vertical continua livre no toque)
  $$('[data-drag]').forEach((el) => {
    let px = 0, py = 0, on = false;
    el.addEventListener('pointerdown', (e) => { on = true; px = e.clientX; py = e.clientY; if (three) three.dragging = true; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (!on || !three) return;
      three.rotateBy(e.clientX - px, e.pointerType === 'touch' ? 0 : e.clientY - py);
      px = e.clientX; py = e.clientY;
    });
    const end = () => { on = false; if (three) three.dragging = false; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  });

  /* ==========================================================================
     Coleções
     ========================================================================== */
  const arrow = '<svg viewBox="0 0 16 10" aria-hidden="true"><path d="M0 5h14M10 1l4 4-4 4" fill="none" stroke="currentColor"/></svg>';
  $$('[data-models]').forEach((ul) => {
    const key = ul.dataset.models;
    ul.innerHTML = COLLECTIONS[key].map((m, i) => `
      <li class="model${i ? '' : ' is-on'}" data-i="${i}">
        <span class="model__name">${m.name}</span>
        <span class="model__price">${brl(priceOf(m.cfg))}</span>
        <span class="model__meta">${NAMES.case[m.cfg.case]} · ${NAMES.dial[m.cfg.dial]} · ${m.cfg.size} mm</span>
        <button class="model__go" type="button" data-coll="${key}" data-i="${i}" aria-label="Configurar a partir do ${m.name}">Configurar${arrow}</button>
      </li>`).join('');
    const card = ul.closest('.coll');
    const img = $('img[data-shot]', card);
    const show = (i) => {
      const m = COLLECTIONS[key][i];
      img.src = `assets/media/models/${m.id}.webp?v=3`;
      img.alt = `ORBE ${m.name}: caixa em ${NAMES.case[m.cfg.case].toLowerCase()}, mostrador ${NAMES.dial[m.cfg.dial].toLowerCase()}, ${strapPhrase(m.cfg)}`;
      $$('.model', ul).forEach((li) => li.classList.toggle('is-on', Number(li.dataset.i) === i));
    };
    show(0);
    $$('.model', ul).forEach((li) => {
      li.addEventListener('pointerenter', () => show(Number(li.dataset.i)));
      li.addEventListener('focusin', () => show(Number(li.dataset.i)));
    });
  });

  /* ==========================================================================
     Configurador
     ========================================================================== */
  const form = $('#cfgForm');
  const engrave = $('#engrave');
  const flipBtn = $('#flipBtn');
  let lastKey = '';
  form.reset(); // o navegador pode restaurar escolhas antigas ao recarregar; a visita começa sempre igual

  function readCfg() {
    const fd = new FormData(form);
    return { model: fd.get('model'), case: fd.get('case'), dial: fd.get('dial'), strap: fd.get('strap'), size: Number(fd.get('size')), engrave: (engrave.value || '').trim() };
  }

  function syncWatch(force) {
    if (!three) return;
    const c = readCfg();
    const key = [c.model, c.case, c.dial, c.strap, c.size].join('|');
    if (force || key !== lastKey) { lastKey = key; three.engrave = c.engrave; three.setConfig({ model: c.model, case: c.case, dial: c.dial, strap: c.strap, size: c.size }); }
  }

  /* Frente/costas: quem manda é o ângulo do 3D (scene.js). O botão só reflete o
     lado visível, avisado por onFace; antes de o 3D carregar, vale o pedido. */
  let wantBack = false;
  function renderFace(back) {
    wantBack = back;
    flipBtn.textContent = back ? 'Ver mostrador' : 'Ver fundo da caixa';
  }
  function setFlip(toBack) {
    if (three) three.showBack(toBack); else renderFace(toBack);
  }

  /* Couro não vai para a água: ao entrar no Mergulhador, a pulseira passa para
     borracha. Se a pessoa não mexer nela, sair do Mergulhador devolve o couro. */
  let autoStrap = false;
  const setRadio = (name, value) => { form.querySelector(`input[name="${name}"][value="${value}"]`).checked = true; };
  function modelChanged() {
    const c = readCfg();
    if (c.model === 'mergulhador' && c.strap === 'couro') { setRadio('strap', 'borracha'); autoStrap = true; }
    else if (c.model !== 'mergulhador' && autoStrap) { setRadio('strap', 'couro'); autoStrap = false; }
  }

  let orderMsg = '';
  function updateConfig() {
    const c = readCfg();
    syncWatch();
    $('[data-val="case"]').textContent = NAMES.case[c.case];
    $('[data-val="dial"]').textContent = NAMES.dial[c.dial];
    $('[data-val="strap"]').textContent = strapName(c);
    $('#metalPrice').textContent = `+${brl(PRICE.metal[c.case])}`;
    $('#strapNote').textContent = `A metálica acompanha a caixa: agora, em ${caseIn(c.case)}.`;
    const wet = c.model === 'mergulhador' && c.strap === 'couro';
    $('#strapWarn').textContent = wet ? 'Couro não é indicado para mergulho: a água resseca o material. Para o mar, prefira borracha ou metálica.' : '';
    $('#sizeNote').textContent = `Pulseira de ${LUG[c.size]} mm nesta caixa. O tamanho não altera o preço.`;
    $('#fichaWater').textContent = WATER[c.model].short;
    $('#fichaBack').textContent = BACK[c.model];
    $('#fichaCal').textContent = CALIBER[c.model];
    $('#cfgWater').textContent = WATER[c.model].short;
    $('#engraveCount').textContent = `${engrave.value.length}/24`;

    const total = priceOf(c);
    const piece = `ORBE ${NAMES.model[c.model]} ${c.size} mm · ${NAMES.case[c.case]} · mostrador ${NAMES.dial[c.dial].toLowerCase()} · ${strapPhrase(c)}`;
    $('#cfgPiece').textContent = piece;
    $('#cfgSlot').setAttribute('aria-label', `Prévia 3D: ${piece}`);
    $('#cfgTime').textContent = `cerca de ${daysOf(c)} dias úteis`;
    $('#cfgInst').textContent = `10x de ${brl(total / 10)} (ilustrativo)`;

    // o valor entra direto: uma contagem animada mostraria preços que não existem
    $('#cfgTotal').textContent = brl(total);
    const parts = partsOf(c).filter(([, v]) => v > 0);
    $('#cfgParts').textContent = parts.length > 1
      ? parts.map(([n, v]) => `${n} ${brl(v)}`).join(' + ')
      : `Base ${brl(total)}, com caixa em ${caseIn(c.case)} e pulseira de couro inclusas`;
    $('#barTotal').textContent = brl(total);
    $('#barPiece').textContent = `${NAMES.model[c.model]} ${c.size} mm · ${NAMES.case[c.case]}`;

    const msg = [
      'Olá, ORBE! Quero encomendar este relógio:', '',
      `• Modelo: ${NAMES.model[c.model]} (calibre ${CALIBER[c.model]})`,
      `• Caixa: ${NAMES.case[c.case]}, ${c.size} mm`,
      `• Mostrador: ${NAMES.dial[c.dial]}`,
      `• Pulseira: ${strapName(c)}${wet ? ' (ciente: couro não é indicado para mergulho)' : ''}`,
      `• Gravação no fundo: ${c.engrave ? `"${c.engrave}"` : 'sem gravação'}`,
      `• Resistência à água: ${WATER[c.model].msg}`, '',
      `Preço estimado: ${brl(total)}`,
      ...(parts.length > 1 ? [`(${$('#cfgParts').textContent})`] : []),
      `Prazo estimado: cerca de ${daysOf(c)} dias úteis`, '',
      '(Montado no configurador do site.)'
    ].join('\n');
    orderMsg = msg;
  }

  form.addEventListener('change', (e) => { if (e.target === engrave) return;
    if (e.target.name === 'model') modelChanged();
    if (e.target.name === 'strap') autoStrap = false;
    updateConfig(); setFlip(false);
  });
  form.addEventListener('submit', (e) => e.preventDefault());
  engrave.addEventListener('input', () => { if (three) three.setEngraving(engrave.value); setFlip(true); updateConfig(); });
  engrave.addEventListener('focus', () => setFlip(true));
  flipBtn.addEventListener('click', () => setFlip(!wantBack));
  ['#cfgWhats', '#barWhats'].forEach((id) => $(id).addEventListener('click', () => openDemo(orderMsg)));

  function applyPreset(cfg) {
    ['model', 'case', 'dial', 'strap', 'size'].forEach((k) => {
      const input = form.querySelector(`input[name="${k}"][value="${cfg[k]}"]`);
      if (input) input.checked = true;
    });
    autoStrap = false;
    updateConfig();
    setFlip(false);
  }

  // Essência: cada metal abre o configurador já com essa caixa
  $$('.metals button').forEach((b) => b.addEventListener('click', () => {
    form.querySelector(`input[name="case"][value="${b.dataset.metal}"]`).checked = true;
    setFlip(false);
    updateConfig();
    scrollToEl($('#configurador'));
  }));

  document.addEventListener('click', (e) => {
    const b = e.target.closest('.model__go');
    if (!b) return;
    applyPreset(COLLECTIONS[b.dataset.coll][Number(b.dataset.i)].cfg);
    scrollToEl($('#configurador'));
    setTimeout(() => form.querySelector('input[name="model"]:checked').focus({ preventScroll: true }), reduce ? 0 : 1500);
  });

  updateConfig();

  // celular: barra fixa com preço enquanto o configurador está na tela e o resumo não
  const cfgBar = $('#cfgBar');
  if ('IntersectionObserver' in window) {
    const seen = { sec: false, sum: false };
    const syncBar = () => { const on = seen.sec && !seen.sum; cfgBar.classList.toggle('is-on', on); cfgBar.inert = !on; cfgBar.setAttribute('aria-hidden', String(!on)); };
    new IntersectionObserver(([en]) => { seen.sec = en.isIntersecting; syncBar(); }, { rootMargin: '-45% 0px -45% 0px' }).observe($('#configurador'));
    new IntersectionObserver(([en]) => { seen.sum = en.isIntersecting; syncBar(); }, { rootMargin: '0px 0px -8% 0px' }).observe($('#cfgWhats'));
  }

  /* ==========================================================================
     Filme macro
     ========================================================================== */
  const video = $('#filmVideo'), filmBtn = $('#filmBtn');
  let userPaused = reduce;
  const setFilmBtn = () => { const p = video.paused; filmBtn.textContent = p ? 'Reproduzir filme' : 'Pausar filme'; filmBtn.setAttribute('aria-pressed', String(p)); };
  filmBtn.addEventListener('click', () => {
    if (video.paused) { userPaused = false; video.play().catch(() => {}); } else { userPaused = true; video.pause(); }
  });
  video.addEventListener('play', setFilmBtn); video.addEventListener('pause', setFilmBtn);
  setFilmBtn();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting) { if (video.preload === 'none') { video.preload = 'auto'; video.load(); } if (!userPaused) video.play().catch(() => {}); }
      else video.pause();
    }, { threshold: .25 }).observe(video);
  }

  /* ==========================================================================
     Detalhes: acordeão com imagem por item
     ========================================================================== */
  const accItems = $$('.acc__item');
  accItems.forEach((item, i) => {
    $('button', item).addEventListener('click', () => {
      accItems.forEach((it, k) => {
        const open = k === i;
        it.classList.toggle('is-open', open);
        $('button', it).setAttribute('aria-expanded', String(open));
        $('.acc__body', it).hidden = !open;
      });
      $$('[data-detail-img]').forEach((img) => img.classList.toggle('is-on', Number(img.dataset.detailImg) === i));
    });
  });

  /* ==========================================================================
     Revisão e manutenção
     ========================================================================== */
  function req(input, errEl) {
    const ok = input.value.trim().length > 1;
    input.setAttribute('aria-invalid', String(!ok));
    errEl.hidden = ok;
    if (ok) input.removeAttribute('aria-describedby'); else input.setAttribute('aria-describedby', errEl.id);
    return ok;
  }
  const SVC = { 'Revisão completa': [890, 1490], 'Teste de vedação': [120, 180], Polimento: [280, 450], 'Troca de pulseira': [60, 120] };
  const svcForm = $('#svcForm');
  const svcRange = () => { const [a, b] = SVC[new FormData(svcForm).get('svc')]; return `${brl(a)} a ${brl(b)}`; };
  const syncSvc = () => { $('#svcPrice').textContent = svcRange(); };
  svcForm.reset(); syncSvc();
  svcForm.addEventListener('change', syncSvc);
  svcForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const brand = $('#svcBrand'), name = $('#svcName');
    const ok = [req(brand, $('#svcBrandErr')), req(name, $('#svcNameErr'))];
    if (ok.includes(false)) { (ok[0] ? name : brand).focus(); return; }
    const svc = new FormData(e.target).get('svc');
    const msg = ['Olá, ORBE! Quero agendar um serviço:', '', `• Serviço: ${svc}`, `• Faixa de preço: ${svcRange()}`, `• Relógio: ${brand.value.trim()}`, `• Nome: ${name.value.trim()}`, '', 'Qual o melhor dia para levar o relógio ao atelier?'].join('\n');
    openDemo(msg);
  });

  /* ==========================================================================
     Atendimento privado: próximos 7 dias
     ========================================================================== */
  const TIMES = ['10:00', '11:30', '14:00', '15:30', '17:00'];
  const daysEl = $('#bkDays'), timesEl = $('#bkTimes');
  const wk = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(today); d.setDate(today.getDate() + i + 1); return d; });
  /* Feriados: datas fixas (nacionais, São João e aniversário da cidade), vésperas
     de Natal e Ano Novo, e os móveis contados a partir da Páscoa. */
  const FIXED = ['1-1', '21-4', '1-5', '24-6', '5-8', '7-9', '12-10', '2-11', '15-11', '20-11', '24-12', '25-12', '31-12'];
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  }
  function holiday(d) {
    if (FIXED.includes(`${d.getDate()}-${d.getMonth() + 1}`)) return true;
    const e = easter(d.getFullYear());
    return [-47, -2, 60].some((k) => new Date(e.getFullYear(), e.getMonth(), e.getDate() + k).toDateString() === d.toDateString()); // Carnaval, Sexta-feira Santa, Corpus Christi
  }
  const closedDay = (d) => (holiday(d) ? 'feriado' : d.getDay() === 0 || d.getDay() === 1 ? 'fechado' : ''); // atelier abre de terça a sábado

  daysEl.innerHTML = days.map((d, i) => {
    const closed = closedDay(d);
    return `<label class="bk__day"><input type="radio" name="day" value="${i}" ${closed ? 'disabled' : ''} aria-label="${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}${closed ? `, ${closed}` : ''}">
      <span><small>${wk[d.getDay()]}</small><strong>${d.getDate()}</strong><small>${closed ? closed : d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></span></label>`;
  }).join('');

  function busy(d, t) { const seed = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate(); return ((seed * 7 + t * 13) % 5) < 2; }
  const taken = new Set(); // horários que a própria pessoa já reservou nesta visita
  function renderTimes(i) {
    const d = days[i];
    timesEl.innerHTML = TIMES.map((t, k) => {
      const mine = taken.has(`${i}|${t}`), b = busy(d, k) || mine, why = mine ? 'seu horário' : 'reservado';
      return `<label class="bk__time"><input type="radio" name="time" value="${t}" ${b ? 'disabled' : ''} aria-label="${t}${b ? `, ${why}` : ''}"><span>${t}${b ? `<small>${why}</small>` : ''}</span></label>`;
    }).join('');
    const free = TIMES.filter((_, k) => !busy(d, k) && !taken.has(`${i}|${TIMES[k]}`)).length;
    $('#bkHint').textContent = `${free} ${free === 1 ? 'livre' : 'livres'} em ${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric' })}`;
  }
  timesEl.innerHTML = '<p class="bk__empty">Escolha um dia para ver os horários.</p>';
  daysEl.addEventListener('change', (e) => { renderTimes(Number(e.target.value)); $('#bkSlotErr').hidden = true; });

  // resumo da escolha, sempre à vista antes de confirmar
  const bkForm = $('#bkForm');
  const longDay = (d) => d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  function syncSum() {
    const fd = new FormData(bkForm), set = (id, v, empty) => { const el = $(id); el.textContent = v || empty; el.classList.toggle('is-empty', !v); };
    set('#sumDay', fd.get('day') !== null && longDay(days[Number(fd.get('day'))]), 'escolha um dia');
    set('#sumTime', fd.get('time'), 'escolha um horário');
    set('#sumMode', fd.get('mode'), '');
  }
  bkForm.reset(); syncSum();
  bkForm.addEventListener('change', syncSum);

  const phone = $('#bkPhone');
  phone.addEventListener('input', () => {
    const d = phone.value.replace(/\D/g, '').slice(0, 11);
    let out = d;
    if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length === 11) out = `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
    else if (d.length > 6) out = `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    phone.value = out;
  });

  let bookMsg = '';
  $('#bkWhats').addEventListener('click', () => openDemo(bookMsg));
  bkForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const dayI = fd.get('day'), time = fd.get('time');
    const okName = req($('#bkName'), $('#bkNameErr'));
    const okPhone = phone.value.replace(/\D/g, '').length >= 10;
    phone.setAttribute('aria-invalid', String(!okPhone));
    $('#bkPhoneErr').hidden = okPhone;
    const okSlot = dayI !== null && time !== null;
    $('#bkSlotErr').hidden = okSlot;
    if (!okSlot) { daysEl.querySelector('input:not(:disabled)').focus(); return; }
    if (!okName) { $('#bkName').focus(); return; }
    if (!okPhone) { phone.focus(); return; }

    const d = days[Number(dayI)];
    const when = longDay(d);
    const lines = [`• Dia: ${when}`, `• Horário: ${time}`, `• Formato: ${fd.get('mode').toLowerCase()}`, `• Nome: ${$('#bkName').value.trim()}`, `• WhatsApp: ${phone.value}`];
    $('#bkMsg').textContent = lines.join('\n');
    bookMsg = ['Olá, ORBE! Quero confirmar um atendimento privado:', '', ...lines].join('\n');
    const box = $('#bkConfirm');
    box.hidden = false; box.focus();
    if (motion) gsap.from(box, { autoAlpha: 0, y: 20, duration: 1, ease: 'expo.out' });
    taken.add(`${dayI}|${time}`);
    renderTimes(Number(dayI)); syncSum();
  });

  /* ==========================================================================
     Menu mobile
     ========================================================================== */
  const menuBtn = $('.menu-btn'), menu = $('#menu');
  function setMenu(open) {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    menu.hidden = !open;
    document.documentElement.style.overflow = open ? 'hidden' : '';
    if (lenis) open ? lenis.stop() : lenis.start();
    if (open) {
      menu.querySelector('a').focus();
      if (motion) gsap.from(menu.querySelectorAll('li'), { y: 30, autoAlpha: 0, stagger: .05, duration: .9, ease: 'expo.out' });
    }
  }
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

  /* ==========================================================================
     Rolagem suave (Lenis) + âncoras
     ========================================================================== */
  if (motion && window.Lenis) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop(); loaderDone.then(() => lenis.start());
  }
  function scrollToEl(el) {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href') === '#') return;
    const el = document.querySelector(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    scrollToEl(el);
    history.replaceState(null, '', a.getAttribute('href'));
  });

  /* ==========================================================================
     Header claro/escuro e pontos laterais
     ========================================================================== */
  const header = $('.header'), dots = $('.dots');
  const lightSecs = $$('[data-theme="light"]');
  const chapters = $$('[data-chapter]');
  const dotLinks = $$('[data-dot]');
  let ticking = false, lastY = 0, dotId = null, dotTimer = 0;
  const inBand = (el, y) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; };
  function onScroll() {
    ticking = false;
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    if (y > lastY + 2 && y > window.innerHeight && menu.hidden) header.classList.add('is-hidden');
    else if (y < lastY - 2) header.classList.remove('is-hidden');
    lastY = y;
    header.classList.toggle('is-light', lightSecs.some((s) => inBand(s, header.offsetHeight / 2)));
    const mid = window.innerHeight / 2;
    dots.classList.toggle('is-light', lightSecs.some((s) => inBand(s, mid)));
    const cur = chapters.find((s) => inBand(s, mid));
    const id = cur ? cur.dataset.chapter : '';
    if (id !== dotId) { // mostra o nome do capítulo por um instante
      const first = dotId === null; dotId = id;
      dotLinks.forEach((a) => a.classList.toggle('is-new', !first && a.dataset.dot === id));
      clearTimeout(dotTimer); dotTimer = setTimeout(() => dotLinks.forEach((a) => a.classList.remove('is-new')), 1500);
    }
    dotLinks.forEach((a) => { const on = a.dataset.dot === id; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ==========================================================================
     Coleções: setas, progresso e troca. No desktop a rolagem conduz (ver
     coreografia); no celular e sem movimento, o trilho desliza com o dedo.
     ========================================================================== */
  const track = $('#collTrack'), panels = $$('.coll', track), collST = { st: null };
  const collNames = panels.map((p) => $('.h3', p).textContent);
  let collAt = -1;
  function setColl(p) { // p: 0 a 1
    const n = panels.length - 1, i = Math.round(p * n);
    $('#collBar').style.transform = `scaleX(${((1 + p * n) / (n + 1)).toFixed(4)})`;
    if (i === collAt) return;
    collAt = i;
    $('#collNow').textContent = `${i + 1} de ${n + 1} · ${collNames[i]}`;
    $('#collPrev').disabled = i === 0; $('#collNext').disabled = i === n;
  }
  function goColl(i) {
    i = Math.max(0, Math.min(panels.length - 1, i));
    if (collST.st) { // meio da pausa de cada painel
      const y = collST.st.start + (collST.st.end - collST.st.start) * collST.rest[i];
      if (lenis) lenis.scrollTo(y, { duration: 1.3 }); else window.scrollTo(0, y);
    } else track.scrollTo({ left: panels[i].offsetLeft - panels[0].offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
  }
  $('#collPrev').addEventListener('click', () => goColl(collAt - 1));
  $('#collNext').addEventListener('click', () => goColl(collAt + 1));
  const nativeColl = () => { if (!collST.st) setColl(track.scrollWidth > track.clientWidth ? track.scrollLeft / (track.scrollWidth - track.clientWidth) : 0); };
  track.addEventListener('scroll', nativeColl, { passive: true });
  const collHint = () => { $('#collHint').textContent = collST.st ? 'Role para ver as três' : 'Deslize para ver as três'; };
  setColl(0); collHint();

  /* ==========================================================================
     Coreografia (só com movimento permitido)
     ========================================================================== */
  if (!motion) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  document.fonts.ready.then(() => {
    // títulos: linhas sobem de dentro de uma máscara
    $$('[data-split]').forEach((el) => {
      const inHero = el.closest('.hero');
      SplitText.create(el, {
        type: 'lines', mask: 'lines', linesClass: 'split-line', autoSplit: true,
        onSplit(self) {
          if (inHero && loaderGone) return null; // a página já apareceu: não esconder o título para animar
          const tw = gsap.from(self.lines, {
            yPercent: 115, duration: 1.5, ease: 'expo.out', stagger: .1, delay: inHero ? .25 : 0, paused: !!inHero,
            scrollTrigger: inHero ? null : { trigger: el, start: 'top 86%', once: true }
          });
          if (inHero) loaderDone.then(() => tw.play());
          return tw;
        }
      });
    });

    // entrada do hero: o grupo de botões entra inteiro (os dois sempre na mesma linha)
    const heroIn = gsap.timeline({ paused: true, defaults: { ease: 'expo.out', duration: 1.6 } })
      .fromTo('.hero__media img', { autoAlpha: 0, scale: 1.12 }, { autoAlpha: 1, scale: 1, duration: 2.8, ease: 'power3.out' }, 0)
      .from('.hero__foot', { autoAlpha: 0, y: 24 }, .75)
      .from('.header', { autoAlpha: 0, duration: 1.2 }, .5);
    if (loaderGone) heroIn.progress(1); else loaderDone.then(() => heroIn.play());

    // blocos de texto e listas
    gsap.utils.toArray('.essence .body, .metals, .specs, .models, .timeline, .svc-list, .acc, .quote, .faq__list, .form, .sum').forEach((el) => {
      gsap.from(el, { autoAlpha: 0, y: 28, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
    });

    const mm = gsap.matchMedia();
    mm.add('(min-width: 901px)', () => {
      // coleções: cada painel ocupa a tela toda, para, e só então dá lugar ao
      // próximo. Foto e texto são o mesmo bloco e somem juntos no caminho, então
      // a foto de uma coleção nunca aparece ao lado do texto de outra.
      const HOLD = 0.55, MOVE = 1, total = HOLD * 3 + MOVE * 2, state = { p: 0 };
      track.classList.add('is-pinned'); track.scrollLeft = 0;
      const place = () => {
        const w = window.innerWidth;
        panels.forEach((el, i) => {
          const off = i - state.p * 2, o = Math.max(0, 1 - Math.abs(off) * 2.1);
          el.style.transform = `translate3d(${(off * w * 0.6).toFixed(1)}px,0,0)`;
          el.style.opacity = o.toFixed(3);
          el.style.visibility = o ? 'visible' : 'hidden';
        });
        setColl(state.p);
      };
      const tl = gsap.timeline({ onUpdate: place, scrollTrigger: { trigger: '.collections', start: 'top top', end: () => '+=' + window.innerHeight * 2.4, pin: true, scrub: 0.6, invalidateOnRefresh: true, onRefresh: place } })
        .to({}, { duration: HOLD })
        .to(state, { p: 0.5, duration: MOVE, ease: 'power1.inOut' })
        .to({}, { duration: HOLD })
        .to(state, { p: 1, duration: MOVE, ease: 'power1.inOut' })
        .to({}, { duration: HOLD });
      collST.st = tl.scrollTrigger;
      collST.rest = [0, 1, 2].map((i) => (i * (HOLD + MOVE) + HOLD / 2) / total);
      collHint(); place();
      return () => {
        collST.st = null; track.classList.remove('is-pinned');
        panels.forEach((el) => { el.style.transform = el.style.opacity = el.style.visibility = ''; });
        collHint(); nativeColl();
      };
    });

    // filme: a moldura abre até a tela cheia
    gsap.fromTo('.film__frame', { '--clip': '7%' }, { '--clip': '0%', ease: 'none', scrollTrigger: { trigger: '.film', start: 'top bottom', end: 'center center', scrub: true } });

    // movimento: o círculo cresce com a rolagem
    gsap.fromTo('.movement__photo', { '--c': '22%', '--ms': 1.3 }, { '--c': '50%', '--ms': 1, ease: 'none', scrollTrigger: { trigger: '.movement__art', start: 'top 95%', end: 'center 50%', scrub: true } });
    gsap.from('.seal', { scale: .6, autoAlpha: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.movement__art', start: 'top 70%', once: true } });

    // atelier: ano em paralaxe e foto que se aproxima
    gsap.fromTo('.atelier__year', { xPercent: 8 }, { xPercent: -8, ease: 'none', scrollTrigger: { trigger: '.atelier', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.atelier__circle', { '--as': 1.3 }, { '--as': 1, ease: 'none', scrollTrigger: { trigger: '.atelier__circle', start: 'top bottom', end: 'bottom 40%', scrub: true } });

    // encomenda: linha de cobre corre por cima de cada etapa
    gsap.utils.toArray('.steps__list li').forEach((li, i) => {
      gsap.fromTo(li, { '--p': '0%' }, { '--p': '100%', duration: 1.4, delay: i * .18, ease: 'expo.inOut', scrollTrigger: { trigger: '.steps__list', start: 'top 80%', once: true } });
    });

    // o sol do hero sobe mais um pouco enquanto você rola
    // fotos: aproximação lenta com a rolagem
    gsap.to('.hero__media img', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.fromTo('.essence__photo', { '--es': 1.18 }, { '--es': 1, ease: 'none', scrollTrigger: { trigger: '.essence__photo', start: 'top bottom', end: 'bottom 50%', scrub: true } });
    gsap.fromTo('.finale__media', { '--fs': 1.15 }, { '--fs': 1, ease: 'none', scrollTrigger: { trigger: '.finale', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    gsap.from('.finale .cta', { autoAlpha: 0, y: 24, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.finale', start: 'top 40%', once: true } });

    ScrollTrigger.refresh();
  });
})();
