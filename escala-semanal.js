/* ==================================================================
   ESCALA SEMANAL DO SALÃO — quadro fixo da semana (Equipe → Escala)
   Fica em escala_config.semanal (id = 1). É a escala de quem está no salão;
   não muda a jornada do contrato nem o ponto (esses ficam no Contábil).
   ================================================================== */
window.initEscalaSemanal = async function initEscalaSemanal(){
  'use strict';
  var box = document.getElementById('mod-escala-semanal');
  if (!box || !window.sb) return;
  var sb = window.sb, D = null, edit = null;

  var COR_FIXA = { nataly:'#FF6E01', usiane:'#2F6FE4', fabiano:'#4E8A1E', karina:'#8E44C9' };
  var PAL = ['#C2410C','#0E7490','#7C3AED','#B45309','#15803D','#BE185D','#1D4ED8','#4D7C0F'];
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]; }); }
  function chave(n){ return String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().split(' ')[0]; }
  function cor(nome, nota){
    if (nota) return '#8A3B22';
    var k = chave(nome); if (COR_FIXA[k]) return COR_FIXA[k];
    var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return PAL[h % PAL.length];
  }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function nomesEquipe(){
    var L = (typeof LANCAMENTOS !== 'undefined' && LANCAMENTOS.colaboradores) ? LANCAMENTOS.colaboradores : [];
    var s = {}; L.filter(function(c){ return c.ativo !== false; }).forEach(function(c){ s[String(c.nome).split(' ')[0]] = 1; });
    ((D && D.blocos) || []).forEach(function(b){ (b.linhas || []).forEach(function(l){ if (l.nome) s[l.nome] = 1; }); });
    return Object.keys(s).sort();
  }

  async function carregar(){
    var r = await sb.from('escala_config').select('semanal').eq('id', 1).maybeSingle();
    D = (r.data && r.data.semanal) || { titulo:'Escala semanal', rodape:'', blocos:[] };
    if (!Array.isArray(D.blocos)) D.blocos = [];
  }

  /* ---------- visualização ---------- */
  function linhaHTML(l){
    var esq = l.rotulo
      ? '<span class="esw-rot"><b>' + esc(l.rotulo) + '</b>' + (l.sub ? '<small>' + esc(l.sub) + '</small>' : '') + '</span>'
      : '<span class="esw-hora">' + esc(l.ini || '') + ' – ' + esc(l.fim || '') + (l.nota ? ' <em>' + esc(l.nota) + '</em>' : '') + '</span>';
    return '<div class="esw-linha">' + esq + '<span class="esw-chip" style="background:' + cor(l.nome, l.nota) + '">' + esc(l.nome || '—') + '</span></div>';
  }
  function ver(){
    var h = '<div class="card esw"><div class="esw-topo"><div><h3>' + esc(D.titulo || 'Escala semanal') + '</h3><div class="cardsub">Quem está no salão em cada horário, em ordem de entrada. Não muda a jornada do contrato nem o ponto.</div></div>';
    h += '<div class="esw-acoes"><button class="mod-mini" data-esw="editar">editar</button><button class="btn-dash" data-esw="png"' + (D.blocos.length ? '' : ' disabled') + '>Baixar imagem</button></div></div>';
    if (!D.blocos.length) h += '<div class="mod-vazio">Nenhuma escala semanal cadastrada. Toque em editar para montar.</div>';
    h += '<div class="esw-grade">';
    D.blocos.forEach(function(b){
      h += '<div class="esw-bloco"><div class="esw-tit">' + esc(b.titulo) + '</div>' + (b.linhas || []).map(linhaHTML).join('');
      if (b.pico) h += '<div class="esw-pico">' + esc(b.pico) + '</div>';
      h += '</div>';
    });
    h += '</div>' + (D.rodape ? '<div class="esw-rodape">' + esc(D.rodape) + '</div>' : '') + '<div class="esw-msg" id="esw-msg"></div></div>';
    box.innerHTML = h;
  }

  /* ---------- edição ---------- */
  function campo(bi, li, k, v, ph, w){ return '<input class="mod-campo" data-eb="' + bi + '" data-el="' + li + '" data-ek="' + k + '" value="' + esc(v || '') + '" placeholder="' + ph + '" style="width:' + w + '"' + (k === 'nome' ? ' list="esw-nomes"' : '') + '>'; }
  function editar(){
    var h = '<div class="card esw"><div class="esw-topo"><div><h3>Editar escala semanal</h3><div class="cardsub">Cada bloco é um grupo de dias. Numa linha, preencha início e fim, ou um texto no lugar do horário (ex.: Funcional Kids). "Nota" marca aula.</div></div></div>';
    h += '<datalist id="esw-nomes">' + nomesEquipe().map(function(n){ return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>';
    h += '<div class="mod-linha"><label class="cardsub" style="margin:0">Título</label><input class="mod-campo" data-eg="titulo" value="' + esc(edit.titulo || '') + '" style="flex:1;min-width:180px"></div>';
    edit.blocos.forEach(function(b, bi){
      h += '<div class="esw-ebloco"><div class="mod-linha"><input class="mod-campo" data-eb="' + bi + '" data-ek="titulo" value="' + esc(b.titulo || '') + '" placeholder="Dias (ex.: Segunda • Quarta • Sexta)" style="flex:1;min-width:180px;font-weight:600">';
      h += '<button class="mod-mini" data-esw="subir" data-b="' + bi + '"' + (bi ? '' : ' disabled') + '>↑</button><button class="mod-mini" data-esw="delbloco" data-b="' + bi + '" style="color:#b42318">remover bloco</button></div>';
      (b.linhas || []).forEach(function(l, li){
        h += '<div class="mod-linha esw-elinha">' + campo(bi, li, 'ini', l.ini, 'início', '74px') + campo(bi, li, 'fim', l.fim, 'fim', '74px') + campo(bi, li, 'rotulo', l.rotulo, 'ou texto', '130px') + campo(bi, li, 'sub', l.sub, 'detalhe', '150px') + campo(bi, li, 'nome', l.nome, 'nome', '110px') + campo(bi, li, 'nota', l.nota, 'nota', '70px');
        h += '<button class="mod-mini" data-esw="dellinha" data-b="' + bi + '" data-l="' + li + '" title="remover linha" style="color:#b42318">×</button></div>';
      });
      h += '<div class="mod-linha"><button class="mod-mini" data-esw="addlinha" data-b="' + bi + '">+ linha</button></div>';
      h += '<div class="mod-linha"><input class="mod-campo" data-eb="' + bi + '" data-ek="pico" value="' + esc(b.pico || '') + '" placeholder="Destaque do bloco (ex.: Pico 18h–20h: …)" style="flex:1;min-width:180px"></div></div>';
    });
    h += '<div class="mod-linha"><button class="mod-mini" data-esw="addbloco">+ bloco de dias</button></div>';
    h += '<div class="mod-linha"><label class="cardsub" style="margin:0">Rodapé</label><input class="mod-campo" data-eg="rodape" value="' + esc(edit.rodape || '') + '" style="flex:1;min-width:180px"></div>';
    h += '<div class="mod-linha"><button class="btn-dash" data-esw="salvar">Salvar</button><button class="mod-mini" data-esw="cancelar">cancelar</button></div><div class="esw-msg" id="esw-msg"></div></div>';
    box.innerHTML = h;
  }
  function msg(t){ var m = document.getElementById('esw-msg'); if (m) m.textContent = t || ''; }
  function limpa(o){
    o.blocos = o.blocos.map(function(b){
      var L = (b.linhas || []).map(function(l){ var x = {}; ['ini','fim','rotulo','sub','nome','nota'].forEach(function(k){ var v = String(l[k] || '').trim(); if (v) x[k] = v; }); return x; })
        .filter(function(l){ return l.nome || l.ini || l.rotulo; });
      var nb = { titulo: String(b.titulo || '').trim(), linhas: L }; if (String(b.pico || '').trim()) nb.pico = String(b.pico).trim(); return nb;
    }).filter(function(b){ return b.titulo || b.linhas.length; });
    return o;
  }
  function horaOk(v){ return !v || /^([01]\d|2[0-3]):[0-5]\d$/.test(v); }

  /* ---------- imagem ---------- */
  function rr(c, x, y, w, h, r){ c.beginPath(); c.moveTo(x+r, y); c.arcTo(x+w, y, x+w, y+h, r); c.arcTo(x+w, y+h, x, y+h, r); c.arcTo(x, y+h, x, y, r); c.arcTo(x, y, x+w, y, r); c.closePath(); }
  function png(){
    var W = 880, S = 2, F = 'Inter, "Helvetica Neue", Arial, sans-serif', alt = 150;
    D.blocos.forEach(function(b){ alt += 74 + (b.linhas || []).length * 78 + (b.pico ? 56 : 12) + 30; });
    alt += D.rodape ? 60 : 20;
    var cv = document.createElement('canvas'); cv.width = W * S; cv.height = alt * S; var c = cv.getContext('2d'); c.scale(S, S);
    c.fillStyle = '#F4F3F1'; c.fillRect(0, 0, W, alt);
    c.fillStyle = '#111111'; c.fillRect(0, 0, W, 122); c.fillStyle = '#FF6E01'; c.fillRect(0, 118, W, 4);
    c.textAlign = 'center'; c.fillStyle = '#FFFFFF'; c.font = '800 44px ' + F; c.fillText(String(D.titulo || 'Escala semanal').toUpperCase(), W/2, 62);
    c.fillStyle = '#FFB27A'; c.font = '500 22px ' + F; c.fillText('House Fit • ordem de entrada', W/2, 98);
    var y = 152;
    D.blocos.forEach(function(b){
      var L = b.linhas || [], h = 74 + L.length * 78 + (b.pico ? 56 : 12);
      c.save(); c.shadowColor = 'rgba(0,0,0,.08)'; c.shadowBlur = 18; c.shadowOffsetY = 4; c.fillStyle = '#FFFFFF'; rr(c, 32, y, W-64, h, 18); c.fill(); c.restore();
      c.save(); rr(c, 32, y, W-64, h, 18); c.clip(); c.fillStyle = '#111111'; c.fillRect(32, y, W-64, 72); c.restore();
      c.textAlign = 'center'; c.fillStyle = '#FFFFFF'; c.font = '800 30px ' + F; c.fillText(String(b.titulo || '').toUpperCase(), W/2, y + 47);
      var ly = y + 72;
      L.forEach(function(l, i){
        var cy = ly + 39; c.textAlign = 'left';
        if (l.rotulo){ c.fillStyle = '#333333'; c.font = '700 28px ' + F; c.fillText(l.rotulo, 64, l.sub ? cy + 2 : cy + 10); if (l.sub){ c.fillStyle = '#777777'; c.font = '400 17px ' + F; c.fillText(l.sub, 64, cy + 24); } }
        else { c.fillStyle = '#1A1A1A'; c.font = '800 34px ' + F; var t = (l.ini || '') + ' – ' + (l.fim || ''); c.fillText(t, 64, cy + 12); if (l.nota){ var tw = c.measureText(t).width; c.fillStyle = '#8A3B22'; c.font = '800 18px ' + F; c.fillText(String(l.nota).toUpperCase(), 64 + tw + 14, cy + 10); } }
        c.fillStyle = cor(l.nome, l.nota); rr(c, 576, cy - 26, 246, 52, 26); c.fill();
        c.textAlign = 'center'; c.fillStyle = '#FFFFFF'; c.font = '800 26px ' + F; c.fillText(String(l.nome || '—').toUpperCase(), 699, cy + 9);
        if (i < L.length - 1 || b.pico){ c.fillStyle = '#E6E4E0'; c.fillRect(56, ly + 77, W - 112, 1); }
        ly += 78;
      });
      if (b.pico){ c.fillStyle = '#FFE7D3'; rr(c, 56, ly + 8, W - 112, 40, 10); c.fill(); c.textAlign = 'center'; c.fillStyle = '#7A3300'; var fs = 24; c.font = '700 ' + fs + 'px ' + F; while (c.measureText(b.pico).width > W - 140 && fs > 14){ fs--; c.font = '700 ' + fs + 'px ' + F; } c.fillText(b.pico, W/2, ly + 36); }
      y += h + 30;
    });
    if (D.rodape){ c.textAlign = 'center'; c.fillStyle = '#666666'; c.font = '400 21px ' + F; c.fillText(D.rodape, W/2, y + 14); }
    cv.toBlob(function(bl){
      var nome = 'escala-semanal-house-fit.png', f = new File([bl], nome, { type:'image/png' });
      var cel = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
      if (cel && navigator.canShare && navigator.canShare({ files:[f] })){ navigator.share({ files:[f], title:'Escala semanal' }).catch(function(){}); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    }, 'image/png');
  }

  /* ---------- eventos ---------- */
  async function onClick(e){
    var t = e.target.closest('[data-esw]'); if (!t || !box.contains(t)) return;
    var a = t.dataset.esw, bi = +t.dataset.b, li = +t.dataset.l;
    if (a === 'png'){ png(); return; }
    if (a === 'editar'){ edit = clone(D); if (!edit.blocos.length) edit.blocos.push({ titulo:'', linhas:[{}] }); editar(); return; }
    if (a === 'cancelar'){ edit = null; ver(); return; }
    if (a === 'addlinha'){ edit.blocos[bi].linhas = edit.blocos[bi].linhas || []; edit.blocos[bi].linhas.push({}); editar(); return; }
    if (a === 'dellinha'){ edit.blocos[bi].linhas.splice(li, 1); editar(); return; }
    if (a === 'addbloco'){ edit.blocos.push({ titulo:'', linhas:[{}] }); editar(); return; }
    if (a === 'delbloco'){ if (!window.confirm('Remover o bloco "' + (edit.blocos[bi].titulo || 'sem título') + '"?')) return; edit.blocos.splice(bi, 1); editar(); return; }
    if (a === 'subir' && bi > 0){ var x = edit.blocos[bi]; edit.blocos[bi] = edit.blocos[bi-1]; edit.blocos[bi-1] = x; editar(); return; }
    if (a === 'salvar'){
      var novo = limpa(clone(edit)), ruim = null;
      novo.blocos.forEach(function(b){ b.linhas.forEach(function(l){ if (!horaOk(l.ini) || !horaOk(l.fim)) ruim = l.ini + ' / ' + l.fim; }); });
      if (ruim){ msg('Horário inválido (' + ruim + '). Use o formato 05:00.'); return; }
      t.disabled = true; msg('Salvando…');
      var r = await sb.from('escala_config').update({ semanal: novo, atualizado_em: new Date().toISOString() }).eq('id', 1).select('id');
      if (!r.error && (!r.data || !r.data.length)) r = await sb.from('escala_config').insert({ id: 1, ciclo_sabado: [], personal_feriado_bloqueado: [], semanal: novo });
      t.disabled = false;
      if (r.error){ msg('Não salvou: ' + r.error.message); return; }
      D = novo; edit = null; ver(); msg('Salvo.'); return;
    }
  }
  function onInput(e){
    var t = e.target; if (!edit || !t.dataset) return;
    if (t.dataset.eg){ edit[t.dataset.eg] = t.value; return; }
    if (t.dataset.ek == null) return;
    var b = edit.blocos[+t.dataset.eb]; if (!b) return;
    if (t.dataset.el == null) b[t.dataset.ek] = t.value; else b.linhas[+t.dataset.el][t.dataset.ek] = t.value;
  }

  await carregar();
  ver();
  if (!box.dataset.wired){ box.addEventListener('click', onClick); box.addEventListener('input', onInput); box.dataset.wired = '1'; }
};
