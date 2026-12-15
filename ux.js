/* =====================================================================
   Gestão House — melhorias de uso no celular
   1. Voltar (gesto do iPhone / botão do Android) volta à tela anterior
   2. Segurar um botão da barra de baixo abre atalhos da área
   3. Deslizar para o lado troca de tela dentro da área
   4. Barra de baixo encolhe ao rolar para baixo
   5. Aviso "Salvando… / ✓ Salvo" em toda gravação feita pelo usuário
   6. Ao abrir o app: resumo do último caixa fechado (uma vez por dia)
   7. Entrada suave das telas e ícone que anima
   8. Vidro refinado: pílula que desliza, brilho que segue o toque, lente
   Só muda a apresentação: nenhuma gravação nova no banco.
   ===================================================================== */
(function(){
  'use strict';
  var REDUZIR = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CELULAR = function(){ return window.innerWidth < 900; };

  /* ---------- estilos ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '#hf-atalhos,#hf-atalhos button,#hf-salvo,#hf-fim,#hf-fim button{font-family:var(--pt-sf, system-ui, -apple-system, "Segoe UI", sans-serif)}',
    '#hf-bottomnav{transition:transform .22s ease, padding .22s ease, left .22s ease, right .22s ease;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}',
    '#hf-bottomnav .lbl{transition:opacity .18s ease, max-height .22s ease;max-height:16px;overflow:hidden}',
    '#hf-bottomnav.hf-mini{left:22%;right:22%;padding:3px}',
    '#hf-bottomnav.hf-mini .lbl{opacity:0;max-height:0}',
    '#hf-bottomnav.hf-mini button{padding:7px 0}',
    '#hf-bottomnav button.on svg{animation:hfPop .32s ease}',
    '@keyframes hfPop{0%{transform:scale(1)}45%{transform:scale(1.22)}100%{transform:scale(1)}}',
    '.hf-enter .card{animation:hfIn .28s ease both;animation-delay:calc(var(--hf-i,0) * 45ms)}',
    '@keyframes hfIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
    '.hf-slide-l{animation:hfSlideL .22s ease both}.hf-slide-r{animation:hfSlideR .22s ease both}',
    '@keyframes hfSlideL{from{opacity:.3;transform:translateX(28px)}to{opacity:1;transform:none}}',
    '@keyframes hfSlideR{from{opacity:.3;transform:translateX(-28px)}to{opacity:1;transform:none}}',
    '#hf-atalhos{position:fixed;z-index:60;background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%);border:1px solid rgba(255,255,255,.9);border-radius:18px;box-shadow:0 14px 40px -12px rgba(16,40,30,.45);padding:6px;min-width:190px;animation:hfIn .16s ease both}',
    '#hf-atalhos .hd{font-size:11.5px;font-weight:700;color:#6b7a73;text-transform:uppercase;letter-spacing:.04em;padding:8px 12px 4px}',
    '#hf-atalhos button{display:block;width:100%;text-align:left;border:0;background:none;font:inherit;font-size:15px;font-weight:600;color:#14241d;padding:12px;border-radius:12px;cursor:pointer}',
    '#hf-atalhos button.on{background:#111;color:#fff}',
    '#hf-atalhos-fundo{position:fixed;inset:0;z-index:59;background:rgba(10,20,15,.18)}',
    '#hf-salvo{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translate(-50%,-140%);z-index:70;background:#111;color:#fff;font-size:14px;font-weight:600;padding:10px 16px;border-radius:99px;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);transition:transform .22s ease;pointer-events:none;white-space:nowrap}',
    '#hf-salvo.show{transform:translate(-50%,0)}',
    '#hf-salvo.ok{background:#0B7A53}#hf-salvo.erro{background:#B3261E}',
    '.hf-busy{opacity:.6;pointer-events:none}',
    '#hf-fim{-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%);position:fixed;left:12px;right:12px;bottom:calc(96px + env(safe-area-inset-bottom));z-index:65;max-width:420px;margin:0 auto;background:rgba(255,255,255,.8);border-radius:22px;padding:18px 18px 14px;box-shadow:0 18px 50px -14px rgba(16,40,30,.5);border:1px solid rgba(255,255,255,.9);animation:hfIn .3s ease both}',
    '#hf-fim .t{font-size:17px;font-weight:800;color:#0B7A53;display:flex;align-items:center;gap:8px}',
    '#hf-fim .l{display:flex;justify-content:space-between;font-size:14px;color:#14241d;padding:6px 0;border-bottom:1px solid #eef2f0}',
    '#hf-fim .l b{font-variant-numeric:tabular-nums}',
    '#hf-fim .s{font-size:12.5px;color:#6b7a73;margin-top:8px}',
    '#hf-fim button{margin-top:10px;width:100%;border:0;border-radius:14px;background:#111;color:#fff;font:inherit;font-weight:700;padding:11px;cursor:pointer}',
    '@media (min-width:900px){#hf-fim{bottom:24px}}',
    '@media (prefers-reduced-motion: reduce){.hf-enter .card,.hf-slide-l,.hf-slide-r,#hf-bottomnav button.on svg{animation:none}}'
  ].join('\n');
  document.head.appendChild(css);

  function esperarNav(cb){
    if (window.hfNav) return cb(window.hfNav);
    var n = 0, t = setInterval(function(){ if (window.hfNav || ++n > 100){ clearInterval(t); if (window.hfNav) cb(window.hfNav); } }, 100);
  }

  esperarNav(function(nav){
    var AREAS = nav.AREAS, bottom = nav.bottom;
    function areaPorId(id){ return AREAS.filter(function(a){ return a.id === id; })[0]; }
    function atual(){ var m = nav.viewToArea[nav.activeView()]; return m ? { area: m.area, idx: m.idx } : null; }

    /* ---------- 1. voltar ---------- */
    var voltando = false, ultimaChave = null, direcao = 0;
    function chave(a, i){ return a + ':' + i; }
    window.hfOnSync = function(areaId, idx){
      var k = chave(areaId, idx);
      if (k !== ultimaChave){ entrar(direcao); direcao = 0; }
      if (voltando){ voltando = false; ultimaChave = k; return; }
      if (k === ultimaChave) return;
      if (ultimaChave === null) history.replaceState({ hf: k }, '');
      else history.pushState({ hf: k }, '');
      ultimaChave = k;
    };
    window.addEventListener('popstate', function(e){
      var k = e.state && e.state.hf; if (!k) return;
      fecharAtalhos();
      var p = k.split(':');
      voltando = true;
      nav.go(p[0], parseInt(p[1], 10) || 0);
    });
    var a0 = atual(); if (a0){ ultimaChave = chave(a0.area.id, a0.idx); history.replaceState({ hf: ultimaChave }, ''); }

    /* ---------- 7. entrada suave ---------- */
    function entrar(dir){
      if (REDUZIR) return;
      setTimeout(function(){
        var v = document.querySelector('.view.active'); if (!v) return;
        v.classList.remove('hf-enter', 'hf-slide-l', 'hf-slide-r'); void v.offsetWidth;
        if (dir){ v.classList.add(dir > 0 ? 'hf-slide-l' : 'hf-slide-r'); }
        else {
          Array.prototype.slice.call(v.querySelectorAll('.card'), 0, 10).forEach(function(c, i){ c.style.setProperty('--hf-i', i); });
          v.classList.add('hf-enter');
        }
        setTimeout(function(){ v.classList.remove('hf-enter', 'hf-slide-l', 'hf-slide-r'); }, 900);
      }, 0);
    }

    /* ---------- 2. segurar para atalhos ---------- */
    var segurando = null, abriu = false;
    function fecharAtalhos(){
      ['hf-atalhos', 'hf-atalhos-fundo'].forEach(function(id){ var x = document.getElementById(id); if (x) x.remove(); });
    }
    function abrirAtalhos(btn){
      var area = areaPorId(btn.getAttribute('data-area'));
      if (!area || area.subs.length < 2) return false;
      fecharAtalhos();
      var a = atual();
      var fundo = document.createElement('div'); fundo.id = 'hf-atalhos-fundo';
      fundo.addEventListener('click', fecharAtalhos);
      var m = document.createElement('div'); m.id = 'hf-atalhos';
      m.innerHTML = '<div class="hd">' + area.label + '</div>' + area.subs.map(function(l, i){
        var on = a && a.area.id === area.id && a.idx === i;
        return '<button data-i="' + i + '"' + (on ? ' class="on"' : '') + '>' + l + '</button>';
      }).join('');
      m.addEventListener('click', function(e){
        var b = e.target.closest('button'); if (!b) return;
        fecharAtalhos(); nav.go(area.id, parseInt(b.getAttribute('data-i'), 10) || 0);
      });
      document.body.appendChild(fundo); document.body.appendChild(m);
      var r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
      var left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
      m.style.left = left + 'px';
      m.style.top = Math.max(8, r.top - h - 10) + 'px';
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch(e){} }
      return true;
    }
    bottom.addEventListener('touchstart', function(e){
      var b = e.target.closest('button[data-area]'); if (!b) return;
      abriu = false;
      segurando = setTimeout(function(){ abriu = abrirAtalhos(b); }, 450);
    }, { passive: true });
    ['touchend', 'touchmove', 'touchcancel'].forEach(function(ev){
      bottom.addEventListener(ev, function(){ clearTimeout(segurando); }, { passive: true });
    });
    bottom.addEventListener('contextmenu', function(e){
      var b = e.target.closest('button[data-area]'); if (!b) return;
      e.preventDefault(); if (!abriu) abriu = abrirAtalhos(b);
    });
    bottom.addEventListener('click', function(e){
      if (abriu){ e.stopImmediatePropagation(); e.preventDefault(); abriu = false; }
    }, true);

    /* ---------- 3. deslizar entre telas da mesma área ---------- */
    var t0 = null;
    function rolaDeLado(el){
      for (; el && el !== document.body; el = el.parentElement){
        if (el.matches && el.matches('input,textarea,select,canvas,#hf-subnav,#hf-bottomnav,#hf-atalhos,[contenteditable]')) return true;
        if (el.scrollWidth > el.clientWidth + 2){
          var ox = getComputedStyle(el).overflowX;
          if (ox === 'auto' || ox === 'scroll') return true;
        }
      }
      return false;
    }
    document.addEventListener('touchstart', function(e){
      t0 = null;
      if (!CELULAR() || e.touches.length !== 1 || document.getElementById('hf-atalhos')) return;
      if (!e.target.closest || !e.target.closest('.view.active')) return;
      if (rolaDeLado(e.target)) return;
      var p = e.touches[0];
      if (p.clientX < 24 || p.clientX > window.innerWidth - 24) return;   /* borda é do gesto de voltar do iPhone */
      t0 = { x: p.clientX, y: p.clientY, t: Date.now() };
    }, { passive: true });
    document.addEventListener('touchend', function(e){
      if (!t0) return;
      var p = e.changedTouches[0], dx = p.clientX - t0.x, dy = p.clientY - t0.y, dt = Date.now() - t0.t;
      t0 = null;
      if (dt > 700 || Math.abs(dx) < 70 || Math.abs(dy) > 45 || Math.abs(dx) < Math.abs(dy) * 2) return;
      var sel = window.getSelection && String(window.getSelection()); if (sel) return;
      var a = atual(); if (!a || a.area.views.length < 2) return;
      var novo = a.idx + (dx < 0 ? 1 : -1);
      if (novo < 0 || novo >= a.area.views.length) return;
      direcao = dx < 0 ? 1 : -1;
      nav.go(a.area.id, novo);
    }, { passive: true });

    /* ---------- 4. barra encolhe ao rolar ---------- */
    var ultimoY = window.scrollY, pend = false;
    window.addEventListener('scroll', function(){
      if (pend) return; pend = true;
      requestAnimationFrame(function(){
        pend = false;
        var y = window.scrollY, d = y - ultimoY;
        if (Math.abs(d) < 6) return;
        bottom.classList.toggle('hf-mini', d > 0 && y > 90);
        ultimoY = y;
      });
    }, { passive: true });
  });

  /* ---------- 8. vidro refinado: pílula líquida, brilho do toque, lente ---------- */
  esperarNav(function(nav){
    var bottom = nav.bottom;
    var gota = document.createElement('span'); gota.className = 'hf-gota';
    bottom.insertBefore(gota, bottom.firstChild);
    bottom.classList.add('hf-gota-on');
    function moverGota(){
      var b = bottom.querySelector('button.on[data-area]');
      if (!b){ gota.style.width = '0px'; return; }
      var rb = bottom.getBoundingClientRect(), r = b.getBoundingClientRect();
      gota.style.width = r.width + 'px';
      gota.style.transform = 'translateX(' + (r.left - rb.left - 1) + 'px)';
    }
    var antes = window.hfOnSync;
    window.hfOnSync = function(a, i){ if (antes) antes(a, i); requestAnimationFrame(moverGota); };
    window.addEventListener('resize', moverGota);
    bottom.addEventListener('transitionend', function(e){ if (e.target === bottom) moverGota(); });
    new MutationObserver(function(){ requestAnimationFrame(moverGota); }).observe(bottom, { attributes: true, subtree: true, attributeFilter: ['class'] });
    if (window.ResizeObserver) new ResizeObserver(function(){ moverGota(); }).observe(bottom);
    setTimeout(moverGota, 50); setTimeout(moverGota, 800);
  });

  var VIDRO = '.viz-root .card, .viz-root .kpi, .viz-root .account-card, #app .card, .viz-root .hoje-kpis .k, .viz-root .eq-kpi, .viz-root .updated, #hf-bottomnav, #hf-atalhos, #hf-fim';
  function luz(el, x, y){
    var r = el.getBoundingClientRect();
    el.style.setProperty('--gx', (x - r.left) + 'px');
    el.style.setProperty('--gy', (y - r.top) + 'px');
  }
  var aceso = null, apagar = null;
  document.addEventListener('pointerdown', function(e){
    if (REDUZIR || !e.target.closest) return;
    var el = e.target.closest(VIDRO); if (!el) return;
    luz(el, e.clientX, e.clientY);
    el.classList.add('hf-luz');
    clearTimeout(apagar);
    if (aceso && aceso !== el) aceso.classList.remove('hf-luz');
    aceso = el;
    if (e.pointerType !== 'mouse') apagar = setTimeout(function(){ el.classList.remove('hf-luz'); }, 550);
  }, { passive: true });
  var rafLuz = 0, ultimo = null;
  document.addEventListener('pointermove', function(e){
    if (REDUZIR || e.pointerType !== 'mouse' || !e.target.closest) return;
    ultimo = e;
    if (rafLuz) return;
    rafLuz = requestAnimationFrame(function(){
      rafLuz = 0;
      var el = ultimo.target.closest && ultimo.target.closest(VIDRO);
      if (aceso && aceso !== el) aceso.classList.remove('hf-luz');
      if (!el){ aceso = null; return; }
      luz(el, ultimo.clientX, ultimo.clientY);
      el.classList.add('hf-luz'); aceso = el;
    });
  }, { passive: true });

  /* lente: só no Chrome/Edge de computador e Android (o Safari não aceita filtro SVG no vidro) */
  (function(){
    var ua = navigator.userAgent;
    var chromium = /Chrome\//.test(ua) && !/Edg\/|OPR\//.test(ua) ? true : /Edg\//.test(ua);
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!chromium || ios) return;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
    svg.innerHTML = '<filter id="hf-lente" x="0" y="0" width="100%" height="100%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="1" seed="7" result="r"/>' +
      '<feGaussianBlur in="r" stdDeviation="2" result="rb"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="rb" scale="18" xChannelSelector="R" yChannelSelector="G"/></filter>';
    document.body.appendChild(svg);
    document.documentElement.classList.add('hf-lente');
  })();

  /* ---------- 5. Salvando… / ✓ Salvo ---------- */
  var ultimoToque = { t: 0, btn: null };
  document.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button, .btn, [role=button], input[type=checkbox], select') : null;
    ultimoToque = { t: Date.now(), btn: b };
  }, true);
  document.addEventListener('submit', function(e){
    ultimoToque = { t: Date.now(), btn: e.target.querySelector('button[type=submit]') };
  }, true);

  var pill = null, pillTimer = null, pendentes = 0;
  function mostrar(txt, cls, ms){
    if (!pill){ pill = document.createElement('div'); pill.id = 'hf-salvo'; pill.setAttribute('role', 'status'); document.body.appendChild(pill); }
    pill.textContent = txt; pill.className = 'show ' + (cls || '');
    clearTimeout(pillTimer);
    if (ms) pillTimer = setTimeout(function(){ pill.className = cls || ''; }, ms);
  }
  var IGNORAR = /^(resumo_cache|avisos_tratados)$/;

  function ligarSalvo(){
    var sb = window.sb; if (!sb || !sb.from) return false;
    var p, b;
    try { b = sb.from('resumo_cache').select('id'); p = Object.getPrototypeOf(b); } catch(e){ return false; }
    while (p && !Object.prototype.hasOwnProperty.call(p, 'then')) p = Object.getPrototypeOf(p);
    if (!p || p.__hfSalvo) return !!p;
    var thenOrig = p.then;
    p.__hfSalvo = true;
    p.then = function(ok, fail){
      var metodo = String(this.method || 'GET').toUpperCase();
      var url = this.url ? String(this.url) : '';
      var tabela = (url.match(/\/rest\/v1\/([^?\/]+)/) || [])[1] || '';
      var doUsuario = metodo !== 'GET' && metodo !== 'HEAD' && !IGNORAR.test(tabela) && Date.now() - ultimoToque.t < 4000;
      if (!doUsuario) return thenOrig.call(this, ok, fail);
      var btn = ultimoToque.btn;
      pendentes++;
      var timerMostrar = setTimeout(function(){ mostrar('Salvando…', '', 0); }, 120);
      if (btn && btn.classList) btn.classList.add('hf-busy');
      function fim(res, erro){
        clearTimeout(timerMostrar);
        pendentes = Math.max(0, pendentes - 1);
        if (btn && btn.classList) btn.classList.remove('hf-busy');
        if (erro || (res && res.error)) mostrar('Não salvou. Confira a internet', 'erro', 3500);
        else if (!pendentes){
          mostrar(metodo === 'DELETE' ? '✓ Excluído' : '✓ Salvo', 'ok', 1600);
        }
      }
      return thenOrig.call(this, function(res){ fim(res); return ok ? ok(res) : res; },
        function(err){ fim(null, err); if (fail) return fail(err); throw err; });
    };
    return true;
  }
  var tent = 0, lig = setInterval(function(){ if (ligarSalvo() || ++tent > 150) clearInterval(lig); }, 200);

  /* ---------- 6. último caixa completo, ao abrir o app ----------
     Mostra uma vez por aparelho o último dia (até 4 dias atrás) com planos
     e suplementos lançados. Só lê o que o app já carregou; não grava nada. */
  function brl(v){ return 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function nD(v){ return Number(v) || 0; }
  function iso(d){ return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function nomeDia(dia){
    var h = new Date(); h.setHours(0, 0, 0, 0);
    var d = new Date(dia + 'T00:00:00'), dif = Math.round((h - d) / 86400000);
    var dm = dia.slice(8, 10) + '/' + dia.slice(5, 7);
    return dif === 0 ? 'de hoje' : dif === 1 ? 'de ontem (' + dm + ')' : 'de ' + DIAS[d.getDay()] + ' (' + dm + ')';
  }
  function ultimoCaixa(L){
    for (var k = 0; k <= 4; k++){
      var d = new Date(); d.setDate(d.getDate() - k);
      var dia = iso(d);
      var pl = L.planos.filter(function(e){ return e.data === dia; });
      var su = L.suplementos.filter(function(e){ return e.data === dia; })[0];
      if (pl.length && su) return { dia: dia, pl: pl, su: su };
    }
    return null;
  }
  function mostrarCaixa(c0){
    var tPl = c0.pl.reduce(function(s, e){ return s + nD(e.dinheiro) + nD(e.credito) + nD(e.debito) + nD(e.pixC6) + nD(e.entradaTotalPass) + nD(e.entradaNextfitPay) - nD(e.estornos); }, 0);
    var su = c0.su;
    var tSu = nD(su.dinheiro) + nD(su.pix) + nD(su.cartao) + nD(su.crediario) + nD(su.recebParcDinheiro) + nD(su.recebParcPix);
    var ant = document.getElementById('hf-fim'); if (ant) ant.remove();
    var c = document.createElement('div'); c.id = 'hf-fim'; c.setAttribute('role', 'status');
    c.innerHTML = '<div class="t">✓ Caixa ' + nomeDia(c0.dia) + ' fechado</div>' +
      '<div class="l"><span>Planos (' + c0.pl.length + (c0.pl.length === 1 ? ' período' : ' períodos') + ')</span><b>' + brl(tPl) + '</b></div>' +
      '<div class="l"><span>Suplementos</span><b>' + brl(tSu) + '</b></div>' +
      '<div class="l" style="border:0"><span><b>Total do dia</b></span><b>' + brl(tPl + tSu) + '</b></div>' +
      '<button type="button">Ok</button>';
    c.querySelector('button').addEventListener('click', function(){ c.remove(); });
    document.body.appendChild(c);
    setTimeout(function(){ if (c.parentNode) c.remove(); }, 15000);
  }
  var CHAVE = 'hf-caixa-visto', esperas = 0;
  var vigia = setInterval(function(){
    if (++esperas > 120){ clearInterval(vigia); return; }
    var login = document.getElementById('tela-login');
    if (login && getComputedStyle(login).display !== 'none') return;
    if (!window.hfFinPronto) return;
    var L = window.LANCAMENTOS; if (!L || !L.planos || !L.suplementos) return;
    clearInterval(vigia);
    var c0 = ultimoCaixa(L); if (!c0) return;
    var visto = null; try { visto = localStorage.getItem(CHAVE); } catch(e){}
    if (visto === c0.dia) return;
    try { localStorage.setItem(CHAVE, c0.dia); } catch(e){}
    setTimeout(function(){ mostrarCaixa(c0); }, 900);
  }, 1000);
})();
