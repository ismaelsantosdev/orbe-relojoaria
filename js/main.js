/* ==========================================================================
   ORBE — interações da página
   GSAP + ScrollTrigger + SplitText + Lenis (locais em assets/vendor)
   e o relógio 3D em js/scene.js (Three.js empacotado).
   ========================================================================== */
(function () {
  'use strict';

  /* Número de WhatsApp do atelier (fictício). Troque pelo número real. */
  const WHATSAPP = '5583999999999';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const motion = hasGsap && !reduce;

  /* Tela de carregamento: fica no mínimo o tempo da animação da marca
     e no máximo 5 s; sai quando a página e a fonte carregaram. */
  const loader = document.querySelector('.loader');
  if (loader) document.documentElement.classList.add('is-loading');
  const loaderDone = new Promise((resolve) => {
    if (!loader) { document.documentElement.classList.remove('is-loading'); return resolve(); }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })));
    Promise.race([Promise.all([loaded, document.fonts ? document.fonts.ready : null, wait(reduce ? 300 : 2700)]), wait(5000)]).then(() => {
      loader.classList.add('is-done');
      document.documentElement.classList.remove('is-loading');
      setTimeout(() => loader.remove(), 1300);
      setTimeout(resolve, reduce ? 0 : 450);
    });
  });

  const brl = (n) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
  const waLink = (msg) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;

  $$('[data-whats]').forEach((a) => { a.href = waLink(a.dataset.whats); a.target = '_blank'; a.rel = 'noopener'; });

  /* ==========================================================================
     Catálogo de conceito: nomes, preços e prazos
     ========================================================================== */
  const NAMES = {
    model: { classico: 'Clássico', mergulhador: 'Mergulhador', cronografo: 'Cronógrafo' },
    case: { aco: 'Aço', titanio: 'Titânio', ceramica: 'Cerâmica preta', rose: 'Ouro rosé' },
    dial: { azul: 'Azul-noite', marfim: 'Marfim', verde: 'Verde-garrafa', preto: 'Preto fosco' },
    strap: { couro: 'Couro italiano', borracha: 'Borracha', nato: 'NATO premium', aco: 'Aço' }
  };
  const PRICE = {
    model: { classico: 4900, mergulhador: 5600, cronografo: 7900 },
    case: { aco: 0, titanio: 900, ceramica: 1400, rose: 6500 },
    strap: { couro: 0, borracha: 350, nato: 480, aco: 1200 },
    engrave: 180
  };
  const DAYS = { model: { classico: 25, mergulhador: 30, cronografo: 38 }, case: { aco: 0, titanio: 3, ceramica: 7, rose: 10 }, engrave: 2 };
  const CALIBER = { classico: 'ORB-01', mergulhador: 'ORB-01M', cronografo: 'ORB-03C' };
  const priceOf = (c) => PRICE.model[c.model] + PRICE.case[c.case] + PRICE.strap[c.strap] + (c.engrave ? PRICE.engrave : 0);
  const daysOf = (c) => DAYS.model[c.model] + DAYS.case[c.case] + (c.engrave ? DAYS.engrave : 0);

  const COLLECTIONS = {
    mare: [
      { id: 'mare-300', name: 'Maré 300', cfg: { model: 'mergulhador', case: 'aco', dial: 'azul', strap: 'aco', size: 42 } },
      { id: 'mare-noturno', name: 'Maré Noturno', cfg: { model: 'mergulhador', case: 'titanio', dial: 'preto', strap: 'borracha', size: 42 } },
      { id: 'mare-verde', name: 'Maré Verde', cfg: { model: 'mergulhador', case: 'aco', dial: 'verde', strap: 'nato', size: 39 } }
    ],
    eclipse: [
      { id: 'eclipse-lunar', name: 'Eclipse Lunar', cfg: { model: 'cronografo', case: 'ceramica', dial: 'preto', strap: 'borracha', size: 42 } },
      { id: 'eclipse-cobre', name: 'Eclipse Cobre', cfg: { model: 'cronografo', case: 'rose', dial: 'azul', strap: 'couro', size: 42 } },
      { id: 'eclipse-aco', name: 'Eclipse Aço', cfg: { model: 'cronografo', case: 'aco', dial: 'marfim', strap: 'aco', size: 39 } }
    ],
    meridiano: [
      { id: 'meridiano-36', name: 'Meridiano 36', cfg: { model: 'classico', case: 'aco', dial: 'marfim', strap: 'couro', size: 36 } },
      { id: 'meridiano-rose', name: 'Meridiano Rosé', cfg: { model: 'classico', case: 'rose', dial: 'marfim', strap: 'couro', size: 39 } },
      { id: 'meridiano-verde', name: 'Meridiano Verde', cfg: { model: 'classico', case: 'aco', dial: 'verde', strap: 'aco', size: 39 } }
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
    ? window.ORBE3D.init(canvas).then((o) => { three = o; syncWatch(true); return o; }).catch(() => null)
    : Promise.resolve(null);
  threeReady.then((o) => { if (!o) { canvas.hidden = true; $('.config__fallback').hidden = false; $$('.config__drag').forEach((e) => { e.hidden = true; }); } });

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
      img.src = `assets/media/models/${m.id}.webp`;
      img.alt = `ORBE ${m.name}: caixa em ${NAMES.case[m.cfg.case].toLowerCase()}, mostrador ${NAMES.dial[m.cfg.dial].toLowerCase()}, pulseira ${NAMES.strap[m.cfg.strap].toLowerCase()}`;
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
  let lastPrice = 0, lastKey = '';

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

  function setFlip(toBack) {
    flipBtn.setAttribute('aria-pressed', String(toBack));
    flipBtn.textContent = toBack ? 'Ver mostrador' : 'Ver fundo da caixa';
    if (three) three.showBack(toBack);
  }

  function updateConfig() {
    const c = readCfg();
    syncWatch();
    $('[data-val="case"]').textContent = NAMES.case[c.case];
    $('[data-val="dial"]').textContent = NAMES.dial[c.dial];
    $('[data-val="strap"]').textContent = NAMES.strap[c.strap];
    $('#engraveCount').textContent = `${engrave.value.length}/24`;

    const total = priceOf(c);
    const piece = `ORBE ${NAMES.model[c.model]} ${c.size} mm · ${NAMES.case[c.case]} · mostrador ${NAMES.dial[c.dial].toLowerCase()} · ${NAMES.strap[c.strap].toLowerCase()}`;
    $('#cfgPiece').textContent = piece;
    $('#cfgSlot').setAttribute('aria-label', `Prévia 3D: ${piece}`);
    $('#cfgTime').textContent = `cerca de ${daysOf(c)} dias úteis`;
    $('#cfgInst').textContent = `10x de ${brl(total / 10)} (ilustrativo)`;

    const out = $('#cfgTotal');
    if (motion && lastPrice) {
      const o = { v: lastPrice };
      gsap.to(o, { v: total, duration: .9, ease: 'power3.out', onUpdate: () => { out.textContent = brl(o.v); } });
    } else out.textContent = brl(total);
    lastPrice = total;

    const msg = [
      'Olá, ORBE! Quero encomendar este relógio:', '',
      `• Modelo: ${NAMES.model[c.model]} (calibre ${CALIBER[c.model]})`,
      `• Caixa: ${NAMES.case[c.case]}, ${c.size} mm`,
      `• Mostrador: ${NAMES.dial[c.dial]}`,
      `• Pulseira: ${NAMES.strap[c.strap]}`,
      `• Gravação no fundo: ${c.engrave ? `"${c.engrave}"` : 'sem gravação'}`, '',
      `Preço estimado: ${brl(total)}`,
      `Prazo estimado: cerca de ${daysOf(c)} dias úteis`, '',
      '(Montado no configurador do site.)'
    ].join('\n');
    $('#cfgWhats').href = waLink(msg);
  }

  form.addEventListener('change', (e) => { if (e.target === engrave) return; setFlip(false); updateConfig(); });
  form.addEventListener('submit', (e) => e.preventDefault());
  engrave.addEventListener('input', () => { if (three) three.setEngraving(engrave.value); setFlip(true); updateConfig(); });
  engrave.addEventListener('focus', () => setFlip(true));
  flipBtn.addEventListener('click', () => setFlip(flipBtn.getAttribute('aria-pressed') !== 'true'));

  function applyPreset(cfg) {
    ['model', 'case', 'dial', 'strap', 'size'].forEach((k) => {
      const input = form.querySelector(`input[name="${k}"][value="${cfg[k]}"]`);
      if (input) input.checked = true;
    });
    setFlip(false);
    updateConfig();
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
  $('#svcForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const brand = $('#svcBrand'), name = $('#svcName');
    const ok = [req(brand, $('#svcBrandErr')), req(name, $('#svcNameErr'))];
    if (ok.includes(false)) { (ok[0] ? name : brand).focus(); return; }
    const svc = new FormData(e.target).get('svc');
    const msg = ['Olá, ORBE! Quero agendar um serviço:', '', `• Serviço: ${svc}`, `• Relógio: ${brand.value.trim()}`, `• Nome: ${name.value.trim()}`, '', 'Qual o melhor dia para levar o relógio ao atelier?'].join('\n');
    window.open(waLink(msg), '_blank', 'noopener');
  });

  /* ==========================================================================
     Atendimento privado: próximos 7 dias
     ========================================================================== */
  const TIMES = ['10:00', '11:30', '14:00', '15:30', '17:00'];
  const daysEl = $('#bkDays'), timesEl = $('#bkTimes');
  const wk = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(today); d.setDate(today.getDate() + i + 1); return d; });
  const closedDay = (d) => d.getDay() === 0 || d.getDay() === 1; // atelier abre de terça a sábado

  daysEl.innerHTML = days.map((d, i) => {
    const closed = closedDay(d);
    return `<label class="bk__day"><input type="radio" name="day" value="${i}" ${closed ? 'disabled' : ''} aria-label="${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}${closed ? ', fechado' : ''}">
      <span><small>${wk[d.getDay()]}</small><strong>${d.getDate()}</strong><small>${closed ? 'fechado' : d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></span></label>`;
  }).join('');

  function busy(d, t) { const seed = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate(); return ((seed * 7 + t * 13) % 5) < 2; }
  function renderTimes(i) {
    const d = days[i];
    timesEl.innerHTML = TIMES.map((t, k) => {
      const b = busy(d, k);
      return `<label class="bk__time"><input type="radio" name="time" value="${t}" ${b ? 'disabled' : ''} aria-label="${t}${b ? ', reservado' : ''}"><span>${t}${b ? '<small>reservado</small>' : ''}</span></label>`;
    }).join('');
    const free = TIMES.filter((_, k) => !busy(d, k)).length;
    $('#bkHint').textContent = `${free} livres em ${d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric' })}`;
  }
  timesEl.innerHTML = '<p class="bk__empty">Escolha um dia para ver os horários.</p>';
  daysEl.addEventListener('change', (e) => { renderTimes(Number(e.target.value)); $('#bkSlotErr').hidden = true; });

  const phone = $('#bkPhone');
  phone.addEventListener('input', () => {
    const d = phone.value.replace(/\D/g, '').slice(0, 11);
    let out = d;
    if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length === 11) out = `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
    else if (d.length > 6) out = `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    phone.value = out;
  });

  $('#bkForm').addEventListener('submit', (e) => {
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
    const when = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    const lines = [`• Dia: ${when}`, `• Horário: ${time}`, `• Formato: ${fd.get('mode').toLowerCase()}`, `• Nome: ${$('#bkName').value.trim()}`, `• WhatsApp: ${phone.value}`];
    $('#bkMsg').textContent = lines.join('\n');
    $('#bkWhats').href = waLink(['Olá, ORBE! Quero confirmar um atendimento privado:', '', ...lines].join('\n'));
    const box = $('#bkConfirm');
    box.hidden = false; box.focus();
    if (motion) gsap.from(box, { autoAlpha: 0, y: 20, duration: 1, ease: 'expo.out' });
    const chosen = timesEl.querySelector('input:checked');
    if (chosen) { chosen.checked = false; chosen.disabled = true; chosen.nextElementSibling.innerHTML = `${time}<small>seu horário</small>`; }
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
  let lenis = null;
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
  let ticking = false, lastY = 0;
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
    dotLinks.forEach((a) => { const on = a.dataset.dot === id; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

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
        type: 'lines', mask: 'lines', autoSplit: true,
        onSplit(self) {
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
    loaderDone.then(() => heroIn.play());

    // blocos de texto e listas
    gsap.utils.toArray('.essence .body, .metals, .specs, .models, .timeline, .svc-list, .acc, .quote, .faq__list, .form, .sum').forEach((el) => {
      gsap.from(el, { autoAlpha: 0, y: 28, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
    });

    const mm = gsap.matchMedia();
    mm.add('(min-width: 901px)', () => {
      // coleções: trilho horizontal fixado
      const track = $('.coll-track');
      const dist = () => track.scrollWidth - window.innerWidth;
      // a seção cabe inteira na tela; o trilho só anda depois de uma pausa curta
      gsap.timeline({ scrollTrigger: { trigger: '.collections', start: 'top top', end: () => '+=' + (dist() + window.innerHeight * 0.35), pin: true, scrub: 1, invalidateOnRefresh: true } })
        .to({}, { duration: 0.15 })
        .to(track, { x: () => -dist(), ease: 'none', duration: 1 });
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
