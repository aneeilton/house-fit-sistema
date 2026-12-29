/* Painel "Produtos a vencer" — usado na Gestão (Operação → Validade) e na Recepção.
   Recebe os lotes já calculados ({ lote, prod, ate, vend }) e devolve o HTML do painel
   em três colunas por urgência, com a ação sugerida em cada produto e a prioridade do dia.
   Faixas (as mesmas do resumo da Gestão):
     não vender = não sobra tempo de consumo (validade − dias de consumo ≤ 0)
     até 45 / até 60 / até 90 dias para vencer; acima disso, ok. */
(function(){
  function esc(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function dataCurta(iso){ var p = String(iso).slice(0,10).split('-'); return p[2] + '/' + p[1] + '/' + p[0].slice(2); }

  function faixa(l){
    if (l.vend <= 0) return 'nao_vender';
    if (l.ate <= 45) return 'd45';
    if (l.ate <= 60) return 'd60';
    if (l.ate <= 90) return 'd90';
    return 'ok';
  }
  function acao(l){
    var f = faixa(l), q = l.lote.quantidade || 1;
    if (f === 'nao_vender') return 'Retirar da venda';
    if (f === 'd45') return q >= 6 ? 'Promoção hoje' : 'Pôr no balcão';
    if (f === 'd60') return q >= 10 ? 'Montar kit / combo' : 'Destaque na vitrine';
    return 'Só acompanhar';
  }

  var COLS = [
    { id: 'verm', titulo: 'Agir agora', sub: 'até 45 dias', faixas: ['nao_vender','d45'] },
    { id: 'amar', titulo: 'Até 60 dias', sub: 'planejar a saída', faixas: ['d60'] },
    { id: 'verd', titulo: 'Até 90 dias', sub: 'acompanhar', faixas: ['d90'] }
  ];

  function cardHtml(l){
    var q = l.lote.quantidade || 1, f = faixa(l);
    return '<div class="vp-card">'
      + '<div class="vp-card-l1"><b title="' + esc(l.prod.nome) + '">' + esc(l.prod.nome) + '</b>'
      + '<button class="vp-baixa" data-baixa="' + esc(l.lote.id) + '" title="Dar baixa neste lote (vendido ou retirado)">baixa</button></div>'
      + '<div class="vp-card-l2"><span>' + q + ' un</span><span>' + (f === 'nao_vender' ? 'vence ' + dataCurta(l.lote.validade) : 'vence em ' + l.ate + ' d') + '</span></div>'
      + '<span class="vp-acao">' + acao(l) + '</span>'
      + '</div>';
  }

  window.painelValidadeHtml = function(linhas, opts){
    opts = opts || {};
    var porFaixa = { nao_vender: [], d45: [], d60: [], d90: [], ok: [] };
    linhas.forEach(function(l){ porFaixa[faixa(l)].push(l); });
    var urgentes = porFaixa.nao_vender.concat(porFaixa.d45);
    var unUrg = urgentes.reduce(function(s, l){ return s + (l.lote.quantidade || 1); }, 0);
    var emAcao = urgentes.length + porFaixa.d60.length;

    var h = '<div class="vp">';
    h += '<div class="vp-top"><div class="vp-loja"><span class="vp-logo"></span>' + esc(opts.loja || 'House Fit') + '</div>'
      + '<div class="vp-tit"><b>Produtos a vencer</b><small>'
      + (linhas.length ? (emAcao ? emAcao + ' lote' + (emAcao > 1 ? 's' : '') + ' pedem ação · ' + unUrg + ' un para agir agora' : 'Nenhum lote pede ação agora') : 'Nenhum lote lançado ainda')
      + '</small></div></div>';

    h += '<div class="vp-cols">';
    COLS.forEach(function(c){
      var itens = [];
      c.faixas.forEach(function(f){ itens = itens.concat(porFaixa[f]); });
      h += '<div class="vp-col ' + c.id + '"><div class="vp-col-h"><span class="vp-dot"></span>' + c.titulo
        + ' <span class="vp-n">' + itens.length + '</span><small>' + c.sub + '</small></div>';
      h += itens.length ? itens.map(cardHtml).join('') : '<div class="vp-vazio">Nada aqui ✓</div>';
      if (c.id === 'verd' && porFaixa.ok.length){
        h += '<details class="vp-ok"><summary>+ ' + porFaixa.ok.length + ' lote' + (porFaixa.ok.length > 1 ? 's' : '') + ' com mais de 90 dias</summary>'
          + porFaixa.ok.map(cardHtml).join('') + '</details>';
      }
      h += '</div>';
    });
    h += '</div>';

    if (urgentes.length){
      var nomes = [];
      urgentes.forEach(function(l){ if (nomes.indexOf(l.prod.nome) < 0) nomes.push(l.prod.nome); });
      var lista = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0];
      var fora = porFaixa.nao_vender.length;
      h += '<div class="vp-prio"><span class="vp-prio-i">⚠</span><div><b>Prioridade de hoje: ' + esc(lista) + '</b>'
        + '<small>São ' + unUrg + ' unidade' + (unUrg > 1 ? 's' : '') + ' para agir agora'
        + (fora ? ' · ' + fora + ' lote' + (fora > 1 ? 's' : '') + ' já sem tempo de consumo: tirar da prateleira' : ' · fazer a promoção antes de virar perda') + '.</small></div></div>';
    } else if (linhas.length){
      h += '<div class="vp-prio ok"><span class="vp-prio-i">✓</span><div><b>Nada urgente hoje</b><small>Nenhum produto vence em até 45 dias.</small></div></div>';
    }
    h += '</div>';
    return h;
  };

  if (!document.getElementById('vp-css')){
    var st = document.createElement('style'); st.id = 'vp-css';
    st.textContent = [
      '.vp{background:#fff;border:1.5px solid #FF6E01;border-radius:14px;overflow:hidden;font-family:inherit;color:#1A1A1A;margin-bottom:16px}',
      '.vp-top{display:flex;align-items:center;gap:16px;padding:12px 16px;border-bottom:1px solid rgba(0,0,0,.08)}',
      '.vp-loja{display:flex;align-items:center;gap:8px;font-weight:800;font-size:14px;white-space:nowrap}',
      '.vp-logo{width:18px;height:18px;border-radius:5px;background:#FF6E01;display:inline-block}',
      '.vp-tit{display:flex;flex-direction:column;min-width:0}',
      '.vp-tit b{font-size:15px;font-weight:800}',
      '.vp-tit small{font-size:12px;color:#6b6b6b}',
      '.vp-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:12px}',
      '.vp-col{border-radius:12px;padding:10px;min-width:0}',
      '.vp-col.verm{background:#FDECEC}.vp-col.amar{background:#FEF5DC}.vp-col.verd{background:#E7F5EC}',
      '.vp-col-h{display:flex;align-items:center;gap:6px;font-weight:800;font-size:13px;margin:2px 2px 8px;flex-wrap:wrap}',
      '.vp-col-h small{flex-basis:100%;font-weight:500;font-size:11px;color:#6b6b6b;margin-left:14px;margin-top:-2px}',
      '.vp-dot{width:8px;height:8px;border-radius:50%;display:inline-block}',
      '.verm .vp-col-h{color:#B42318}.verm .vp-dot{background:#D92D20}',
      '.amar .vp-col-h{color:#8A5A00}.amar .vp-dot{background:#C98A00}',
      '.verd .vp-col-h{color:#1E7B34}.verd .vp-dot{background:#1E7B34}',
      '.vp-n{background:rgba(255,255,255,.8);border-radius:999px;padding:0 7px;font-size:11.5px}',
      '.vp-card{background:#fff;border-radius:10px;padding:9px 10px;margin-bottom:8px;box-shadow:0 1px 2px rgba(0,0,0,.06)}',
      '.vp-card-l1{display:flex;align-items:flex-start;gap:6px;justify-content:space-between}',
      '.vp-card-l1 b{font-size:13px;font-weight:700;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
      '.vp-card-l2{display:flex;justify-content:space-between;font-size:11.5px;color:#555;margin:3px 0 7px;font-weight:600}',
      '.vp-acao{display:inline-block;font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:999px}',
      '.verm .vp-acao{background:#FDECEC;color:#B42318}.amar .vp-acao{background:#FEF5DC;color:#8A5A00}.verd .vp-acao{background:#E7F5EC;color:#1E7B34}',
      '.vp-baixa{background:none;border:0;font:inherit;font-size:10.5px;color:#8a8a8a;text-decoration:underline;cursor:pointer;padding:0;flex:none}',
      '.vp-vazio{font-size:12px;color:#6b6b6b;padding:6px 4px}',
      '.vp-ok summary{font-size:11.5px;color:#1E7B34;font-weight:700;cursor:pointer;margin:2px 2px 6px}',
      '.vp-prio{display:flex;gap:10px;align-items:flex-start;margin:0 12px 12px;padding:10px 12px;border:1px solid rgba(0,0,0,.08);border-radius:10px;background:#fff}',
      '.vp-prio b{font-size:13px;display:block}.vp-prio small{font-size:12px;color:#555}',
      '.vp-prio-i{color:#D92D20;font-size:16px;line-height:1.1}.vp-prio.ok .vp-prio-i{color:#1E7B34}',
      '@media (max-width:700px){.vp-cols{grid-template-columns:1fr}.vp-top{flex-direction:column;align-items:flex-start;gap:6px}}'
    ].join('\n');
    document.head.appendChild(st);
  }
})();
