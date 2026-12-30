/* ==================================================================
   CONTÁBIL — parte contábil da House Fit, ligada à Pontual Contabilidade
   1. Jornada 5x2 (42h) com as regras da CLT, por colaborador CLT/estágio
   2. Espelho de ponto por exceção (faltas, atestados, atrasos, extras)
   3. Agenda de obrigações (salário, eSocial, FGTS, INSS, DAS, 13º, férias, ASO)
   4. Vendas x notas (usa os lançamentos de Planos/Suplementos e as notas do Gerencial)
   5. Fechamento do mês: PDF para a Pontual + resumo no painel do escritório
   Tabelas: contabil_func, contabil_ocorrencias, contabil_obrigacoes, contabil_config
   Lê (sem alterar): colaboradores, escala_mensal, gerencial_mensal, LANCAMENTOS.
   Expõe window._contabilAvisos para a tela Início.
   ================================================================== */
window.initContabil = async function initContabil(){
  'use strict';
  var box = document.getElementById('mod-contabil');
  if (!box) return;
  var sb = window.sb;

  var EMPRESA = 'House Fit';
  var OFFICE = { nome:'Pontual Contabilidade', curto:'Pontual', whats:'5575999511407', email:'deborahpontualcontabilidade@gmail.com', prazo:25 };
  var PAINEL = { url:'https://wpviywngfxfwydxzdtos.supabase.co', key:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indwdml5d25nZnhmd3lkeHpkdG9zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkwNjYzNDksImV4cCI6MjEwNDY0MjM0OX0.Tf2nwafl3AxeRL6gpBKeTr8F6iQy3Krrc85kRs07cIg' };
  var LEI = { i42:'2026-12-11', i40:'2028-01-01' };
  var PISO = 1621;
  var DOW = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  var DOWL = ['segunda','terça','quarta','quinta','sexta','sábado','domingo'];
  var MES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  var OC = { falta:'Falta', atestado:'Atestado', atraso:'Atraso', saida:'Saída antes', extra:'Hora extra', folga:'Folga combinada', feriado:'Trabalhou no feriado' };
  var VINC = { clt:'CLT', estagio:'Estágio', pj:'PJ', autonomo:'Autônomo', parceiro:'Parceiro' };

  var S = { col:[], fun:{}, oc:[], obr:{}, cfg:{}, ger:null, escM:null, aba:'resumo', sel:null, ym: window.mesGlobal || hojeISO().slice(0,7), conf:{}, painelNome:'' };

  /* ---------------- utilidades ---------------- */
  function hojeISO(){ var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10); }
  function esc(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function n(v){ var x = parseFloat(v); return isNaN(x) ? 0 : x; }
  function p2(x){ return String(x).padStart(2,'0'); }
  function dk(d){ return d.getFullYear() + '-' + p2(d.getMonth()+1) + '-' + p2(d.getDate()); }
  function pd(s){ var a = String(s).slice(0,10).split('-').map(Number); return new Date(a[0], a[1]-1, a[2]); }
  function addD(d,k){ var x = new Date(d); x.setDate(x.getDate()+k); return x; }
  function addM(d,k){ var x = new Date(d); x.setMonth(x.getMonth()+k); return x; }
  function fd(d){ return p2(d.getDate()) + '/' + p2(d.getMonth()+1); }
  function fdl(d){ return p2(d.getDate()) + '/' + p2(d.getMonth()+1) + '/' + d.getFullYear(); }
  function wd(d){ return (d.getDay()+6)%7; } /* 0 = segunda */
  function toM(t){ if (!t) return null; var a = String(t).split(':'); return (+a[0])*60 + (+a[1]||0); }
  function hh(m){ m = ((m%1440)+1440)%1440; return p2(Math.floor(m/60)) + ':' + p2(m%60); }
  function fH(m){ m = Math.round(m); var s = m < 0 ? '-' : ''; m = Math.abs(m); var h = Math.floor(m/60), r = m%60; return s + (r ? h + 'h' + p2(r) : h + 'h'); }
  function brl(v){ return (v == null ? 0 : v).toLocaleString('pt-BR', { style:'currency', currency:'BRL' }); }
  function brl0(v){ return (v || 0).toLocaleString('pt-BR', { style:'currency', currency:'BRL', maximumFractionDigits:0 }); }
  function norm(s){ return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim(); }
  function uid(){ return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }
  function ymOf(d){ return d.getFullYear() + '-' + p2(d.getMonth()+1); }
  function T0(){ var d = new Date(); d.setHours(0,0,0,0); return d; }
  function limitOn(d){ return d >= pd(LEI.i40) ? 40 : d >= pd(LEI.i42) ? 42 : 44; }

  /* ---------------- feriados e dias úteis ---------------- */
  function pascoa(y){ var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),x=h+l-7*m+114; return new Date(y,Math.floor(x/31)-1,x%31+1); }
  var HC = {};
  function natHol(y){ if (HC[y]) return HC[y]; var o = {};
    [['01-01','Confraternização Universal'],['04-21','Tiradentes'],['05-01','Dia do Trabalho'],['09-07','Independência'],['10-12','Nossa Senhora Aparecida'],['11-02','Finados'],['11-15','Proclamação da República'],['11-20','Consciência Negra'],['12-25','Natal']].forEach(function(p){ o[y+'-'+p[0]] = p[1]; });
    o[dk(addD(pascoa(y),-2))] = 'Sexta-feira Santa'; return HC[y] = o; }
  function feriadoMes(k){ var f = ((S.escM && S.escM.feriados) || []).filter(function(x){ return x.data === k; })[0]; return f || null; }
  function holiday(d){ var k = dk(d), fm = feriadoMes(k); if (fm) return fm.nome || 'Feriado'; return natHol(d.getFullYear())[k] || null; }
  function util(d, sab){ return wd(d) < (sab ? 6 : 5) && !natHol(d.getFullYear())[dk(d)]; }
  function antecipa(d){ var g = 0; while (!util(d) && g++ < 10) d = addD(d,-1); return d; }
  function nthUtil(y,m,k){ var d = new Date(y,m,1), c = 0; for (var g = 0; g < 40; g++){ if (util(d,true) && ++c === k) return d; d = addD(d,1); } return d; }

  /* ---------------- jornada ---------------- */
  function dia(j){ return j && j.e1 && j.s2 ? j : null; }
  function almoco(j){ return (j && j.s1 && j.e2) ? toM(j.e2) - toM(j.s1) : 0; }
  function span(j){ var a = toM(j.e1), b = toM(j.s2); if (b <= a) b += 1440; return b - a; }
  function work(j){ j = dia(j); return j ? span(j) - almoco(j) : 0; }
  function jornada(c){ var f = S.fun[c.id]; return (f && Array.isArray(f.jornada)) ? f.jornada : []; }
  function sabRodizio(c){ var f = S.fun[c.id]; return !!(f && f.dados && f.dados.sab_rodizio); }
  function semanaMin(c){ return jornada(c).reduce(function(a,j,i){ return a + (i === 5 && sabRodizio(c) ? 0 : work(j)); }, 0); }
  function emFolha(c){ return c.ativo !== false && (c.vinculo === 'clt' || c.vinculo === 'estagio') && !(c.demissao && c.demissao < S.ym + '-01'); }
  function equipe(){ return S.col.filter(emFolha).sort(function(a,b){ return a.nome.localeCompare(b.nome); }); }
  function primeiro(nm){ return String(nm||'').split(' ')[0]; }
  function bate(nomeEscala, c){ var a = norm(nomeEscala), b = norm(c.nome); if (!a) return false; return a === b || b.indexOf(a + ' ') === 0 || norm(primeiro(c.nome)) === a || a.replace(/l+/g,'l') === norm(primeiro(c.nome)).replace(/l+/g,'l'); }
  function sabadoEscalado(c, k){ var s = ((S.escM && S.escM.sabados) || []).filter(function(x){ return x.data === k; })[0]; return !!(s && (bate(s.salao, c) || bate(s.recepcao, c))); }
  function feriadoTrabalha(c, k){ var f = feriadoMes(k); return !!(f && !f.fechado && (bate(f.trabalha, c) || bate(f.trabalha2, c))); }

  function regras(c){
    var R = [], J = jornada(c), est = c.vinculo === 'estagio', L = limitOn(T0()), bad = function(t){ R.push(['ba',t]); }, warn = function(t){ R.push(['wa',t]); };
    var G = {}, gp = function(l, lb, m){ var k = l + '|' + m; (G[k] = G[k] || []).push(lb); };
    var total = 0, noite = false, dias = 0, f = S.fun[c.id] || {};
    if (!J.some(dia)){ warn('Jornada não cadastrada. Sem ela não dá para gerar o espelho de ponto.'); }
    J.forEach(function(j, i){
      j = dia(j); if (!j) return; var w = work(j), al = almoco(j), lb = DOW[i];
      if (!(i === 5 && sabRodizio(c))){ total += w; dias++; }
      if ((j.s1 && !j.e2) || (!j.s1 && j.e2)) gp('ba', lb, 'falta uma das batidas do almoço (saída ou retorno).');
      if (j.s1 && j.e2){ var a = toM(j.e1), s = toM(j.s1), r = toM(j.e2), b = toM(j.s2); if (!(a < s && s < r && r < b)) gp('ba', lb, 'as 4 batidas estão fora de ordem (entrada, saída almoço, retorno, saída).'); }
      if (est){ if (w > 360) gp('ba', lb, fH(w) + ' de estágio. O máximo é 6h por dia (Lei 11.788, art. 10).'); }
      else if (w > 600) gp('ba', lb, fH(w) + ' de trabalho. O máximo é 10h por dia, já com hora extra (CLT art. 59).');
      else if (w > (L === 42 ? 504 : 480) && !(f.dados && f.dados.acordo_comp)) gp('wa', lb, fH(w) + ' passa de ' + (L === 42 ? '8h24' : '8h') + ': só vale com acordo de compensação de horas por escrito.');
      if (!est){
        if (w > 360){ if (al < 60) gp('ba', lb, (al ? 'almoço de ' + al + ' min' : 'sem almoço') + '. Acima de 6h o mínimo é 1h (CLT art. 71).'); else if (al > 120) gp('wa', lb, 'almoço acima de 2h só com acordo escrito (CLT art. 71).'); }
        else if (w > 240 && al < 15) gp('ba', lb, 'de 4h a 6h de trabalho precisa de 15 min de intervalo (CLT art. 71, §1º).');
      }
      var e = toM(j.e1), sa = e + span(j); if (e < 300 || sa > 1320) noite = true;
    });
    Object.keys(G).forEach(function(k){ var p = k.split('|'); R.push([p[0], G[k].join(', ') + ': ' + p[1]]); });
    if (!est && J.some(dia)){
      if (dias !== 5) bad(dias + (dias === 1 ? ' dia fixo' : ' dias fixos') + ' de trabalho. Na 5x2 são 5 dias de trabalho e 2 folgas remuneradas.');
      if (sabRodizio(c) && dias >= 5) warn('Trabalha em sábados alternados: na semana em que trabalhar no sábado, dê folga em outro dia, senão vira 6 dias (fora da 5x2).');
      J.forEach(function(j, i){ j = dia(j); if (!j) return; var nx = dia(J[(i+1)%7]); if (!nx) return; var fim = toM(j.e1) + span(j), rr = 1440 + toM(nx.e1) - fim; if (rr < 660) bad('De ' + DOW[i] + ' para ' + DOW[(i+1)%7] + ': só ' + fH(rr) + ' de descanso. O mínimo entre jornadas é 11h (CLT art. 66).'); });
    }
    var limS = est ? 30 : L;
    if (total > limS*60) bad('Semana de ' + fH(total) + '. O limite ' + (est ? 'do estágio é 30h' : 'hoje é ' + L + 'h') + ' por semana.');
    else if (!est && total > 40*60) warn('Semana de ' + fH(total) + '. Em ' + fdl(pd(LEI.i40)) + ' o limite cai para 40h.');
    if (dia(J[6])) warn('Trabalha no domingo. Uma das folgas deve ser de preferência no domingo (pelo menos 1 a cada 3 semanas).');
    if (noite) warn('Trabalha entre 22h e 5h: paga adicional noturno de 20% e a hora noturna conta 52min30s (CLT art. 73).');
    if (!est){
      var prop = PISO * Math.min(1, total / (L*60));
      if (!f.salario) warn('Salário não informado: a ' + OFFICE.curto + ' precisa dele para a folha.');
      else if (total && n(f.salario) < prop - 0.5) bad('Salário de ' + brl(f.salario) + ' abaixo do mínimo para ' + fH(total) + ' semanais (' + brl(prop) + ').');
    } else {
      if (!f.salario) warn('Valor da bolsa não informado.');
      if (!(f.dados && f.dados.estagio_docs)) warn('Estágio: confirme o termo de compromisso com a escola, o seguro contra acidentes e o recesso de 30 dias por ano (Lei 11.788). Marque no cadastro quando estiver em dia.');
    }
    if (!f.cpf) warn('CPF não informado: a ' + OFFICE.curto + ' precisa dele para o eSocial.');
    if (!c.contrato_assinado && !est) warn('Contrato de trabalho não marcado como assinado (aba Equipe).');
    if (c.aso_valido_ate && c.aso_valido_ate < hojeISO()) bad('Exame periódico (ASO) vencido em ' + fdl(pd(c.aso_valido_ate)) + '.');
    return R.filter(function(r){ return r[0] === 'ba'; }).concat(R.filter(function(r){ return r[0] !== 'ba'; }));
  }
  function nivel(R){ return R.some(function(r){ return r[0] === 'ba'; }) ? 'ba' : R.length ? 'wa' : 'ok'; }

  /* ---------------- espelho de ponto ---------------- */
  function espelho(c, ym){
    var y = +ym.slice(0,4), m = +ym.slice(5,7)-1, N = new Date(y,m+1,0).getDate(), J = jornada(c), rows = [], dd0 = (S.fun[c.id] || {}).dados || {}, jAnt = (dd0.jornada_desde && Array.isArray(dd0.jornada_ant)) ? dd0.jornada_ant : null;
    var t = { prev:0, trab:0, extra:0, atraso:0, faltas:0, atest:0, fer:0, ferTrab:0, dias:0 }, sem = {};
    var adm = c.admissao ? pd(c.admissao) : null, dem = c.demissao ? pd(c.demissao) : null;
    for (var d0 = 1; d0 <= N; d0++){
      var d = new Date(y,m,d0), k = dk(d), i = wd(d), j = dia((jAnt && k < dd0.jornada_desde ? jAnt : J)[i]), hol = holiday(d), fm = feriadoMes(k);
      var os = S.oc.filter(function(o){ return o.colaborador_id === c.id && o.data === k; });
      var r = { d:d, k:k, j:null, prev:0, trab:0, lab:'', off:false, os:os };
      if ((adm && d < adm) || (dem && d > dem)){ r.lab = adm && d < adm ? 'Antes da admissão' : 'Desligado'; r.off = true; rows.push(r); continue; }
      if (i === 5 && sabRodizio(c)) j = sabadoEscalado(c, k) ? j : null;
      if (hol && fm && fm.fechado){ r.lab = 'Feriado · academia fechada'; r.off = true; t.fer++; j = null; }
      else if (hol && !feriadoTrabalha(c, k)){ if (j){ r.lab = 'Feriado · ' + hol; r.off = true; t.fer++; } j = null; }
      else if (hol && feriadoTrabalha(c, k)){ r.lab = 'Trabalha no feriado (' + hol + ')'; t.ferTrab++; if (!j){ var hor = String(fm.horario||'').match(/(\d{1,2}):(\d{2}).*?(\d{1,2}):(\d{2})/); j = hor ? { e1:p2(hor[1])+':'+hor[2], s2:p2(hor[3])+':'+hor[4] } : null; } }
      if (!j && !r.lab){ r.lab = 'Folga'; r.off = true; }
      if (j){ r.j = j; r.prev = r.trab = work(j); }
      var ex = os.filter(function(o){ return o.tipo === 'falta' || o.tipo === 'atestado' || o.tipo === 'folga'; })[0];
      if (ex && r.prev){ r.lab = OC[ex.tipo] + (ex.obs ? ' · ' + ex.obs : ''); r.trab = 0; r.j = null; r.off = true; if (ex.tipo === 'falta') t.faltas++; if (ex.tipo === 'atestado') t.atest++; }
      else os.forEach(function(o){ var mn = +o.minutos || 0;
        if ((o.tipo === 'atraso' || o.tipo === 'saida') && r.prev){ r.trab -= mn; t.atraso += mn; r.lab = (r.lab ? r.lab + ' · ' : '') + OC[o.tipo] + ' ' + fH(mn); }
        if (o.tipo === 'extra' || o.tipo === 'feriado'){ r.trab += mn; t.extra += mn; r.off = false; r.lab = (r.lab && r.lab !== 'Folga' ? r.lab + ' · ' : (r.prev ? '' : 'Trabalhou na folga · ')) + 'Extra ' + fH(mn); }
      });
      if (r.trab > 0){ var sk = dk(addD(d, -i)); sem[sk] = (sem[sk] || 0) + 1; }
      if (r.prev) t.dias++;
      t.prev += r.prev; t.trab += Math.max(0, r.trab); rows.push(r);
    }
    var seis = Object.keys(sem).filter(function(k){ return sem[k] > 5 && c.vinculo === 'clt'; });
    return { rows:rows, t:t, seis:seis };
  }

  /* ---------------- obrigações ---------------- */
  function agendaMes(ym){
    var y = +ym.slice(0,4), m = +ym.slice(5,7)-1, pm = MES[(m+11)%12], comp = ymOf(new Date(y,m-1,1)), L = [], rg = S.cfg.regime || 'simples';
    function add(k, d, t, sub){ L.push({ k:k, d:d, t:t, sub:sub }); }
    add('sal:'+ym, nthUtil(y,m,5), 'Pagar salários', 'Folha de ' + pm + '. Prazo: 5º dia útil (sábado conta)');
    add('esoc:'+comp, antecipa(new Date(y,m,15)), 'eSocial: fechar a folha', 'Competência ' + pm + '. A ' + OFFICE.curto + ' envia com o que você mandou');
    add('fgts:'+comp, antecipa(new Date(y,m,20)), 'Pagar o FGTS', 'Guia do FGTS Digital de ' + pm + ', enviada pela ' + OFFICE.curto);
    add('inss:'+comp, antecipa(new Date(y,m,20)), 'Pagar INSS e IRRF', 'DARF da DCTFWeb de ' + pm + ', enviado pela ' + OFFICE.curto);
    if (rg === 'mei') add('das:'+comp, antecipa(new Date(y,m,20)), 'Pagar o DAS-MEI', 'Valor fixo, competência ' + pm);
    else if (rg === 'presumido') add('das:'+comp, antecipa(new Date(y,m,25)), 'Impostos do Lucro Presumido', 'PIS e COFINS de ' + pm + '. Guias da ' + OFFICE.curto);
    else add('das:'+comp, antecipa(new Date(y,m,20)), 'DAS do Simples Nacional', 'Competência ' + pm + '. A ' + OFFICE.curto + ' calcula e envia a guia');
    if (m === 2 && rg === 'simples') add('defis:'+y, antecipa(new Date(y,2,31)), 'DEFIS: declaração anual do Simples', 'A ' + OFFICE.curto + ' entrega. Mande o que ela pedir');
    if (m === 10) add('13a:'+y, antecipa(new Date(y,10,30)), '13º salário: 1ª parcela', 'Metade do salário, sem descontos');
    if (m === 11) add('13b:'+y, antecipa(new Date(y,11,20)), '13º salário: 2ª parcela', 'Com desconto de INSS e IRRF. As guias do 13º vencem junto');
    if (m === 1) add('inf:'+y, antecipa(new Date(y,2,0)), 'Informe de rendimentos', 'Entregar a cada funcionário (ano anterior)');
    add('fech:'+ym, antecipa(new Date(y,m,Math.min(OFFICE.prazo, new Date(y,m+1,0).getDate()))), 'Enviar o fechamento à ' + OFFICE.curto, 'Ponto, folha, vendas, notas e despesas de ' + MES[m]);
    add('vt:'+ym, antecipa(new Date(y,m+1,0)), 'Entregar vale-transporte', 'VT de ' + MES[(m+1)%12] + ' para quem optou');
    [['i42','Começa a 5x2 com 42h','Limite semanal cai de 44h para 42h, com 2 folgas remuneradas'],['i40','Limite cai para 40h','Última etapa do fim da escala 6x1']].forEach(function(x){ var d = pd(LEI[x[0]]); if (ymOf(d) === ym) add('lei:'+x[0], d, x[1], x[2]); });
    equipe().forEach(function(c){
      var a = c.admissao ? pd(c.admissao) : null, f = S.fun[c.id] || {}, dd = f.dados || {}, nm = primeiro(c.nome);
      if (a && c.vinculo === 'clt'){
        [[44,'45','renove até 90 dias ou encerre'],[89,'90','efetive ou encerre']].forEach(function(x){ var d = addD(a, x[0]); if (ymOf(d) === ym) add('exp'+x[1]+':'+c.id, d, 'Experiência: fim dos ' + x[1] + ' dias', c.nome + ': ' + x[2] + '. Avise a ' + OFFICE.curto); });
        var base = dd.ferias_ate ? pd(dd.ferias_ate) : a, lim = addD(addM(base,24),-1), marcar = addD(lim,-60);
        if (addM(base,12) <= addD(T0(),120)){
          if (ymOf(marcar) === ym || (marcar < pd(ym+'-01') && lim >= pd(ym+'-01'))) add('ferm:'+c.id+':'+dk(lim), marcar < pd(ym+'-01') ? pd(ym+'-01') : marcar, 'Marcar as férias', nm + ': prazo vence em ' + fdl(lim) + '. Avise com 30 dias de antecedência');
          if (ymOf(lim) === ym) add('ferl:'+c.id+':'+dk(lim), lim, 'Prazo final das férias', nm + ': depois desta data, paga em dobro (CLT art. 137)');
        }
      }
      if (c.aso_valido_ate){ var v = pd(c.aso_valido_ate); if (ymOf(v) === ym || (v < pd(ym+'-01') && ym === hojeISO().slice(0,7))) add('aso:'+c.id+':'+c.aso_valido_ate, v, 'Exame periódico (ASO)', c.nome + ': ' + (v < T0() ? 'vencido' : 'vence') + ' em ' + fdl(v) + '. Confira o PCMSO');
      }
    });
    return L.sort(function(a,b){ return a.d - b.d || a.t.localeCompare(b.t); });
  }
  /* Obrigação dada como cumprida pela despesa lançada (não precisa marcar à mão):
     FGTS, INSS e DAS pelo pagamento no mês do vencimento; salários quando cada pessoa da folha
     tem um pagamento em "Folha de pessoal" entre o dia 15 do mês trabalhado e o dia 10 seguinte. */
  var AUTO_RE = { fgts:/\bfgts\b/, inss:/\binss\b|\birrf\b|dctf/, das:/\bdas\b|simples nacional/ };
  function despesaQuita(k){
    var p = String(k).split(':'), tipo = p[0], D = ((window.LANCAMENTOS||{}).despesas||[]);
    if (AUTO_RE[tipo] && p[1]){
      var ymPag = ymOf(addM(pd(p[1] + '-01'), 1));
      return D.some(function(e){ return String(e.data).slice(0,7) === ymPag && AUTO_RE[tipo].test(norm(e.descricao)); });
    }
    if (tipo === 'sal' && p[1]){
      var ini = dk(new Date(+p[1].slice(0,4), +p[1].slice(5,7)-2, 15)), fim = p[1] + '-10';
      var folha = S.col.filter(function(c){ return c.ativo !== false && (c.vinculo === 'clt' || c.vinculo === 'estagio'); });
      if (!folha.length) return false;
      var pagos = D.filter(function(e){ var d = String(e.data).slice(0,10); return e.categoria === 'Folha de pessoal' && d >= ini && d <= fim; }).map(colabDaDespesa);
      return folha.every(function(c){ return pagos.some(function(x){ return x && x.id === c.id; }); });
    }
    return false;
  }
  function feito(k){ return !!S.obr[k] || despesaQuita(k); }

  /* ---------------- vendas x notas ---------------- */
  function vendas(ym){
    var LA = window.LANCAMENTOS || {}, P = (LA.planos||[]).filter(function(x){ return String(x.data).slice(0,7) === ym; }), U = (LA.suplementos||[]).filter(function(x){ return String(x.data).slice(0,7) === ym; });
    var sum = function(L, f){ return L.reduce(function(a,x){ return a + n(f(x)); }, 0); };
    var g = S.ger || {};
    var nexfit = g.nf_nexfitpay != null ? n(g.nf_nexfitpay) : sum(P, function(x){ return x.entradaNextfitPay; });
    var r = {
      planos: sum(P, function(x){ return n(x.dinheiro)+n(x.credito)+n(x.debito)+n(x.pixC6)-n(x.estornos); }) + nexfit,
      plataformas: sum(P, function(x){ return x.entradaTotalPass; }),
      sup: sum(U, function(x){ return n(x.dinheiro)+n(x.pix)+n(x.cartao)+n(x.crediario); }),
      cartao: sum(P, function(x){ return n(x.credito)+n(x.debito); }) + sum(U, function(x){ return x.cartao; }) + nexfit,
      dinheiro: sum(P, function(x){ return x.dinheiro; }) + sum(U, function(x){ return x.dinheiro; }),
      transf: sum(P, function(x){ return x.pixC6; }) + sum(U, function(x){ return x.pix; }),
      crediario: sum(U, function(x){ return x.crediario; }),
      estornos: sum(P, function(x){ return x.estornos; }),
      notasPlanos: n(g.nf_notas_planos), notasSup: n(g.nf_notas_suplementos), temNotas: g.nf_notas_planos != null || g.nf_notas_suplementos != null,
      lancs: P.length + U.length
    };
    r.vendido = r.planos + r.plataformas + r.sup;
    r.recebido = r.cartao + r.dinheiro + r.transf + r.crediario + r.plataformas - r.estornos;
    r.notas = r.notasPlanos + r.notasSup;
    r.falta = (r.cartao) - r.notas;
    var A = [];
    if (!r.lancs) A.push(['wa','Nenhuma venda lançada em ' + MES[+ym.slice(5,7)-1], 'Lance o caixa em Caixa → Lançar']);
    else {
      if (!r.notas) A.push(['ba','Nenhuma nota fiscal registrada no mês', 'Informe as notas emitidas de Planos e Suplementos na aba Gerencial']);
      else if (r.falta > 1) A.push(['ba','Faltam ' + brl(r.falta) + ' em notas', 'Cartão (Infinity + NexfitPay) soma ' + brl(r.cartao) + ' e as notas somam ' + brl(r.notas) + '. O Fisco cruza as maquininhas com as notas']);
      if (r.notas && r.transf + r.cartao > r.notas * 1.5 && r.falta <= 1) A.push(['wa','Pix e cartão bem acima das notas', 'Recebimentos eletrônicos: ' + brl(r.transf + r.cartao) + '. Bancos também informam o Pix à Receita (e-Financeira)']);
      if (r.crediario > 0) A.push(['wa','Crediário de ' + brl(r.crediario) + ' no mês', 'Venda no crediário também precisa de nota no momento da venda']);
    }
    r.alertas = A; r.lv = A.some(function(a){ return a[0] === 'ba'; }) ? 'ba' : A.length ? 'wa' : 'ok';
    r.aliq = n(S.cfg.aliquota); r.imposto = r.aliq ? r.notas * r.aliq / 100 : null;
    return r;
  }
  function despesasMes(ym){
    var D = ((window.LANCAMENTOS||{}).despesas||[]).filter(function(x){ return String(x.data).slice(0,7) === ym; }), cat = {};
    D.forEach(function(x){ cat[x.categoria || 'Outros'] = (cat[x.categoria || 'Outros'] || 0) + n(x.valor); });
    return { total: D.reduce(function(a,x){ return a + n(x.valor); }, 0), qtd: D.length, cat: cat };
  }

  /* ---------------- termômetro e pendências ---------------- */
  function enviosMes(ym){ return (S.cfg.envios || []).filter(function(e){ return e.mes === ym; }); }
  function passos(ym){
    var eq = equipe(), V = vendas(ym), D = despesasMes(ym), A = agendaMes(ym), hoje = T0();
    return [
      { k:'jornada', t:'Jornadas conferidas', ok: eq.length > 0 && eq.every(function(c){ return jornada(c).some(dia) && nivel(regras(c)) !== 'ba'; }), aba:'equipe' },
      { k:'ponto', t:'Ponto do mês revisado', ok: feito('ponto:'+ym), aba:'ponto' },
      { k:'notas', t:'Notas batem com as vendas', ok: V.lancs > 0 && V.lv !== 'ba', aba:'vendas' },
      { k:'despesas', t:'Despesas do mês lançadas', ok: D.qtd > 0, aba:'fechamento' },
      { k:'docs', t:'Recibos e espelhos de ponto gerados', ok: feito('docs:'+ym), aba:'fechamento' },
      { k:'obrig', t:'Obrigações em dia', ok: !A.some(function(x){ return !feito(x.k) && x.d < hoje && x.k.indexOf('fech:') !== 0; }), aba:'obrigacoes' }
    ];
  }
  function termometro(){
    var ym = hojeISO().slice(0,7), eq = equipe(), A = agendaMes(ym), hoje = T0();
    var late = A.filter(function(x){ return !feito(x.k) && x.d < hoje; });
    var esc_ = eq.length ? eq.reduce(function(a,c){ return a + ({ok:1,wa:.6,ba:0})[nivel(regras(c))]; }, 0) / eq.length : 1;
    var obr = 1 - Math.min(1, late.length/3);
    var prev = ymOf(addM(pd(ym+'-01'),-1)), envPrev = enviosMes(prev).length ? 1 : (pd(ym+'-01') > hoje ? 1 : .4);
    var V = vendas(ym), fat = !V.lancs ? .6 : ({ok:1,wa:.6,ba:.15})[V.lv];
    var sc = Math.round(100*(.35*esc_ + .3*obr + .15*envPrev + .2*fat));
    return { sc:sc, lv: sc >= 85 ? 'ok' : sc >= 60 ? 'wa' : 'ba', late:late, V:V };
  }
  function pendencias(){
    var L = [], ym = hojeISO().slice(0,7), th = termometro();
    equipe().forEach(function(c){ var R = regras(c), lv = nivel(R); if (lv !== 'ok') L.push([lv, (lv === 'ba' ? 'Corrigir a jornada de ' : 'Conferir a jornada de ') + primeiro(c.nome), R[0][1], 'equipe', c.id]); });
    th.late.forEach(function(x){ L.push(['ba','Atrasado: ' + x.t, x.sub, 'obrigacoes']); });
    th.V.alertas.forEach(function(a){ L.push([a[0], a[1], a[2], 'vendas']); });
    agendaMes(ym).filter(function(x){ var dd = Math.round((x.d - T0())/864e5); return !feito(x.k) && dd >= 0 && dd <= 5; }).forEach(function(x){ L.push(['wa', x.t + (x.d - T0() < 864e5 ? ' hoje' : ' até ' + fd(x.d)), x.sub, 'obrigacoes']); });
    var prev = ymOf(addM(pd(ym+'-01'),-1));
    if (!enviosMes(prev).length && pd(ym+'-01') <= T0() && S.cfg.pontual_codigo) L.push(['wa','Fechamento de ' + MES[+prev.slice(5,7)-1] + ' não enviado à ' + OFFICE.curto, 'Abra Contábil → Fechamento', 'fechamento']);
    if (!S.cfg.pontual_codigo) L.push(['wa','Conecte o painel da ' + OFFICE.curto, 'Digite o código de acesso em Contábil → Fechamento', 'fechamento']);
    return L.sort(function(a,b){ return (a[0] === 'ba' ? 0 : 1) - (b[0] === 'ba' ? 0 : 1); });
  }
  function publicarAvisos(){
    try {
      var th_ = termometro(); window._contabilTermo = { sc: th_.sc, lv: th_.lv };
      window._contabilAvisos = pendencias().slice(0,4).map(function(p){ return { txt:'Contábil: ' + p[1], pri: p[0] === 'ba' ? 2 : 4 }; });
      if (window.repaintInicio) window.repaintInicio();
    } catch(e){}
  }

  /* ---------------- painel da Pontual ---------------- */
  async function rpc(fn, args){
    var r = await fetch(PAINEL.url + '/rest/v1/rpc/' + fn, { method:'POST', headers:{ apikey:PAINEL.key, Authorization:'Bearer ' + PAINEL.key, 'Content-Type':'application/json' }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error('rpc ' + r.status); return r.json();
  }
  function resumoPainel(){
    var ym = hojeISO().slice(0,7), th = termometro(), eq = equipe(), D = despesasMes(ym), st = passos(ym), y = +ym.slice(0,4), m = +ym.slice(5,7)-1;
    var last = (S.cfg.envios || []).slice().sort(function(a,b){ return String(b.em).localeCompare(String(a.em)); })[0];
    return { em: new Date().toISOString(), fonte:'gestao-house', emps:[{
      id:'house-fit', nome:EMPRESA, cnpj:S.cfg.cnpj || '', regime:S.cfg.regime || 'simples', sc:th.sc, lv:th.lv, func:eq.length,
      folha: Math.round(eq.reduce(function(a,c){ return a + n((S.fun[c.id]||{}).salario); }, 0)), vendas: th.V.lancs ? Math.round(th.V.vendido) : null, desp: Math.round(D.total),
      fech:{ k:ym, ok: enviosMes(ym).length > 0, prazo: dk(antecipa(new Date(y,m,Math.min(OFFICE.prazo, new Date(y,m+1,0).getDate())))), passos: st.filter(function(x){ return x.ok; }).length },
      last: last ? { id:last.id, titulo:last.titulo, em:last.em, conf: (S.conf||{})[last.id] || null } : null,
      pend: pendencias().length, alertas: pendencias().slice(0,8).map(function(p){ return [p[0], p[1], p[2]]; })
    }]};
  }
  var tPush = null;
  function agendarPainel(){ if (!S.cfg.pontual_codigo) return; clearTimeout(tPush); tPush = setTimeout(function(){ enviarPainel(false); }, 2500); }
  async function enviarPainel(avisar){
    var cod = S.cfg.pontual_codigo; if (!cod) return false;
    try {
      var r = await rpc('escala_entrar', { p_codigo: cod });
      if (!r){ if (avisar) msg('Código da ' + OFFICE.curto + ' não aceito. Peça um novo.'); return false; }
      S.conf = r.confirmacoes || {}; S.painelNome = r.nome || '';
      var s = await rpc('escala_salvar', { p_codigo: cod, p_doc: { fonte:'gestao-house', emp:[] }, p_resumo: resumoPainel(), p_versao: r.versao });
      if (s && s.conflito) s = await rpc('escala_salvar', { p_codigo: cod, p_doc: { fonte:'gestao-house', emp:[] }, p_resumo: resumoPainel(), p_versao: s.versao });
      return !!(s && s.ok);
    } catch(e){ if (avisar) msg('Sem conexão com o painel da ' + OFFICE.curto + '.'); return false; }
  }

  /* ---------------- carga ---------------- */
  async function carregar(){
    var ym = S.ym, ini = ym + '-01', fim = dk(new Date(+ym.slice(0,4), +ym.slice(5,7), 0));
    var rs = await Promise.all([
      sb.from('colaboradores').select('*').order('nome'),
      sb.from('contabil_func').select('*'),
      sb.from('contabil_ocorrencias').select('*').gte('data', ini).lte('data', fim),
      sb.from('contabil_obrigacoes').select('chave,feito_em'),
      sb.from('contabil_config').select('*').eq('id',1).maybeSingle(),
      sb.from('gerencial_mensal').select('*').eq('mes', ym).maybeSingle(),
      sb.from('escala_mensal').select('*').eq('mes', ym).maybeSingle()
    ]);
    if (rs[1].error){ box.innerHTML = '<div class="card"><h3>Contábil</h3><div class="mod-vazio">Não consegui abrir as tabelas da parte contábil (' + esc(rs[1].error.message) + ').</div></div>'; return false; }
    S.col = rs[0].data || [];
    S.fun = {}; (rs[1].data || []).forEach(function(f){ S.fun[f.colaborador_id] = f; });
    S.oc = rs[2].data || [];
    S.obr = {}; (rs[3].data || []).forEach(function(o){ S.obr[o.chave] = o.feito_em; });
    S.cfg = rs[4].data || { id:1, envios:[] }; if (!Array.isArray(S.cfg.envios)) S.cfg.envios = [];
    S.ger = rs[5].data || null; S.escM = rs[6].data || null;
    return true;
  }
  async function salvarCfg(patch){ Object.keys(patch).forEach(function(k){ S.cfg[k] = patch[k]; }); var r = await sb.from('contabil_config').upsert(Object.assign({ id:1, atualizado_em: new Date().toISOString() }, patch)); return !r.error; }
  function msg(t){ var e = document.getElementById('ct-msg'); if (e){ e.textContent = t; clearTimeout(e._t); e._t = setTimeout(function(){ e.textContent = ''; }, 5000); } }

  /* ---------------- telas ---------------- */
  var CSS = '<style id="ct-css">'
    + '#mod-contabil .ct-th{display:flex;align-items:center;gap:14px;cursor:pointer}#mod-contabil .ct-bar{flex:1;height:10px;border-radius:99px;background:var(--grid);overflow:hidden}#mod-contabil .ct-bar i{display:block;height:100%;border-radius:99px}'
    + '#mod-contabil .ct-sc{font-size:28px;font-weight:700;font-variant-numeric:tabular-nums}#mod-contabil .ct-lv{font-size:13px;font-weight:700}'
    + '#mod-contabil .ct-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:12px 0}#mod-contabil .ct-card{cursor:pointer}#mod-contabil .ct-card .v{font-size:22px;font-weight:700;margin:4px 0 2px;font-variant-numeric:tabular-nums}#mod-contabil .ct-card .s{font-size:12px;color:var(--muted)}'
    + '#mod-contabil .ct-rl{display:flex;gap:8px;font-size:13px;padding:5px 0;line-height:1.4}#mod-contabil .ct-rl:before{content:"";flex:none;width:8px;height:8px;border-radius:50%;margin-top:5px;background:var(--warning)}#mod-contabil .ct-rl.ba:before{background:var(--critical)}#mod-contabil .ct-rl.ok:before{background:var(--good)}'
    + '#mod-contabil .ct-jg{display:grid;grid-template-columns:44px repeat(4,minmax(0,1fr)) 92px;gap:6px;align-items:center;font-size:13px}#mod-contabil .ct-jg input{padding:7px 4px;font-size:14px;text-align:center}#mod-contabil .ct-jg .h{font-size:11px;color:var(--muted);text-align:center}#mod-contabil .ct-jg .w{font-size:11.5px;color:var(--muted);line-height:1.25}'
    + '#mod-contabil .ct-conf{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:stretch}#mod-contabil .ct-conf .eq{align-self:center;font-size:22px;font-weight:700;text-align:center}#mod-contabil .ct-conf .mod-item{font-size:13.5px}'
    + '#mod-contabil .ct-esp{width:100%;border-collapse:collapse;font-size:12.5px}#mod-contabil .ct-esp td,#mod-contabil .ct-esp th{padding:5px 6px;border-top:1px solid var(--line);text-align:left;font-variant-numeric:tabular-nums}#mod-contabil .ct-esp tr.off td{color:var(--muted)}#mod-contabil .ct-esp th{font-size:11px;color:var(--muted);font-weight:600}'
    + '#mod-contabil .ct-doc-linha{display:flex;align-items:center;gap:10px}#mod-contabil .ct-doc-linha .txt{flex:1;min-width:0}#mod-contabil .ct-doc-btns{display:flex;gap:6px;flex-shrink:0}#mod-contabil .ct-doc-btns button{border:1px solid var(--line,#e5e7eb);border-radius:8px;padding:6px 12px;background:#fff;font-weight:600;cursor:pointer}#mod-contabil .ct-doc-btns button:hover{border-color:var(--accent,#16a34a)}'
    + '#mod-contabil .ct-step{display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--line);font-size:14px;cursor:pointer}#mod-contabil .ct-step:first-child{border-top:0}#mod-contabil .ct-step b.ck{width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:12px;flex:none;background:var(--grid);color:var(--muted)}#mod-contabil .ct-step.ok b.ck{background:var(--good);color:#fff}'
    + '#mod-contabil .ct-jg input::-webkit-calendar-picker-indicator{display:none}'
    + '#mod-contabil .ct-com-l{display:grid;grid-template-columns:minmax(120px,1.3fr) 1fr 1.2fr 1fr 1fr auto;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}#mod-contabil .ct-com-n b{display:block}#mod-contabil .ct-com-n small,#mod-contabil .ct-com-c small{display:block;font-size:11.5px;color:var(--muted)}#mod-contabil .ct-com-c span{font-weight:600;font-variant-numeric:tabular-nums}#mod-contabil .ct-com-c.tot span{color:#E85F00;font-weight:800}#mod-contabil .ct-com-in{width:100%;max-width:130px;padding:7px 8px}#mod-contabil .ct-com-av{grid-column:1/-1;font-size:12px;color:var(--warn,#b45309)}#mod-contabil .ct-com-t{padding-top:10px;border-top:1px solid var(--line);font-size:13.5px;text-align:right}'
    + '#mod-contabil .ct-desc{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:-2px}#mod-contabil .ct-desc-chip{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;background:#FDECEC;color:#8a1c12;border-radius:99px;padding:3px 4px 3px 10px}#mod-contabil .ct-desc-chip button{border:0;background:transparent;color:#8a1c12;font-size:15px;cursor:pointer;padding:0 4px}#mod-contabil .ct-desc-add{border:1px dashed var(--line,#ccc);background:transparent;border-radius:99px;font-size:12.5px;padding:4px 10px;cursor:pointer;color:var(--muted)}#mod-contabil .ct-desc-f{display:flex;flex-wrap:wrap;gap:6px;align-items:center;width:100%}#mod-contabil .ct-desc-f .mod-campo{width:auto;max-width:170px;padding:7px 8px}#mod-contabil #ct-dd{max-width:70px}#mod-contabil .ct-desc-dica{width:100%;font-size:12px;color:var(--muted)}'
    + '@media(max-width:640px){#mod-contabil .ct-com-l{grid-template-columns:1fr 1fr}#mod-contabil .ct-com-n{grid-column:1/-1}#mod-contabil .ct-com-b{grid-column:1/-1}}'
    + '@media(max-width:640px){#mod-contabil .ct-jg input{font-size:13px;padding:7px 2px}#mod-contabil .ct-conf{grid-template-columns:1fr}#mod-contabil .ct-conf .eq{transform:rotate(90deg)}#mod-contabil .ct-jg{grid-template-columns:34px repeat(4,minmax(0,1fr));}#mod-contabil .ct-jg .w{grid-column:2/-1;margin:-2px 0 6px}#mod-contabil .ct-jg .hw{display:none}}'
    + '</style>';
  var ABAS = [['resumo','Visão geral'],['equipe','Equipe e jornada'],['ponto','Ponto'],['obrigacoes','Obrigações'],['vendas','Vendas x notas'],['fechamento','Fechamento']];
  function cab(){
    var meses = []; for (var i = -1; i < 12; i++){ var d = addM(pd(hojeISO().slice(0,7)+'-01'), -i); meses.push(ymOf(d)); }
    var h = CSS + '<div class="mod-bar"><select class="mod-campo" id="ct-mes" style="max-width:210px;min-width:190px">' + meses.map(function(k){ return '<option value="' + k + '"' + (k === S.ym ? ' selected' : '') + '>' + MES[+k.slice(5,7)-1] + ' de ' + k.slice(0,4) + '</option>'; }).join('') + '</select><span class="mod-msg" id="ct-msg"></span></div>';
    h += '<div class="mod-nomes">' + ABAS.map(function(a){ return '<button class="mod-nome' + (S.aba === a[0] ? ' sel' : '') + '" data-ct-aba="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div>';
    return h;
  }
  function rl(R){ return R.length ? R.map(function(r){ return '<div class="ct-rl ' + r[0] + '">' + esc(r[1]) + '</div>'; }).join('') : '<div class="ct-rl ok">Tudo certo com a lei.</div>'; }
  var LVT = { ok:['Em dia','var(--good)'], wa:['Atenção','var(--warning)'], ba:['Crítico','var(--critical)'] };

  function telaResumo(){
    var th = termometro(), eq = equipe(), ym = hojeISO().slice(0,7), D = despesasMes(ym), V = th.V, A = agendaMes(ym).filter(function(x){ return !feito(x.k); }), P = pendencias(), L = limitOn(T0());
    var prox = A.filter(function(x){ return x.d >= T0(); })[0];
    var h = '<div class="card"><div class="ct-th" data-ct-aba="fechamento"><div><div class="ct-lv" style="color:' + LVT[th.lv][1] + '">' + LVT[th.lv][0] + '</div><div class="cardsub" style="margin:0">Situação contábil da ' + EMPRESA + '</div></div><div class="ct-bar"><i style="width:' + th.sc + '%;background:' + LVT[th.lv][1] + '"></i></div><div class="ct-sc">' + th.sc + '</div></div>';
    h += '<div class="mod-aviso">Vigente: 5x2 com até ' + L + 'h por semana, 2 folgas remuneradas e sem redução de salário. ' + (L === 42 ? 'Em ' + fdl(pd(LEI.i40)) + ' o limite cai para 40h.' : '') + '</div></div>';
    h += '<div class="ct-cards">';
    var ruins = eq.filter(function(c){ return nivel(regras(c)) !== 'ok'; }).length;
    h += '<div class="card ct-card" data-ct-aba="equipe"><div class="s">Equipe na folha</div><div class="v">' + eq.length + '</div><div class="s">' + (ruins ? ruins + ' com jornada a conferir' : 'jornadas dentro da lei') + '</div></div>';
    h += '<div class="card ct-card" data-ct-aba="obrigacoes"><div class="s">Próximo prazo</div><div class="v">' + (prox ? fd(prox.d) : '—') + '</div><div class="s">' + (prox ? esc(prox.t) : 'nada pendente') + (th.late.length ? ' · ' + th.late.length + ' atrasada' + (th.late.length > 1 ? 's' : '') : '') + '</div></div>';
    h += '<div class="card ct-card" data-ct-aba="vendas"><div class="s">Vendas x notas</div><div class="v" style="color:' + LVT[V.lv][1] + '">' + (!V.lancs ? '—' : V.lv === 'ok' ? 'Batendo' : 'Conferir') + '</div><div class="s">' + (V.lancs ? 'Vendido ' + brl0(V.vendido) + ' · notas ' + brl0(V.notas) : 'sem lançamentos') + '</div></div>';
    h += '<div class="card ct-card" data-ct-aba="fechamento"><div class="s">Fechamento de ' + MES[+ym.slice(5,7)-1] + '</div><div class="v">' + passos(ym).filter(function(x){ return x.ok; }).length + '/5</div><div class="s">' + (enviosMes(ym).length ? 'enviado à ' + OFFICE.curto : 'prazo da ' + OFFICE.curto + ': dia ' + OFFICE.prazo) + ' · despesas ' + brl0(D.total) + '</div></div>';
    h += '</div>';
    h += '<div class="card"><h3>O que fazer agora</h3>';
    if (!P.length) h += '<div class="mod-vazio">Tudo em dia.</div>';
    P.slice(0,10).forEach(function(p){ h += '<div class="mod-item"><span class="txt"><b>' + esc(p[1]) + '</b><br><span style="font-size:12.5px;color:var(--muted)">' + esc(p[2] || '') + '</span></span><span class="mod-tag ' + (p[0] === 'ba' ? 'grave' : 'alerta') + '">' + (p[0] === 'ba' ? 'resolver' : 'atenção') + '</span><button class="mod-mini" style="margin-left:6px" data-ct-aba="' + p[3] + '"' + (p[4] ? ' data-ct-sel="' + esc(p[4]) + '"' : '') + '>ver</button></div>'; });
    h += '</div>';
    return h;
  }

  function telaEquipe(){
    var eq = equipe(), fora = S.col.filter(function(c){ return c.ativo !== false && !emFolha(c); });
    var h = '<div class="mod-aviso" style="margin:0 0 10px">Aqui entram só CLT e estágio, que vão para a folha da ' + OFFICE.curto + '. Para cadastrar ou desligar alguém, use a aba Equipe.' + (fora.length ? ' Fora da folha: ' + fora.length + ' (PJ, autônomos e sócios).' : '') + '</div>';
    if (!eq.length) h += '<div class="card"><div class="mod-vazio">Nenhum colaborador CLT ou estagiário ativo na aba Equipe.</div></div>';
    eq.forEach(function(c){
      var R = regras(c), lv = nivel(R), f = S.fun[c.id] || {}, J = jornada(c), aberto = S.sel === c.id, dd = f.dados || {};
      h += '<div class="card" style="margin-bottom:12px"><div class="mod-item" style="border:0;padding:0;cursor:pointer" data-ct-toggle="' + esc(c.id) + '"><span class="txt"><b>' + esc(c.nome) + '</b><br><span style="font-size:12.5px;color:var(--muted)">' + esc(c.cargo || '') + ' · ' + (VINC[c.vinculo] || c.vinculo) + (c.admissao ? ' · desde ' + fdl(pd(c.admissao)) : '') + ' · ' + (J.some(dia) ? fH(semanaMin(c)) + ' por semana' + (sabRodizio(c) ? ' + sábados da escala' : '') : 'sem jornada') + (f.salario ? ' · ' + brl(n(f.salario)) : '') + '</span></span><span class="mod-tag ' + ({ok:'ok',wa:'alerta',ba:'grave'})[lv] + '">' + LVT[lv][0] + '</span></div>';
      if (!aberto){ h += '<div style="margin-top:8px">' + rl(R.slice(0,2)) + (R.length > 2 ? '<div class="mod-mini" data-ct-toggle="' + esc(c.id) + '">+ ' + (R.length - 2) + ' avisos · editar</div>' : '<div class="mod-mini" data-ct-toggle="' + esc(c.id) + '">editar jornada e salário</div>') + '</div></div>'; return; }
      h += '<div style="margin-top:12px">' + rl(R) + '</div>';
      h += '<div class="ger-grid2" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0">'
        + '<label style="font-size:12px;color:var(--muted)">' + (c.vinculo === 'estagio' ? 'Bolsa (R$)' : 'Salário (R$)') + '<input class="mod-campo" id="ct-sal" inputmode="decimal" value="' + esc(f.salario != null ? String(f.salario).replace('.',',') : '') + '"></label>'
        + '<label style="font-size:12px;color:var(--muted)">CPF<input class="mod-campo" id="ct-cpf" inputmode="numeric" value="' + esc(f.cpf || '') + '"></label>'
        + '<label style="font-size:12px;color:var(--muted)">PIS/NIS<input class="mod-campo" id="ct-pis" inputmode="numeric" value="' + esc(f.pis || '') + '"></label>'
        + '<label style="font-size:12px;color:var(--muted)">Últimas férias até<input class="mod-campo" type="date" id="ct-fer" value="' + esc(dd.ferias_ate || '') + '"></label></div>';
      if (dd.jornada_desde && Array.isArray(dd.jornada_ant)) h += '<div class="mod-aviso" style="margin:4px 0 8px">' + (dd.jornada_fonte ? 'Horários do ' + esc(dd.jornada_fonte) + (dd.acordo_comp ? ', com acordo de compensação (CLT art. 59, §6º)' : '') + '. ' : '') + 'Esta jornada vale desde ' + fd(pd(dd.jornada_desde)) + '. Antes disso o ponto usa a jornada antiga (' + fH(dd.jornada_ant.reduce(function(a,j){ return a + work(j); }, 0)) + ' por semana).</div>';
      h += '<div class="cardsub" style="margin:4px 0 8px">Jornada: as 4 batidas de cada dia (entrada, saída para o almoço, volta do almoço, saída). Deixe o dia vazio na folga.</div>';
      h += '<div class="ct-jg"><span></span><span class="h">Entrada</span><span class="h">Saída almoço</span><span class="h">Volta almoço</span><span class="h">Saída</span><span class="h hw"></span>';
      for (var i = 0; i < 7; i++){
        var j = J[i] || {}, w = work(j), al = almoco(j);
        h += '<b>' + DOW[i] + '</b>';
        ['e1','s1','e2','s2'].forEach(function(q){ h += '<input class="mod-campo" type="time" data-ct-j="' + i + ':' + q + '" value="' + esc(j[q] || '') + '">'; });
        h += '<span class="w" id="ct-w' + i + '">' + (dia(j) ? fH(w) + ' de trabalho' + (al ? ' · ' + fH(al) + ' de almoço' : '') : (i === 5 && sabRodizio(c) ? 'só nos sábados da escala' : 'folga')) + '</span>';
      }
      h += '</div>';
      h += '<div class="mod-linha"><button class="mod-mini" data-ct-rep="1" style="font-weight:600;color:var(--series-1)">Repetir o horário de segunda de terça a sexta</button></div>';
      if (c.vinculo === 'estagio') h += '<label class="colab-chk" style="display:block;margin-top:8px;font-size:13.5px"><input type="checkbox" id="ct-estdocs"' + (dd.estagio_docs ? ' checked' : '') + '> Termo de compromisso, seguro contra acidentes e recesso em dia</label>';
      h += '<label class="colab-chk" style="display:block;margin-top:8px;font-size:13.5px"><input type="checkbox" id="ct-sabrod"' + (dd.sab_rodizio ? ' checked' : '') + '> Sábado em rodízio: trabalha só nos sábados em que está na Escala do mês (aba Escala)</label>';
      if (c.vinculo === 'clt') h += '<div class="mod-linha" style="margin-bottom:6px"><span class="cardsub" style="margin:0">Documentos com estes horários, salário e função:</span><button class="mod-mini" data-ct-contr="contrato" data-id="' + esc(c.id) + '">contrato de experiência (PDF)</button><button class="mod-mini" data-ct-contr="aditivo" data-id="' + esc(c.id) + '">aditivo de jornada (PDF)</button></div>';
      h += '<div class="mod-linha"><button class="btn-dash" data-ct-salvar="' + esc(c.id) + '">Salvar</button><button class="mod-mini" data-ct-toggle="' + esc(c.id) + '">fechar</button></div></div>';
    });
    return h;
  }

  function telaPonto(){
    var eq = equipe(), ym = S.ym; if (!S.sel || !eq.some(function(c){ return c.id === S.sel; })) S.sel = eq[0] ? eq[0].id : null;
    var h = '<div class="mod-nomes">' + eq.map(function(c){ var E = espelho(c, ym); var q = E.t.faltas + E.t.atest + (E.t.extra ? 1 : 0); return '<button class="mod-nome' + (S.sel === c.id ? ' sel' : '') + '" data-ct-sel="' + esc(c.id) + '">' + esc(primeiro(c.nome)) + (q ? '<span class="qt">' + q + '</span>' : '') + '</button>'; }).join('') + '</div>';
    var c = eq.filter(function(x){ return x.id === S.sel; })[0];
    if (!c) return h + '<div class="card"><div class="mod-vazio">Nenhum colaborador na folha.</div></div>';
    var E = espelho(c, ym), t = E.t;
    h += '<div class="kpis"><div class="kpi"><div class="label">Horas previstas</div><div class="value">' + fH(t.prev) + '</div><div class="foot">' + t.dias + ' dias de trabalho</div></div><div class="kpi"><div class="label">Horas extras</div><div class="value">' + fH(t.extra) + '</div><div class="foot">50% a mais (100% em feriado ou domingo de folga)</div></div><div class="kpi"><div class="label">Faltas e atestados</div><div class="value">' + t.faltas + ' · ' + t.atest + '</div><div class="foot">atrasos: ' + fH(t.atraso) + '</div></div><div class="kpi"><div class="label">Feriados</div><div class="value">' + t.fer + '</div><div class="foot">' + (t.ferTrab ? t.ferTrab + ' trabalhado(s): pagar em dobro ou dar folga' : 'nenhum trabalhado') + '</div></div></div>';
    if (E.seis.length) h += '<div class="card" style="border-left:4px solid var(--critical);margin-bottom:12px"><div class="ct-rl ba">Semana de ' + E.seis.map(function(k){ return fd(pd(k)); }).join(', ') + ' com 6 dias trabalhados. Na 5x2 são 5 dias: lance uma folga combinada nessa semana.</div></div>';
    h += '<div class="card" style="margin-bottom:12px"><h3>Lançar ocorrência</h3><div class="cardsub">O ponto segue a jornada cadastrada. Lance só o que fugiu dela: falta, atestado, atraso, hora extra, folga combinada.</div>'
      + '<div class="mod-linha"><input class="mod-campo" type="date" id="ct-oc-d" value="' + (hojeISO().slice(0,7) === ym ? hojeISO() : ym + '-01') + '" min="' + ym + '-01" max="' + dk(new Date(+ym.slice(0,4), +ym.slice(5,7), 0)) + '" style="max-width:160px">'
      + '<select class="mod-campo" id="ct-oc-t" style="max-width:190px">' + Object.keys(OC).map(function(k){ return '<option value="' + k + '">' + OC[k] + '</option>'; }).join('') + '</select>'
      + '<input class="mod-campo" id="ct-oc-m" placeholder="minutos (atraso/extra)" inputmode="numeric" style="max-width:170px"><input class="mod-campo" id="ct-oc-o" placeholder="Observação (ex.: atestado de 1 dia)" style="max-width:240px"><button class="btn-dash" data-ct-addoc="' + esc(c.id) + '">Lançar</button></div></div>';
    h += '<div class="card"><h3>Espelho de ' + esc(c.nome) + ' · ' + MES[+ym.slice(5,7)-1] + '</h3><div class="cardsub">Ponto por exceção: precisa de acordo individual escrito com o colaborador. Assine e envie no fechamento.</div><div class="scroll-table"><table class="ct-esp"><tr><th>Dia</th><th>Entrada</th><th>Almoço</th><th>Saída</th><th>Horas</th><th>Ocorrência</th></tr>';
    E.rows.forEach(function(r){
      var j = r.j;
      h += '<tr class="' + (r.off ? 'off' : '') + '"><td>' + fd(r.d) + ' ' + DOW[wd(r.d)] + '</td><td>' + (j ? j.e1 : '') + '</td><td>' + (j && j.s1 ? j.s1 + '–' + j.e2 : '') + '</td><td>' + (j ? j.s2 : '') + '</td><td>' + (r.trab > 0 ? fH(r.trab) : '') + '</td><td>' + esc(r.lab) + r.os.map(function(o){ return ' <button class="mod-mini" data-ct-deloc="' + esc(o.id) + '" title="Remover ocorrência">✕ ' + esc(OC[o.tipo]) + '</button>'; }).join('') + '</td></tr>';
    });
    h += '</table></div><div class="mod-linha"><label class="colab-chk" style="font-size:13.5px"><input type="checkbox" data-ct-chk="ponto:' + ym + '"' + (feito('ponto:'+ym) ? ' checked' : '') + '> Ponto de ' + MES[+ym.slice(5,7)-1] + ' revisado (todos os colaboradores)</label></div></div>';
    return h;
  }

  function telaObrig(){
    var A = agendaMes(S.ym), hoje = T0(), ok = A.filter(function(x){ return feito(x.k); }).length;
    var h = '<div class="card"><h3>Obrigações de ' + MES[+S.ym.slice(5,7)-1] + '</h3><div class="cardsub">' + ok + ' de ' + A.length + ' feitas. Marque quando cumprir. As datas já caem no dia útil.</div>';
    A.forEach(function(x){ var late = !feito(x.k) && x.d < hoje, dd = Math.round((x.d - hoje)/864e5);
      h += '<div class="mod-item' + (feito(x.k) ? ' feito' : '') + '"><input type="checkbox" data-ct-chk="' + esc(x.k) + '"' + (feito(x.k) ? ' checked' : '') + '><span class="txt"><b>' + esc(x.t) + '</b><br><span style="font-size:12.5px;color:var(--muted)">' + esc(x.sub) + '</span></span><span class="mod-tag ' + (feito(x.k) ? 'ok' : late ? 'grave' : dd <= 5 ? 'alerta' : '') + '">' + fd(x.d) + (feito(x.k) ? (!S.obr[x.k] ? ' · pago (despesa lançada)' : ' · feito') : late ? ' · atrasado' : dd === 0 ? ' · hoje' : '') + '</span></div>'; });
    h += '</div>';
    h += '<div class="card" style="margin-top:12px"><h3>Regime de impostos</h3><div class="cardsub">Define qual guia aparece na agenda e a estimativa do imposto.</div><div class="mod-linha"><select class="mod-campo" id="ct-reg" style="max-width:200px">' + [['simples','Simples Nacional'],['mei','MEI'],['presumido','Lucro Presumido']].map(function(o){ return '<option value="' + o[0] + '"' + ((S.cfg.regime || 'simples') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select><input class="mod-campo" id="ct-aliq" placeholder="Alíquota % (da ' + OFFICE.curto + ')" inputmode="decimal" value="' + esc(S.cfg.aliquota != null ? String(S.cfg.aliquota).replace('.',',') : '') + '" style="max-width:190px"><input class="mod-campo" id="ct-cnpj" placeholder="CNPJ" value="' + esc(S.cfg.cnpj || '') + '" style="max-width:200px"><button class="btn-dash" data-ct-cfg="1">Salvar</button></div></div>';
    return h;
  }

  function linha(lb, v, b){ return '<div class="mod-item"><span class="txt">' + (b ? '<b>' + lb + '</b>' : lb) + '</span><span class="mod-tag' + (b ? ' ok' : '') + '" style="background:transparent;color:inherit;font-size:13.5px">' + (b ? '<b>' + brl(v) + '</b>' : brl(v)) + '</span></div>'; }
  function telaVendas(){
    var V = vendas(S.ym), mm = MES[+S.ym.slice(5,7)-1];
    var h = '<div class="ct-conf"><div class="card"><h3>Entradas (o que foi vendido)</h3>' + linha('Planos (inclui NexfitPay)', V.planos) + linha('TotalPass / Wellhub', V.plataformas) + linha('Suplementos', V.sup) + linha('Total vendido', V.vendido, 1) + '</div>';
    var dif = Math.abs(V.vendido - V.recebido), igual = dif <= Math.max(1, V.vendido*0.02);
    h += '<div class="eq" style="color:' + (igual ? 'var(--good)' : 'var(--warning)') + '">' + (igual ? '=' : '≠') + '</div>';
    h += '<div class="card"><h3>Recebimentos (como entrou)</h3>' + linha('Cartão (Infinity + NexfitPay)', V.cartao) + linha('Dinheiro', V.dinheiro) + linha('Transferência (Pix)', V.transf) + linha('Plataformas', V.plataformas) + (V.crediario ? linha('Crediário', V.crediario) : '') + (V.estornos ? linha('Estornos', -V.estornos) : '') + linha('Total recebido', V.recebido, 1) + '</div></div>';
    h += '<div class="card" style="margin-top:12px"><h3>Notas fiscais de ' + mm + '</h3><div class="cardsub">As notas vêm da aba Gerencial (Nota fiscal a emitir). Para mudar, edite lá.</div>' + linha('Notas de Planos', V.notasPlanos) + linha('Notas de Suplementos', V.notasSup) + linha('Total em notas', V.notas, 1);
    h += '<div class="mod-item"><span class="txt"><b>' + (V.falta > 1 ? 'Falta emitir' : 'Cartão coberto por notas') + '</b></span><span class="mod-tag ' + (V.falta > 1 ? 'grave' : 'ok') + '"><b>' + brl(Math.max(0, V.falta)) + '</b></span></div>';
    if (V.imposto != null) h += '<div class="mod-item"><span class="txt">Imposto estimado (' + String(V.aliq).replace('.',',') + '% sobre as notas)</span><span class="mod-tag">' + brl(V.imposto) + '</span></div>';
    h += '<div class="mod-linha"><button class="mod-mini" data-goto="gerencial" style="font-weight:600;color:var(--series-1)">Editar notas no Gerencial →</button></div></div>';
    h += '<div class="card" style="margin-top:12px"><h3>Conferência</h3>' + (V.alertas.length ? V.alertas.map(function(a){ return '<div class="ct-rl ' + a[0] + '"><span><b>' + esc(a[1]) + '</b><br><span style="color:var(--muted)">' + esc(a[2]) + '</span></span></div>'; }).join('') : '<div class="ct-rl ok">Vendas, recebimentos e notas batendo.</div>') + '</div>';
    return h;
  }

  function telaFech(){
    var ym = S.ym, st = passos(ym), E = enviosMes(ym), D = despesasMes(ym), last = E.slice().sort(function(a,b){ return String(b.em).localeCompare(String(a.em)); })[0];
    var h = '<div class="card"><h3>Fechamento de ' + MES[+ym.slice(5,7)-1] + ' para a ' + OFFICE.curto + '</h3><div class="cardsub">Prazo da ' + OFFICE.curto + ': dia ' + OFFICE.prazo + '. Vai num PDF só: resumo, vendas x notas, equipe, despesas e o espelho de ponto de cada colaborador para assinar.</div>';
    st.forEach(function(s, i){ h += '<div class="ct-step' + (s.ok ? ' ok' : '') + '" data-ct-aba="' + s.aba + '"><b class="ck">' + (s.ok ? '✓' : i+1) + '</b><span style="flex:1">' + s.t + '</span><span class="mod-mini">' + (s.ok ? 'ok' : 'ver') + '</span></div>'; });
    h += '<div class="mod-item"><span class="txt">Despesas lançadas no mês (Caixa → Lançar → Saídas)</span><span class="mod-tag">' + D.qtd + ' · ' + brl(D.total) + '</span></div>';
    h += '<div class="mod-linha" style="margin-top:14px"><button class="btn-dash" data-ct-pdf="1">Gerar PDF e enviar à ' + OFFICE.curto + '</button><button class="mod-mini" data-ct-pdf="baixar" style="margin-left:6px">só baixar o PDF</button></div>';
    if (last) h += '<div class="mod-aviso">Enviado em ' + fdl(new Date(last.em)) + ' às ' + hh(new Date(last.em).getHours()*60 + new Date(last.em).getMinutes()) + '. ' + ((S.conf||{})[last.id] ? '<b style="color:var(--good)">A ' + OFFICE.curto + ' confirmou o recebimento.</b>' : 'Aguardando a ' + OFFICE.curto + ' confirmar no painel dela.') + '</div>';
    h += '</div>';
    h += telaComissao(ym);
    h += telaDocsEquipe(ym);
    h += '<div class="card" style="margin-top:12px"><h3>Painel da ' + OFFICE.curto + '</h3>';
    if (S.cfg.pontual_codigo) h += '<div class="cardsub">Conectado' + (S.painelNome ? ' como “' + esc(S.painelNome) + '”' : '') + '. A ' + OFFICE.curto + ' vê a situação contábil, os alertas e o fechamento da ' + EMPRESA + ' no painel dela. Código: ' + esc(S.cfg.pontual_codigo) + '.</div><div class="mod-linha"><button class="btn-dash" data-ct-sync="1">Atualizar o painel agora</button><button class="mod-mini" data-ct-uncode="1" style="margin-left:6px">desconectar</button></div>';
    else h += '<div class="cardsub">A ' + OFFICE.curto + ' gera um código no painel dela (ex.: PONT-AB12-CD34). Com ele, ela acompanha a ' + EMPRESA + ' junto com os outros clientes.</div><div class="mod-linha"><input class="mod-campo" id="ct-code" placeholder="PONT-0000-0000" style="max-width:200px;text-transform:uppercase"><button class="btn-dash" data-ct-code="1">Conectar</button></div>';
    h += '</div>';
    return h;
  }

  function paint(){
    var t = { resumo:telaResumo, equipe:telaEquipe, ponto:telaPonto, obrigacoes:telaObrig, vendas:telaVendas, fechamento:telaFech }[S.aba] || telaResumo;
    box.innerHTML = cab() + t();
  }

  /* ---------------- PDF ---------------- */
  /* espelho em meia folha: 2 colaboradores por A4 (slot 0 = metade de cima, 1 = de baixo) */
  function meiaEspelho(doc, c, ym, slot){
    var mm = MES[+ym.slice(5,7)-1], INK = [20,20,20], MU = [120,120,120], OR = [255,110,0], y0 = slot ? 148.5 : 0;
    var E = espelho(c, ym), f = S.fun[c.id] || {}, X = [12,32,47,62,77,92,106], y;
    if (slot){ doc.setLineDashPattern([1.5,1.5], 0); doc.setDrawColor(170,170,170); doc.line(6, 148.5, 204, 148.5); doc.setLineDashPattern([], 0); doc.setFontSize(6); doc.setTextColor(160,160,160); doc.text('recorte aqui', 105, 147.3, { align:'center' }); }
    doc.setFillColor(OR[0],OR[1],OR[2]); doc.rect(12, y0+5, 2, 10, 'F');
    doc.setTextColor(INK[0],INK[1],INK[2]); doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.text('Espelho de ponto · ' + mm + ' de ' + ym.slice(0,4), 17, y0+9.5);
    doc.setFont('helvetica','normal'); doc.setFontSize(7.5); doc.setTextColor(MU[0],MU[1],MU[2]);
    doc.text(c.nome + ' · ' + (c.cargo || '') + ' · ' + (VINC[c.vinculo] || '') + (f.cpf ? ' · CPF ' + f.cpf : ''), 17, y0+14);
    doc.text(EMPRESA + (S.cfg.cnpj ? ' · CNPJ ' + S.cfg.cnpj : ''), 198, y0+9.5, { align:'right' });
    y = y0 + 21; doc.setFontSize(6.3); ['Dia','Entrada','Saída alm.','Volta alm.','Saída','Horas','Ocorrência'].forEach(function(t, i){ doc.text(t, X[i], y); });
    y += 1.2; doc.setDrawColor(200,200,200); doc.line(12, y, 198, y); y += 2.9;
    E.rows.forEach(function(r, n){ var j = r.j;
      if (n % 2){ doc.setFillColor(246,245,243); doc.rect(12, y-2.45, 186, 3.3, 'F'); }
      doc.setFontSize(6.8); if (r.off) doc.setTextColor(150,150,150); else doc.setTextColor(INK[0],INK[1],INK[2]);
      doc.text(fd(r.d) + ' ' + DOW[wd(r.d)], X[0], y);
      if (j){ doc.text(j.e1, X[1], y); doc.text(j.s1 || '', X[2], y); doc.text(j.e2 || '', X[3], y); doc.text(j.s2, X[4], y); }
      if (r.trab > 0) doc.text(fH(r.trab), X[5], y);
      doc.text(doc.splitTextToSize(r.lab || '', 90)[0] || '', X[6], y); y += 3.3; });
    y += 1.6; doc.setTextColor(INK[0],INK[1],INK[2]); doc.setFont('helvetica','bold'); doc.setFontSize(7.2);
    doc.text('Previstas ' + fH(E.t.prev) + '  ·  Trabalhadas ' + fH(E.t.trab) + '  ·  Extras ' + fH(E.t.extra) + '  ·  Faltas ' + E.t.faltas + '  ·  Atestados ' + E.t.atest + '  ·  Atrasos ' + fH(E.t.atraso), 12, y); doc.setFont('helvetica','normal');
    var ys = y0 + 138.5; doc.setDrawColor(80,80,80); doc.line(12, ys, 95, ys); doc.line(115, ys, 198, ys);
    doc.setFontSize(7); doc.text(c.nome, 12, ys+3.2); doc.text(EMPRESA + ' (empregador)', 115, ys+3.2);
    doc.setFontSize(5.6); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text('Ponto por exceção, conforme acordo individual (CLT art. 74, §4º).', 12, ys+6.6); doc.setTextColor(INK[0],INK[1],INK[2]);
  }
  /* põe uma lista de colaboradores em pares por folha; jaTem = o documento já tem conteúdo */
  function espelhosEmPares(doc, lista, ym, jaTem){
    lista.forEach(function(c, i){ if (i % 2 === 0 && (jaTem || i > 0)) doc.addPage(); meiaEspelho(doc, c, ym, i % 2); });
    return lista.length;
  }
  async function gerarPDF(){
    var mod = await import('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/+esm'), J = mod.jsPDF || mod.default.jsPDF || mod.default;
    var doc = new J({ unit:'mm', format:'a4' }), W = 210, ym = S.ym, mm = MES[+ym.slice(5,7)-1], eq = equipe(), V = vendas(ym), D = despesasMes(ym);
    var OR = [255,110,0], INK = [20,20,20], MU = [120,120,120], GR = [12,140,70], RD = [200,50,50], YL = [190,130,0];
    var logo = null; try { var im = document.querySelector('.logo-chip img'); if (im && im.src.indexOf('data:image') === 0) logo = im.src; } catch(e){}
    function topo(t, sub){ doc.setFillColor(11,11,11); doc.rect(0,0,W,24,'F'); if (logo){ try { doc.setFillColor(255,255,255); doc.roundedRect(10, 4, 34, 16, 2, 2, 'F'); doc.addImage(logo, 'PNG', 12, 5, 30, 14); } catch(e){} } doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(14); doc.text(t, logo ? 48 : 14, 12); doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.text(sub, logo ? 48 : 14, 18); doc.setTextColor(255,170,90); doc.text(OFFICE.nome, W-14, 12, { align:'right' }); doc.setTextColor(INK[0],INK[1],INK[2]); return 34; }
    function kpi(x, y, w, lb, v, cor){ doc.setDrawColor(230,230,230); doc.setFillColor(248,247,245); doc.roundedRect(x, y, w, 22, 2, 2, 'FD'); doc.setFontSize(8); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text(lb.toUpperCase(), x+4, y+7); doc.setFont('helvetica','bold'); doc.setFontSize(15); var c = cor || INK; doc.setTextColor(c[0],c[1],c[2]); doc.text(v, x+4, y+17); doc.setFont('helvetica','normal'); doc.setTextColor(INK[0],INK[1],INK[2]); }
    function tit(y, t){ doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.setTextColor(INK[0],INK[1],INK[2]); doc.text(t, 14, y); doc.setDrawColor(OR[0],OR[1],OR[2]); doc.setLineWidth(.6); doc.line(14, y+2, 30, y+2); doc.setLineWidth(.2); doc.setFont('helvetica','normal'); return y + 8; }
    function barra(y, lbs, cores){ var tot = lbs.reduce(function(a,x){ return a + Math.max(0,x[1]); }, 0) || 1, x = 14; lbs.forEach(function(l, i){ var w = 182 * Math.max(0,l[1]) / tot; if (w > 0){ var c = cores[i % cores.length]; doc.setFillColor(c[0],c[1],c[2]); doc.rect(x, y, w, 5, 'F'); x += w; } }); }
    var PAL = [[255,110,0],[11,11,11],[255,176,102],[138,138,138],[12,140,70],[60,120,200]];
    var y = topo('Fechamento de ' + mm + ' de ' + ym.slice(0,4), EMPRESA + (S.cfg.cnpj ? ' · CNPJ ' + S.cfg.cnpj : '') + ' · gerado em ' + fdl(new Date()));
    var folha = eq.reduce(function(a,c){ return a + n((S.fun[c.id]||{}).salario); }, 0);
    kpi(14, y, 88, 'Vendido no mês', brl0(V.vendido)); kpi(108, y, 88, 'Notas emitidas', brl0(V.notas), V.falta > 1 ? RD : GR); y += 26;
    kpi(14, y, 88, 'Despesas', brl0(D.total)); kpi(108, y, 88, 'Salários (base)', brl0(folha)); y += 32;
    y = tit(y, 'Situação do mês');
    var al = V.alertas.slice(); var P = []; eq.forEach(function(c){ var R = regras(c); if (nivel(R) === 'ba') P.push(['ba','Jornada de ' + primeiro(c.nome) + ': ' + R.filter(function(r){ return r[0] === 'ba'; })[0][1]]); });
    al.concat(P).slice(0,8).forEach(function(a){ var c = a[0] === 'ba' ? RD : YL; doc.setFillColor(c[0],c[1],c[2]); doc.circle(16, y-1.2, 1.2, 'F'); doc.setFontSize(9.5); var L = doc.splitTextToSize(a[1] + (a[2] ? ' · ' + a[2] : ''), 176); doc.text(L, 20, y); y += 5 * L.length + 1; });
    if (!al.length && !P.length){ doc.setTextColor(GR[0],GR[1],GR[2]); doc.setFontSize(10); doc.text('Tudo em dia: vendas, notas e jornadas dentro da lei.', 14, y); doc.setTextColor(INK[0],INK[1],INK[2]); y += 7; }
    y += 4; y = tit(y, 'Vendas x recebimentos');
    doc.setFontSize(8.5); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text('ENTRADAS', 14, y); doc.setTextColor(INK[0],INK[1],INK[2]); y += 4;
    var en = [['Planos', V.planos], ['Plataformas', V.plataformas], ['Suplementos', V.sup]]; barra(y, en, PAL); y += 9;
    doc.setFontSize(9.5); en.concat([['Total vendido', V.vendido]]).forEach(function(e, i){ var x = 14 + i*46; doc.setFontSize(8); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text(e[0], x, y); doc.setFontSize(11); doc.setFont('helvetica','bold'); doc.setTextColor(INK[0],INK[1],INK[2]); doc.text(brl0(e[1]), x, y+5.5); doc.setFont('helvetica','normal'); }); y += 13;
    doc.setFontSize(8.5); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text('FORMAS DE PAGAMENTO', 14, y); doc.setTextColor(INK[0],INK[1],INK[2]); y += 4;
    var fo = [['Cartão', V.cartao], ['Dinheiro', V.dinheiro], ['Transferência', V.transf], ['Crediário', V.crediario]]; barra(y, fo, PAL); y += 9;
    fo.forEach(function(e, i){ var x = 14 + i*46, pc = V.recebido ? Math.round(100*e[1]/V.recebido) : 0; doc.setFontSize(8); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text(e[0] + ' · ' + pc + '%', x, y); doc.setFontSize(11); doc.setFont('helvetica','bold'); doc.setTextColor(INK[0],INK[1],INK[2]); doc.text(brl0(e[1]), x, y+5.5); doc.setFont('helvetica','normal'); }); y += 13;
    doc.setFontSize(8.5); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text('NOTAS FISCAIS', 14, y); doc.setTextColor(INK[0],INK[1],INK[2]); y += 5;
    [['Planos', brl0(V.notasPlanos)], ['Suplementos', brl0(V.notasSup)], ['Total em notas', brl0(V.notas)], [V.falta > 1 ? 'Falta emitir' : 'Cartão coberto', brl0(Math.max(0, V.falta)), V.falta > 1 ? RD : GR]].forEach(function(e, i){ var x = 14 + i*46; doc.setFontSize(8); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text(e[0], x, y); doc.setFontSize(11); doc.setFont('helvetica','bold'); var c = e[2] || INK; doc.setTextColor(c[0],c[1],c[2]); doc.text(e[1], x, y+5.5); doc.setFont('helvetica','normal'); doc.setTextColor(INK[0],INK[1],INK[2]); }); y += 12;
    if (V.imposto != null){ doc.setFontSize(9.5); doc.text('Imposto estimado (' + String(V.aliq).replace('.',',') + '% sobre as notas): ' + brl(V.imposto) + '. Valor final na guia da ' + OFFICE.curto + '.', 14, y); y += 8; }
    doc.addPage(); y = topo('Equipe e despesas · ' + mm, EMPRESA);
    y = tit(y, 'Equipe na folha (CLT e estágio)');
    doc.setFontSize(8); doc.setTextColor(MU[0],MU[1],MU[2]); ['Nome','Vínculo','Salário','Semana','Extras','Faltas','Atest.','Atrasos'].forEach(function(t, i){ doc.text(t, [14,64,86,112,134,152,166,180][i], y); }); doc.setTextColor(INK[0],INK[1],INK[2]); y += 5;
    eq.forEach(function(c){ var E = espelho(c, ym), f = S.fun[c.id] || {}; doc.setFontSize(9); doc.text(doc.splitTextToSize(c.nome, 48)[0], 14, y); doc.text(VINC[c.vinculo] || '', 64, y); doc.text(f.salario ? brl0(n(f.salario)) : '—', 86, y); doc.text(fH(semanaMin(c)), 112, y); doc.text(fH(E.t.extra), 134, y); doc.text(String(E.t.faltas), 152, y); doc.text(String(E.t.atest), 166, y); doc.text(fH(E.t.atraso), 180, y); doc.setDrawColor(235,235,235); doc.line(14, y+2, 196, y+2); y += 7; });
    var oc = S.oc.slice().sort(function(a,b){ return a.data.localeCompare(b.data); });
    if (oc.length){ y += 4; y = tit(y, 'Ocorrências do mês'); oc.forEach(function(o){ if (y > 280){ doc.addPage(); y = topo('Ocorrências · ' + mm, EMPRESA); } var c = S.col.filter(function(x){ return x.id === o.colaborador_id; })[0]; doc.setFontSize(9); doc.text(fd(pd(o.data)) + '  ' + (c ? primeiro(c.nome) : '') + ' · ' + OC[o.tipo] + (o.minutos ? ' ' + fH(o.minutos) : '') + (o.obs ? ' · ' + o.obs : ''), 14, y); y += 5; }); }
    y += 6; if (y > 230){ doc.addPage(); y = topo('Despesas · ' + mm, EMPRESA); }
    y = tit(y, 'Despesas do mês · ' + brl(D.total));
    var cats = Object.keys(D.cat).sort(function(a,b){ return D.cat[b] - D.cat[a]; }), mx = cats.length ? D.cat[cats[0]] : 1;
    cats.forEach(function(k, i){ if (y > 285){ doc.addPage(); y = topo('Despesas · ' + mm, EMPRESA); } doc.setFontSize(9); doc.text(k, 14, y); var w = 90 * D.cat[k] / mx; var cc = PAL[i % PAL.length]; doc.setFillColor(cc[0],cc[1],cc[2]); doc.rect(70, y-3, Math.max(1,w), 4, 'F'); doc.text(brl(D.cat[k]), 196, y, { align:'right' }); y += 7; });
    var A = agendaMes(ym); y += 4; if (y > 240){ doc.addPage(); y = topo('Obrigações · ' + mm, EMPRESA); } y = tit(y, 'Obrigações do mês');
    A.forEach(function(x){ if (y > 285){ doc.addPage(); y = topo('Obrigações · ' + mm, EMPRESA); } var ok = feito(x.k), c = ok ? GR : x.d < T0() ? RD : MU; doc.setFontSize(9); doc.setTextColor(c[0],c[1],c[2]); doc.text(fd(x.d) + '  ' + (ok ? 'feito' : x.d < T0() ? 'atrasado' : 'a fazer'), 14, y); doc.setTextColor(INK[0],INK[1],INK[2]); doc.text(x.t, 50, y); y += 5.5; });
    espelhosEmPares(doc, eq, ym, true);
    return { blob: doc.output('blob'), nome: 'fechamento-' + norm(EMPRESA).replace(/\s+/g,'-') + '-' + ym + '.pdf' };
  }
  /* ---------------- recibo e espelho por colaborador (a partir da despesa) ---------------- */
  function extenso(v){
    var U = ['','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
    var D = ['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
    var C = ['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
    function ate999(x){ if (x === 100) return 'cem'; var c = Math.floor(x/100), r = x%100, p = []; if (c) p.push(C[c]); if (r){ if (r < 20) p.push(U[r]); else { p.push(D[Math.floor(r/10)] + (r%10 ? ' e ' + U[r%10] : '')); } } return p.join(' e '); }
    function inteiro(x){ if (!x) return 'zero'; var mi = Math.floor(x/1e6), mil = Math.floor((x%1e6)/1000), r = x%1000, p = [];
      if (mi) p.push(mi === 1 ? 'um milhão' : ate999(mi) + ' milhões');
      if (mil) p.push(mil === 1 ? 'mil' : ate999(mil) + ' mil');
      if (r) p.push(ate999(r));
      if (p.length > 1 && r && (r < 100 || r % 100 === 0)) { var u = p.pop(); return p.join(' ') + ' e ' + u; }
      return p.join(' '); }
    var cents = Math.round(v*100), re = Math.floor(cents/100), ce = cents%100, t = [];
    if (re) t.push(inteiro(re) + (re === 1 ? ' real' : (re % 1e6 === 0 ? ' de reais' : ' reais')));
    if (ce) t.push(ate999(ce) + (ce === 1 ? ' centavo' : ' centavos'));
    return t.join(' e ') || 'zero real';
  }
  function refDaDespesa(e){ var d = pd(e.data); return d.getDate() <= 10 ? ymOf(addM(new Date(d.getFullYear(), d.getMonth(), 1), -1)) : ymOf(d); }
  function colabDaDespesa(e){
    var t = ' ' + norm(e.descricao).replace(/[^a-z0-9 ]/g,' ') + ' ', ativos = S.col.filter(function(c){ return c.ativo !== false; });
    var cheio = ativos.filter(function(c){ return t.indexOf(' ' + norm(c.nome) + ' ') >= 0; });
    if (cheio.length === 1) return cheio[0];
    var pri = ativos.filter(function(c){ return t.indexOf(' ' + norm(primeiro(c.nome)) + ' ') >= 0; });
    return pri.length === 1 ? pri[0] : null;
  }
  /* pagamentos de folha de cada pessoa que se referem ao mês (pago do dia 11 do mês até o dia 10 do seguinte) */
  function pagamentosRef(ym){
    var P = {};
    ((window.LANCAMENTOS||{}).despesas||[]).forEach(function(e){
      if (e.categoria !== 'Folha de pessoal' || !e.data || refDaDespesa(e) !== ym) return;
      var c = colabDaDespesa(e); if (!c) return;
      var p = P[c.id] = P[c.id] || { valor: 0, data: '', itens: [] };
      p.valor += n(e.valor); p.itens.push(e); if (String(e.data) > p.data) p.data = String(e.data);
    });
    return P;
  }
  /* ---------------- salário + comissão de suplementos ---------------- */
  var PCT_COMISSAO = 5;
  function comissiona(c){
    if (c.ativo === false || !c.vinculo || /dono|s[oó]cio/i.test(c.cargo || '')) return false;
    var dd = (S.fun[c.id] || {}).dados || {};
    return !dd.sem_comissao;
  }
  function comissaoDe(c, ym){
    var f = S.fun[c.id] || {}, dd = f.dados || {}, reg = (dd.comissoes || {})[ym] || null;
    var pct = reg && reg.pct != null ? n(reg.pct) : (dd.comissao_pct != null ? n(dd.comissao_pct) : PCT_COMISSAO);
    var vendas = reg ? n(reg.vendas) : 0, sal = n(f.salario), com = Math.round(vendas * pct) / 100;
    var des = ((dd.descontos || {})[ym] || []).filter(function(x){ return n(x.v) > 0; }), td = des.reduce(function(a, x){ return a + n(x.v); }, 0);
    var bruto = Math.round((sal + com) * 100) / 100;
    return { vendas: vendas, pct: pct, comissao: com, salario: sal, bruto: bruto, descontos: des, totDesc: Math.round(td * 100) / 100, total: Math.round((bruto - td) * 100) / 100, tem: !!(reg && vendas > 0) || des.length > 0 };
  }
  var TIPOS_DESC = ['Adiantamento', 'Falta', 'Outro'];
  function rotDesc(x){ return (x.t === 'Outro' && x.obs ? x.obs : x.t) + (x.t === 'Falta' && x.dias ? ' (' + x.dias + (x.dias == 1 ? ' dia' : ' dias') + ')' : (x.t !== 'Outro' && x.obs ? ' · ' + x.obs : '')); }
  function faltasNoPonto(id){ return S.oc.filter(function(o){ return String(o.colaborador_id) === String(id) && o.tipo === 'falta'; }).length; }
  async function salvarDescontos(id, lista){
    var f = S.fun[id] || { colaborador_id: id }, dd = Object.assign({}, f.dados || {}), ds = Object.assign({}, dd.descontos || {});
    if (lista.length) ds[S.ym] = lista; else delete ds[S.ym];
    dd.descontos = ds;
    var r = await sb.from('contabil_func').upsert({ colaborador_id: id, dados: dd, atualizado_em: new Date().toISOString() });
    if (r.error){ msg('Erro ao salvar: ' + r.error.message); return false; }
    f.dados = dd; S.fun[id] = f; return true;
  }
  function formDesconto(c){
    var nf = faltasNoPonto(c.id), sal = n((S.fun[c.id] || {}).salario);
    return '<div class="ct-desc-f" data-desc-form="' + esc(c.id) + '">'
      + '<select class="mod-campo" id="ct-dt">' + TIPOS_DESC.map(function(t){ return '<option>' + t + '</option>'; }).join('') + '</select>'
      + '<input class="mod-campo" id="ct-dd" inputmode="numeric" placeholder="dias" style="display:none" value="' + (nf || '') + '">'
      + '<input class="mod-campo" id="ct-dv" inputmode="decimal" placeholder="valor R$">'
      + '<input class="mod-campo" id="ct-do" placeholder="observação (opcional)">'
      + '<button class="btn-dash" data-ct-addesc="' + esc(c.id) + '">Adicionar</button><button class="mod-mini" data-ct-descx="1">cancelar</button>'
      + '<div class="ct-desc-dica" id="ct-ddica" style="display:none">Falta: 1/30 do salário por dia = ' + brl(sal / 30) + (nf ? '. O ponto tem ' + nf + (nf === 1 ? ' falta' : ' faltas') + ' neste mês.' : '.') + ' Confira com a Pontual se desconta também o descanso da semana.</div>'
      + '</div>';
  }
  function pctTxt(p){ return String(p).replace('.', ',') + '%'; }
  function parseBRL(v){ v = String(v || '').replace(/[^0-9,.-]/g, ''); if (v.indexOf(',') >= 0) v = v.replace(/\./g, '').replace(',', '.'); return n(v); }
  function telaComissao(ym){
    var mm = MES[+ym.slice(5,7)-1], P = pagamentosRef(ym);
    var L = S.col.filter(function(c){ return comissiona(c) && !(c.demissao && c.demissao < ym + '-01'); }).sort(function(a,b){ return a.nome.localeCompare(b.nome); });
    var h = '<div class="card" style="margin-top:12px" id="ct-com"><h3>Salário + comissão de suplementos · ' + mm + '</h3>';
    h += '<div class="cardsub">Digite quanto cada pessoa vendeu de suplemento no mês. A comissão é de ' + pctTxt(PCT_COMISSAO) + ' sobre a venda. Adiantamentos e faltas entram em <b>+ desconto</b>. Tudo já sai no recibo abaixo. Toque em <b>enviar</b> para gerar a imagem e mandar ao colaborador.</div>';
    if (!L.length) h += '<div class="mod-vazio">Ninguém com comissão cadastrado.</div>';
    var tv = 0, tc = 0, tt = 0;
    L.forEach(function(c){
      var k = comissaoDe(c, ym), pg = P[c.id];
      tv += k.vendas; tc += k.comissao; tt += k.total;
      h += '<div class="ct-com-l"><div class="ct-com-n"><b>' + esc(c.nome) + '</b><small>' + esc(c.cargo || '') + (VINC[c.vinculo] ? ' · ' + VINC[c.vinculo] : '') + '</small></div>'
        + '<div class="ct-com-c"><small>Salário</small><span>' + brl(k.salario) + '</span></div>'
        + '<div class="ct-com-c"><small>Vendas no mês</small><input class="mod-campo ct-com-in" inputmode="decimal" data-ct-com="' + esc(c.id) + '" value="' + (k.vendas ? k.vendas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '') + '" placeholder="0,00"></div>'
        + '<div class="ct-com-c"><small>Comissão ' + pctTxt(k.pct) + '</small><span>' + brl(k.comissao) + '</span></div>'
        + '<div class="ct-com-c tot"><small>' + (k.totDesc ? 'Líquido' : 'Total') + '</small><span>' + brl(k.total) + '</span></div>'
        + '<button class="mod-mini ct-com-b" data-ct-resumo="' + esc(c.id) + '">enviar</button>'
        + '<div class="ct-desc">' + k.descontos.map(function(x, i){ return '<span class="ct-desc-chip">' + esc(rotDesc(x)) + ' <b>− ' + brl(n(x.v)) + '</b><button title="remover" data-ct-deldesc="' + esc(c.id) + '" data-i="' + i + '">×</button></span>'; }).join('')
        + (S.descAberto === c.id ? formDesconto(c) : '<button class="ct-desc-add" data-ct-novodesc="' + esc(c.id) + '">+ desconto</button>') + '</div>'
        + (pg && Math.abs(pg.valor - k.total) > 0.009 && Math.abs(pg.valor - k.total - k.descontos.filter(function(x){ return x.t === 'Adiantamento'; }).reduce(function(a, x){ return a + n(x.v); }, 0)) > 0.009 ? '<div class="ct-com-av">Lançado em Saídas: ' + brl(pg.valor) + ' · diferente do total calculado</div>' : '')
        + '</div>';
    });
    if (L.length) h += '<div class="ct-com-t">Vendas ' + brl(tv) + ' · Comissões ' + brl(tc) + ' · <b>Líquido ' + brl(tt) + '</b></div>';
    return h + '</div>';
  }
  async function salvarComissao(id, valor){
    var f = S.fun[id] || { colaborador_id: id }, dd = Object.assign({}, f.dados || {}), cm = Object.assign({}, dd.comissoes || {});
    if (valor > 0) cm[S.ym] = { vendas: valor, pct: (cm[S.ym] && cm[S.ym].pct != null) ? cm[S.ym].pct : (dd.comissao_pct != null ? dd.comissao_pct : PCT_COMISSAO) };
    else delete cm[S.ym];
    dd.comissoes = cm;
    var r = await sb.from('contabil_func').upsert({ colaborador_id: id, dados: dd, atualizado_em: new Date().toISOString() });
    if (r.error){ msg('Erro ao salvar: ' + r.error.message); return false; }
    f.dados = dd; S.fun[id] = f; return true;
  }
  function roundRect(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  /* imagem para mandar ao colaborador (WhatsApp) */
  async function imagemResumo(c, ym){
    var k = comissaoDe(c, ym), nd = k.descontos.length, mm = MES[+ym.slice(5,7)-1], Mm = mm.charAt(0).toUpperCase() + mm.slice(1), W = 900, H = 1080 + nd * 80, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'), F = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', OR = '#FF6E01', INK = '#141414', MU = '#707070', X0 = 60, X1 = W - 60;
    function tx(t, x, y, font, cor, al){ g.font = font + ' ' + F; g.fillStyle = cor; g.textAlign = al || 'left'; g.fillText(t, x, y); }
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    /* topo: logo à esquerda, mês à direita */
    var logo = pegaLogo(), lw = 0;
    if (logo) await new Promise(function(ok){ var im = new Image(); im.onload = function(){ var h2 = 84; lw = im.width * h2 / im.height; g.drawImage(im, X0, 48, lw, h2); ok(); }; im.onerror = ok; im.src = logo; });
    if (!lw) tx(EMPRESA, X0, 105, '800 44px', INK);
    tx('DEMONSTRATIVO DE PAGAMENTO', X1, 78, '700 20px', MU, 'right');
    tx(Mm + ' de ' + ym.slice(0,4), X1, 118, '800 36px', INK, 'right');
    g.fillStyle = OR; g.fillRect(X0, 168, X1 - X0, 4);
    /* colaborador */
    tx('COLABORADOR', X0, 230, '700 20px', MU);
    tx(c.nome, X0, 282, '800 46px', INK);
    tx((c.cargo || '') + (VINC[c.vinculo] ? ' · ' + VINC[c.vinculo] : ''), X0, 322, '500 26px', MU);
    /* valores */
    function linha(y, lb, sub, v, neg){ tx(lb, X0, y, '600 32px', neg ? '#B42318' : INK); if (sub) tx(sub, X0, y + 38, '500 24px', MU); tx((neg ? '− ' : '') + brl(v), X1, y, '700 34px', neg ? '#B42318' : INK, 'right'); g.fillStyle = '#E6E6E6'; g.fillRect(X0, y + (sub ? 72 : 36), X1 - X0, 2); }
    linha(410, 'Salário', '', k.salario);
    linha(490, 'Comissão de suplementos', pctTxt(k.pct) + ' sobre ' + brl(k.vendas) + ' vendidos no mês', k.comissao);
    k.descontos.forEach(function(x, i){ var yy = 610 + i * 80, lb = rotDesc(x); g.font = '600 32px ' + F; while (lb.length > 4 && g.measureText(lb).width > X1 - X0 - 260) lb = lb.slice(0, -2); if (lb !== rotDesc(x)) lb += '…'; tx(lb, X0, yy, '600 32px', '#B42318'); tx('− ' + brl(n(x.v)), X1, yy, '700 34px', '#B42318', 'right'); g.fillStyle = '#E6E6E6'; g.fillRect(X0, yy + 36, X1 - X0, 2); });
    var yt = 600 + nd * 80;
    g.fillStyle = '#FFF1E6'; roundRect(g, X0 - 20, yt, X1 - X0 + 40, 120, 22); g.fill();
    tx(nd ? 'Líquido a receber' : 'Total a receber', X0, yt + 75, '800 34px', INK);
    tx(brl(k.total), X1, yt + 78, '800 48px', '#E05A00', 'right');
    /* recado */
    var yr = yt + 170;
    g.fillStyle = '#F6F4F1'; roundRect(g, X0 - 20, yr, X1 - X0 + 40, 170, 22); g.fill();
    if (k.vendas > 0){ tx('Parabéns! Suas vendas renderam ' + brl(k.comissao) + ' a mais 🧡', X0, yr + 70, '700 28px', INK); tx('Toda venda de suplemento entra no seu pagamento.', X0, yr + 120, '500 24px', MU); }
    else { tx('Você ganha ' + pctTxt(k.pct) + ' de cada suplemento que vender.', X0, yr + 70, '700 28px', INK); tx('Toda venda entra no seu próximo pagamento!', X0, yr + 120, '500 24px', MU); }
    tx(EMPRESA + ' · obrigado pelo seu trabalho!', W/2, H - 60, '500 22px', MU, 'center');
    g.fillStyle = OR; g.fillRect(0, H - 12, W, 12);
    var blob = await new Promise(function(ok){ cv.toBlob(ok, 'image/png'); });
    return { blob: blob, nome: 'pagamento-' + norm(c.nome).replace(/[^a-z0-9]+/g, '-') + '-' + ym + '.png', tipo: 'image/png' };
  }

  function pessoasDocs(ym){
    var P = pagamentosRef(ym);
    return S.col.filter(function(c){
      if (P[c.id] || (comissiona(c) && comissaoDe(c, ym).salario > 0)) return true;
      if (c.ativo === false || /dono/i.test(c.cargo || '')) return false;
      return !(c.demissao && c.demissao < ym + '-01');
    }).sort(function(a,b){ return a.nome.localeCompare(b.nome); }).map(function(c){
      var p = P[c.id] || null, e = null, k = comissiona(c) ? comissaoDe(c, ym) : null;
      if (k && (k.tem || k.salario > 0)) e = { valor: k.total, data: p ? p.data : '', categoria: 'Folha de pessoal', descricao: 'Salário + comissão',
        linhas: [['Salário', k.salario], ['Comissão ' + pctTxt(k.pct) + ' · ref. venda de ' + brl(k.vendas) + ' em suplementos', k.comissao]].concat(k.descontos.map(function(x){ return ['(-) ' + rotDesc(x), -n(x.v)]; })), comissao: true, desconto: k.totDesc > 0 };
      else if (p) e = { valor: p.valor, data: p.data, categoria: 'Folha de pessoal', descricao: p.itens.length === 1 ? (p.itens[0].descricao || 'Salário') : p.itens.map(function(x){ return x.descricao || 'Pagamento'; }).join(' + ') };
      return { c: c, pag: e, qtd: p ? p.itens.length : 0, ponto: emFolha(c) };
    });
  }
  function telaDocsEquipe(ym){
    var L = pessoasDocs(ym), mm = MES[+ym.slice(5,7)-1], pagos = L.filter(function(x){ return x.pag; }).length, gerado = S.obr['docs:' + ym];
    var h = '<div class="card" style="margin-top:12px" id="ct-docs"><h3>Recibos e espelhos de ponto · ' + mm + '</h3>';
    h += '<div class="cardsub">O recibo usa o pagamento lançado em Caixa → Lançar → Saídas, categoria "Folha de pessoal", com o nome da pessoa na descrição (pagamentos do dia 11 de ' + mm + ' ao dia 10 do mês seguinte). O espelho de ponto é para quem é CLT ou estágio. Imprima, colha as assinaturas e guarde.</div>';
    if (!L.length) h += '<div class="mod-vazio">Ninguém da equipe para este mês.</div>';
    L.forEach(function(x){
      var c = x.c;
      h += '<div class="mod-item ct-doc-linha"><span class="txt"><b>' + esc(c.nome) + '</b><br><span style="font-size:12.5px;color:var(--muted)">' + esc(c.cargo || '') + (VINC[c.vinculo] ? ' · ' + VINC[c.vinculo] : '') + ' · '
        + (x.pag && x.pag.comissao ? 'salário + comissão ' + brl(x.pag.valor) + (x.pag.data ? ' · pago em ' + fd(pd(x.pag.data)) : '') : x.pag ? 'pago ' + brl(x.pag.valor) + ' em ' + fd(pd(x.pag.data)) + (x.qtd > 1 ? ' (' + x.qtd + ' lançamentos)' : '') : '<span style="color:var(--warn,#b45309)">pagamento de ' + mm + ' ainda não lançado</span>') + '</span></span>'
        + '<span class="ct-doc-btns">'
        + (x.pag ? '<button class="mod-mini" data-ct-doc="recibo" data-id="' + esc(c.id) + '">recibo</button>' : '')
        + (x.ponto ? '<button class="mod-mini" data-ct-doc="espelho" data-id="' + esc(c.id) + '">ponto</button>' : '')
        + '</span></div>';
    });
    h += '<div class="mod-linha" style="margin-top:12px"><button class="btn-dash" data-ct-docs="1"' + (L.some(function(x){ return x.pag || x.ponto; }) ? '' : ' disabled') + '>Gerar todos num PDF só</button></div>';
    h += '<div class="cardsub" style="margin-top:6px">' + pagos + ' de ' + L.length + ' com pagamento lançado.' + (gerado ? ' Gerado em ' + fdl(new Date(gerado)) + '.' : '') + '</div>';
    return h + '</div>';
  }
  async function pdfDocsEquipe(ym, so){
    var L = pessoasDocs(ym).filter(function(x){ return !so || String(x.c.id) === String(so.id); });
    var doc = await novoDoc(), topo = mkTopo(doc), pags = 0;
    function nova(){ if (pags++) doc.addPage(); }
    var esp = [];
    L.forEach(function(x){
      if (x.pag && (!so || so.tipo === 'recibo')){
        nova(); viaRecibo(doc, 0, '1ª via · empresa', x.c, x.pag, ym); doc.setLineDashPattern([1.5,1.5], 0); doc.setDrawColor(170,170,170); doc.line(8, 148.5, 202, 148.5); doc.setLineDashPattern([], 0);
        doc.setFontSize(7); doc.setTextColor(150,150,150); doc.text('recorte aqui', 105, 147, { align:'center' }); viaRecibo(doc, 148.5, '2ª via · colaborador', x.c, x.pag, ym);
      }
      if (x.ponto && (!so || so.tipo === 'espelho')) esp.push(x.c);
    });
    if (esp.length){ espelhosEmPares(doc, esp, ym, pags > 0); pags += esp.length; }
    if (!pags) return null;
    var slug = so ? norm(L[0].c.nome).replace(/[^a-z0-9]+/g,'-') + '-' : 'equipe-';
    return { blob: doc.output('blob'), nome: (so ? (so.tipo === 'recibo' ? 'recibo-' : 'espelho-') : 'recibos-e-espelhos-') + slug + ym + '.pdf' };
  }
  /* ---------------- contrato e aditivo gerados do cadastro ---------------- */
  var EMP = { razao:'HOUSE FIT ACADEMIA', cnpj:'60.446.454/0001-12', end:'Av. Oliveira Brito, nº 15, Centro, Olindina/BA, CEP 48470-000', rep:'LUIZ RAMON SILVA DE SOUZA', cidade:'Olindina – BA', foro:'Olindina/BA' };
  var DIAS_EXT = ['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
  function juntaDias(L){ return L.length === 1 ? L[0] : L.slice(0,-1).join(', ') + ' e ' + L[L.length-1]; }
  function linhasJornada(J){
    var G = {}, ord = [];
    for (var i = 0; i < 7; i++){ var j = dia(J[i]); if (!j) continue; var k = [j.e1, j.s1||'', j.e2||'', j.s2].join('|'); if (!G[k]){ G[k] = { j:j, d:[] }; ord.push(k); } G[k].d.push(DIAS_EXT[i]); }
    return ord.map(function(k){ var g = G[k], j = g.j; return [juntaDias(g.d), j.e1 + ' às ' + j.s2, (j.s1 && j.e2) ? j.s1 + ' às ' + j.e2 : 'sem intervalo']; });
  }
  function horasSem(c){ var m = semanaMin(c); return m % 60 ? fH(m) : String(m/60); }
  async function pdfContrato(c, tipo){
    var doc = await novoDoc(), f = S.fun[c.id] || {}, J = jornada(c), y = 18;
    var EMPR = 'EMPREGADO(A)', oA = 'O(A)', cnpj = S.cfg.cnpj || EMP.cnpj, sal = f.salario != null ? n(f.salario) : null;
    var adm = c.admissao ? pd(c.admissao) : null, fim = adm ? addD(adm, 89) : null, desde = (f.dados && f.dados.jornada_desde) ? pd(f.dados.jornada_desde) : T0();
    var B = '____________________';
    function quebra(h){ if (y + h > 282){ doc.addPage(); y = 18; } }
    function tit(t){ quebra(12); doc.setFont('helvetica','bold'); doc.setFontSize(10.5); doc.text(t, 18, y); doc.setFont('helvetica','normal'); y += 6; }
    function par(t, b){ doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(10); var L = doc.splitTextToSize(t, 174); L.forEach(function(l){ quebra(5.2); doc.text(l, 18, y); y += 5.2; }); y += 2.4; doc.setFont('helvetica','normal'); }
    function tabela(){ var R = linhasJornada(J), X = [18, 92, 140]; quebra(8 + R.length * 6.5); doc.setFillColor(240,239,236); doc.rect(18, y-4.2, 174, 6.2, 'F'); doc.setFont('helvetica','bold'); doc.setFontSize(9); ['Dias','Horário','Intervalo'].forEach(function(t,i){ doc.text(t, X[i]+2, y); }); doc.setFont('helvetica','normal'); y += 6.5;
      R.forEach(function(r){ doc.setFontSize(9.5); var L = doc.splitTextToSize(r[0], 70); doc.text(L, X[0]+2, y); doc.text(r[1], X[1]+2, y); doc.text(r[2], X[2]+2, y); y += Math.max(1, L.length) * 4.6 + 1.8; doc.setDrawColor(225,225,225); doc.line(18, y-3.6, 192, y-3.6); }); y += 3; }
    function assinaturas(){ quebra(62); y += 4; doc.text(EMP.cidade + ', ' + B + '.', 18, y); y += 22; doc.setDrawColor(60,60,60); doc.line(18, y, 98, y); doc.line(112, y, 192, y); doc.setFontSize(8.5); doc.text(EMP.razao + ' (Rep.: Luiz Ramon Silva de Souza)', 18, y+4); doc.text(c.nome + ' (empregado(a))', 112, y+4); y += 20; doc.line(18, y, 98, y); doc.line(112, y, 192, y); doc.text('Testemunha 1 · nome e CPF', 18, y+4); doc.text('Testemunha 2 · nome e CPF', 112, y+4); doc.setFontSize(10); }
    var mais8 = J.some(function(j){ return work(j) > 480; }), semSab = !dia(J[5]);
    var cab = 'EMPREGADORA: ' + EMP.razao + ', pessoa jurídica de direito privado, CNPJ nº ' + cnpj + ', com sede na ' + EMP.end + ', representada por seu responsável legal, ' + EMP.rep + ', CPF nº ' + B + '.';
    var pes = EMPR + ': ' + c.nome + ', ' + B + ' (nacionalidade), nascido(a) em ' + B + ', RG nº ' + B + ', CPF nº ' + (f.cpf || B) + ', residente na ' + B + B + '.';
    var comp = 'As partes ajustam, por acordo individual escrito, a compensação de jornada prevista no art. 59, § 6º, da CLT: o tempo trabalhado além de 8 (oito) horas diárias destina-se a compensar a ausência de trabalho aos sábados, sem caracterizar hora extra, respeitado o limite de 44 (quarenta e quatro) horas semanais.';
    var extras = 'As horas que excederem a jornada contratada serão pagas como horas extras, com adicional mínimo de 50% (cinquenta por cento), ou compensadas na forma da lei.';
    doc.setFont('helvetica','bold'); doc.setFontSize(12.5);
    if (tipo === 'contrato'){
      doc.text(doc.splitTextToSize('CONTRATO INDIVIDUAL DE TRABALHO POR PRAZO DETERMINADO A TÍTULO DE EXPERIÊNCIA', 174), 105, y, { align:'center' }); y += 14;
      par(cab); par(pes);
      par('As partes firmam o presente contrato de experiência, nos termos dos arts. 443, § 2º, alínea "c", e 445, parágrafo único, da Consolidação das Leis do Trabalho (CLT), mediante as cláusulas a seguir.');
      tit('CLÁUSULA 1 – DA FUNÇÃO'); par(oA + ' ' + EMPR + ' exercerá a função de ' + (c.cargo || B) + ', com as atividades próprias da função e demais tarefas compatíveis com ela.');
      if (!c.cref && !c.da_aula) par('Parágrafo único. Por não ser profissional de Educação Física registrado(a) no CREF, é vedado ao(à) ' + EMPR + ' prescrever, orientar ou corrigir exercícios físicos, montar treinos ou ministrar aulas, conforme a Lei nº 9.696/1998. Qualquer dúvida técnica de aluno deverá ser encaminhada ao profissional de Educação Física responsável.');
      tit('CLÁUSULA 2 – DO PRAZO'); par('O presente contrato vigorará por 90 (noventa) dias, de ' + (adm ? fdl(adm) : B) + ' a ' + (fim ? fdl(fim) : B) + '.');
      par('Parágrafo único. Se, terminado esse prazo, ' + 'o(a) ' + EMPR + ' continuar prestando serviços, o contrato passará automaticamente a vigorar por prazo indeterminado.');
      tit('CLÁUSULA 3 – DA JORNADA DE TRABALHO'); par(oA + ' ' + EMPR + ' cumprirá a seguinte jornada, ' + (semSab ? 'sem' : 'com') + ' trabalho aos sábados:'); tabela();
      par('A jornada é de ' + horasSem(c) + ' horas semanais.');
      if (mais8) par('Parágrafo primeiro. ' + comp);
      par((mais8 ? 'Parágrafo segundo. ' : 'Parágrafo único. ') + extras);
      tit('CLÁUSULA 4 – DA REMUNERAÇÃO'); par(oA + ' ' + EMPR + ' receberá o salário mensal de ' + (sal != null ? brl(sal) + ' (' + extenso(sal) + ')' : 'R$ ' + B) + ', pago até o 5º (quinto) dia útil do mês seguinte ao trabalhado, por transferência PIX para a chave ' + B + '.');
      tit('CLÁUSULA 5 – DAS OBRIGAÇÕES'); par(oA + ' ' + EMPR + ' compromete-se a cumprir as normas internas da EMPREGADORA, zelar pelos equipamentos e pelo ambiente da academia e manter sigilo sobre os dados pessoais de alunos e as informações internas da empresa, em conformidade com a Lei nº 13.709/2018 (LGPD).');
      par('Parágrafo único. Os danos causados à EMPREGADORA poderão ser descontados do salário em caso de dolo, ou de culpa quando houver acordo entre as partes, conforme o art. 462, § 1º, da CLT.');
      tit('CLÁUSULA 6 – DA RESCISÃO ANTECIPADA'); par('A rescisão antes do término do prazo, sem justa causa, observará os arts. 479 e 480 da CLT.');
      par('E, por estarem de acordo, as partes assinam o presente contrato em 2 (duas) vias de igual teor, na presença de duas testemunhas.');
    } else {
      doc.text('TERMO ADITIVO AO CONTRATO DE TRABALHO', 105, y, { align:'center' }); y += 6; doc.setFontSize(10.5); doc.text('Alteração de jornada', 105, y, { align:'center' }); y += 11;
      par(cab); par(pes);
      par('As partes, de comum acordo, alteram o contrato de trabalho firmado' + (adm ? ' com início em ' + fdl(adm) : '') + ', nos termos do art. 468 da CLT, mediante as cláusulas a seguir.');
      tit('CLÁUSULA 1 – DA NOVA JORNADA'); par('A partir de ' + fdl(desde) + ', ' + 'o(a) ' + EMPR + ' cumprirá a seguinte jornada, ' + (semSab ? 'sem' : 'com') + ' trabalho aos sábados:'); tabela();
      par('A jornada passa a ser de ' + horasSem(c) + ' horas semanais.');
      if (mais8) par('Parágrafo primeiro. ' + comp);
      par((mais8 ? 'Parágrafo segundo. ' : 'Parágrafo único. ') + extras);
      tit('CLÁUSULA 2 – DO SALÁRIO'); par('A alteração não reduz o salário, que permanece ' + (sal != null ? 'em ' + brl(sal) + ' (' + extenso(sal) + ') mensais' : 'o mesmo') + '.');
      tit('CLÁUSULA 3 – DAS DEMAIS CLÁUSULAS'); par('Permanecem inalteradas as demais cláusulas do contrato de trabalho que não conflitem com este aditivo.');
      par('E, por estarem de acordo, as partes assinam o presente termo em 2 (duas) vias de igual teor, na presença de duas testemunhas.');
    }
    assinaturas();
    var slug = norm(c.nome).replace(/[^a-z0-9]+/g,'-');
    return { blob: doc.output('blob'), nome: (tipo === 'contrato' ? 'contrato-experiencia-' : 'aditivo-jornada-') + slug + '.pdf' };
  }
  async function novoDoc(){ var mod = await import('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/+esm'), J = mod.jsPDF || mod.default.jsPDF || mod.default; return new J({ unit:'mm', format:'a4' }); }
  function pegaLogo(){ try { var im = document.querySelector('.logo-chip img'); if (im && im.src.indexOf('data:image') === 0) return im.src; } catch(e){} return null; }
  function mkTopo(doc){ var W = 210, INK = [20,20,20], logo = pegaLogo();
    return function(t, sub){ doc.setFillColor(11,11,11); doc.rect(0,0,W,24,'F'); if (logo){ try { doc.setFillColor(255,255,255); doc.roundedRect(10, 4, 34, 16, 2, 2, 'F'); doc.addImage(logo, 'PNG', 12, 5, 30, 14, 'logo', 'FAST'); } catch(e){} } doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(14); doc.text(t, logo ? 48 : 14, 12); doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.text(sub, logo ? 48 : 14, 18); doc.setTextColor(255,170,90); doc.text(OFFICE.nome, W-14, 12, { align:'right' }); doc.setTextColor(INK[0],INK[1],INK[2]); return 34; }; }
  async function comMes(ym, fn){
    if (ym === S.ym) return fn();
    var ini = ym + '-01', fim = dk(new Date(+ym.slice(0,4), +ym.slice(5,7), 0));
    var rs = await Promise.all([ sb.from('contabil_ocorrencias').select('*').gte('data', ini).lte('data', fim), sb.from('escala_mensal').select('*').eq('mes', ym).maybeSingle() ]);
    var o = S.oc, e = S.escM; S.oc = rs[0].data || []; S.escM = rs[1].data || null;
    try { return fn(); } finally { S.oc = o; S.escM = e; }
  }
  function viaRecibo(doc, y0, via, c, e, ref){
    var f = S.fun[c.id] || {}, INK = [20,20,20], MU = [120,120,120], OR = [255,110,0], logo = pegaLogo(), v = n(e.valor), mm = MES[+ref.slice(5,7)-1];
    if (logo){ try { doc.addImage(logo, 'PNG', 14, y0+10, 30, 14, 'logo', 'FAST'); } catch(x){} }
    doc.setFont('helvetica','bold'); doc.setFontSize(15); doc.setTextColor(INK[0],INK[1],INK[2]); doc.text('RECIBO DE PAGAMENTO', 196, y0+17, { align:'right' });
    doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text(via + ' · ' + EMPRESA + (S.cfg.cnpj ? ' · CNPJ ' + S.cfg.cnpj : ''), 196, y0+23, { align:'right' });
    doc.setFillColor(248,247,245); doc.setDrawColor(230,230,230); doc.roundedRect(14, y0+30, 182, 20, 2, 2, 'FD');
    doc.setFontSize(8); doc.text('VALOR', 19, y0+37); doc.text('REFERÊNCIA', 90, y0+37); doc.text('PAGO EM', 150, y0+37);
    doc.setFont('helvetica','bold'); doc.setFontSize(15); doc.setTextColor(OR[0],OR[1],OR[2]); doc.text(brl(v), 19, y0+45);
    doc.setTextColor(INK[0],INK[1],INK[2]); doc.setFontSize(12); doc.text(mm.charAt(0).toUpperCase() + mm.slice(1) + '/' + ref.slice(0,4), 90, y0+45); doc.text(e.data ? fdl(pd(e.data)) : '___/___/____', 150, y0+45);
    doc.setFont('helvetica','normal'); doc.setFontSize(10.5);
    var txt = 'Recebi de ' + EMPRESA + (S.cfg.cnpj ? ', CNPJ ' + S.cfg.cnpj : '') + ', a importância de ' + brl(v) + ' (' + extenso(v) + '), referente ' + (e.linhas ? 'ao salário e à comissão sobre vendas de suplementos' : 'ao pagamento') + ' do mês de ' + mm + ' de ' + ref.slice(0,4) + (e.desconto ? ', já com os descontos indicados abaixo' : '') + ', dando plena quitação do valor recebido.';
    var L = doc.splitTextToSize(txt, 182); doc.text(L, 14, y0+60); var y = y0 + 60 + L.length * 5.4 + 3;
    doc.setDrawColor(230,230,230); doc.line(14, y, 196, y); y += 6;
    doc.setFontSize(8); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text('COLABORADOR', 14, y); doc.text('CARGO', 90, y); doc.text('CPF', 150, y); y += 5;
    doc.setFontSize(10); doc.setTextColor(INK[0],INK[1],INK[2]); doc.text(doc.splitTextToSize(c.nome, 72)[0], 14, y); doc.text(doc.splitTextToSize(c.cargo || '—', 56)[0], 90, y); doc.text(f.cpf || '____________', 150, y); y += 8;
    doc.setFontSize(8); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text('DESCRIÇÃO DO PAGAMENTO', 14, y); y += 5;
    doc.setFontSize(10); doc.setTextColor(INK[0],INK[1],INK[2]);
    if (e.linhas){
      e.linhas.forEach(function(l){ doc.text(doc.splitTextToSize(l[0], 140)[0], 14, y); doc.text((l[1] < 0 ? '- ' : '') + brl(Math.abs(l[1])), 196, y, { align:'right' }); y += 5.2; });
      doc.setDrawColor(200,200,200); doc.line(150, y - 3.5, 196, y - 3.5); doc.setFont('helvetica','bold'); doc.text(e.desconto ? 'Líquido' : 'Total', 14, y + 1); doc.text(brl(v), 196, y + 1, { align:'right' }); doc.setFont('helvetica','normal');
    } else { doc.text(doc.splitTextToSize((e.descricao || 'Salário') + ' · ' + e.categoria, 120)[0], 14, y); doc.text(brl(v), 196, y, { align:'right' }); }
    var ys = Math.max(y0 + 124, y + 13); doc.setDrawColor(80,80,80); doc.line(14, ys, 100, ys); doc.line(120, ys, 196, ys);
    doc.setFontSize(8.5); doc.text(c.nome, 14, ys+4.5); doc.text('Local e data', 120, ys+4.5);
    doc.setFontSize(7.5); doc.setTextColor(MU[0],MU[1],MU[2]); doc.text('Assinatura do colaborador' + (f.cpf ? ' · CPF ' + f.cpf : ''), 14, ys+8.5); doc.text('____ de ____________ de ' + new Date().getFullYear(), 120, ys+8.5); doc.setTextColor(INK[0],INK[1],INK[2]);
  }
  async function pdfColab(tipo, c, e){
    var ref = refDaDespesa(e), doc = await novoDoc(), topo = mkTopo(doc), slug = norm(c.nome).replace(/[^a-z0-9]+/g,'-');
    if (tipo === 'recibo' || tipo === 'ambos'){
      viaRecibo(doc, 0, '1ª via · empresa', c, e, ref); doc.setLineDashPattern([1.5,1.5], 0); doc.setDrawColor(170,170,170); doc.line(8, 148.5, 202, 148.5); doc.setLineDashPattern([], 0);
      doc.setFontSize(7); doc.setTextColor(150,150,150); doc.text('recorte aqui', 105, 147, { align:'center' }); viaRecibo(doc, 148.5, '2ª via · colaborador', c, e, ref);
    }
    if (tipo === 'espelho' || tipo === 'ambos') await comMes(ref, function(){ espelhosEmPares(doc, [c], ref, tipo === 'ambos'); });
    var nome = (tipo === 'espelho' ? 'espelho-' : tipo === 'recibo' ? 'recibo-' : 'recibo-e-espelho-') + slug + '-' + ref + '.pdf';
    return { blob: doc.output('blob'), nome: nome };
  }
  function ehCelular(){ return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)); }
  async function entregar(P){
    var file = new File([P.blob], P.nome, { type: P.tipo || 'application/pdf' });
    if (ehCelular() && navigator.canShare && navigator.canShare({ files:[file] })){ try { await navigator.share({ files:[file], title:P.nome }); return; } catch(x){ if (x && x.name === 'AbortError') return; } }
    var a = document.createElement('a'); a.href = URL.createObjectURL(P.blob); a.download = P.nome; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function escolherColab(e, cb){
    var ov = document.createElement('div'); ov.className = 'ct-ov';
    var lista = S.col.filter(function(c){ return c.ativo !== false; }).sort(function(a,b){ return a.nome.localeCompare(b.nome); });
    ov.innerHTML = '<div class="ct-ovbox"><h3>De quem é este pagamento?</h3><div class="cardsub">' + esc(e.descricao || 'Despesa') + ' · ' + brl(n(e.valor)) + '</div>'
      + (lista.length ? lista.map(function(c){ return '<button type="button" class="ct-ovbtn" data-id="' + esc(c.id) + '">' + esc(c.nome) + (c.cargo ? '<small>' + esc(c.cargo) + '</small>' : '') + '</button>'; }).join('') : '<div class="mod-vazio">Nenhum colaborador cadastrado em Equipe.</div>')
      + '<div class="cardsub" style="margin-top:10px">Dica: escreva o nome do colaborador na descrição da despesa (ex.: "Salário Bruna") e o app reconhece sozinho.</div>'
      + '<button type="button" class="ct-ovx" data-x="1">Cancelar</button></div>';
    ov.addEventListener('click', function(ev){ var b = ev.target.closest('[data-id],[data-x]'); if (ev.target === ov || (b && b.dataset.x)){ ov.remove(); return; } if (b){ var c = lista.filter(function(x){ return String(x.id) === b.dataset.id; })[0]; ov.remove(); if (c) cb(c); } });
    document.body.appendChild(ov);
  }
  window.contabilColabDaDespesa = function(e){ try { return colabDaDespesa(e); } catch(x){ return null; } };
  window.contabilDocDespesa = async function(e, tipo){
    if (!e) return;
    var go = async function(c){ try { await entregar(await pdfColab(tipo, c, e)); } catch(x){ console.error(x); alert('Não consegui gerar o PDF. Confira a internet e tente de novo.'); } };
    var c = colabDaDespesa(e); if (c) return go(c); escolherColab(e, go);
  };
  window.contabilColabDaDespesa = function(e){ var c = colabDaDespesa(e); return c ? c.nome : null; };
  /* obrigações ainda não cumpridas deste mês e do próximo (para o widget do iPhone) */
  window.contabilPendentes = function(){
    try {
      var ym = hojeISO().slice(0,7), ym2 = ymOf(addM(pd(ym + '-01'), 1));
      return agendaMes(ym).concat(agendaMes(ym2)).filter(function(x){ return !feito(x.k); })
        .sort(function(a,b){ return a.d - b.d; }).slice(0, 20)
        .map(function(x){ return { t: x.t, sub: x.sub, data: dk(x.d) }; });
    } catch(e){ return null; }
  };

  async function enviarFechamento(soBaixar){
    msg('Gerando o PDF…');
    var P; try { P = await gerarPDF(); } catch(e){ console.error(e); msg('Não consegui gerar o PDF (sem internet?).'); return; }
    var file = new File([P.blob], P.nome, { type:'application/pdf' }), mm = MES[+S.ym.slice(5,7)-1];
    var texto = 'Olá, ' + OFFICE.curto + '! Segue o fechamento de ' + mm + ' da ' + EMPRESA + ' (ponto, vendas x notas, equipe e despesas). Responda OK quando receber.';
    var foi = false;
    if (!soBaixar && ehCelular() && navigator.canShare && navigator.canShare({ files:[file] })){ try { await navigator.share({ files:[file], title: P.nome, text: texto }); foi = true; } catch(e){ if (e && e.name === 'AbortError'){ msg(''); return; } } }
    if (!foi){ var a = document.createElement('a'); a.href = URL.createObjectURL(P.blob); a.download = P.nome; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      if (!soBaixar) window.open('https://wa.me/' + OFFICE.whats + '?text=' + encodeURIComponent(texto + ' (o PDF foi baixado: anexe na conversa)'), '_blank'); }
    if (soBaixar){ msg('PDF baixado.'); return; }
    var env = { id: uid(), mes: S.ym, titulo: 'Fechamento de ' + mm, em: new Date().toISOString() };
    var lista = (S.cfg.envios || []).concat([env]);
    await salvarCfg({ envios: lista });
    await sb.from('contabil_obrigacoes').upsert({ chave:'fech:' + S.ym, feito_em: env.em }); S.obr['fech:' + S.ym] = env.em;
    var ok = await enviarPainel(false);
    msg('Fechamento registrado' + (ok ? ' e enviado ao painel da ' + OFFICE.curto : '') + '.');
    paint(); publicarAvisos();
  }

  /* ---------------- ações ---------------- */
  function lerJornada(){ var J = []; for (var i = 0; i < 7; i++){ var o = {}; ['e1','s1','e2','s2'].forEach(function(q){ var el = box.querySelector('[data-ct-j="' + i + ':' + q + '"]'); o[q] = el ? el.value : ''; }); J.push(o.e1 && o.s2 ? o : (o.e1 || o.s2 ? o : null)); } return J; }
  function atualizarW(){ var J = lerJornada(); J.forEach(function(j, i){ var el = document.getElementById('ct-w' + i); if (!el) return; var w = work(j), al = almoco(j); el.textContent = dia(j) ? fH(w) + ' de trabalho' + (al ? ' · ' + fH(al) + ' de almoço' : '') : 'folga'; }); }

  async function onClick(e){
    var t = e.target.closest('[data-ct-doc],[data-ct-docs],[data-ct-aba],[data-ct-sel],[data-ct-toggle],[data-ct-rep],[data-ct-salvar],[data-ct-addoc],[data-ct-deloc],[data-ct-cfg],[data-ct-pdf],[data-ct-code],[data-ct-sync],[data-ct-uncode],[data-ct-contr],[data-ct-resumo],[data-ct-novodesc],[data-ct-descx],[data-ct-addesc],[data-ct-deldesc],[data-goto]');
    if (!t || !box.contains(t)) return; var D = t.dataset;
    if (D.goto){ var alvo = document.querySelector('.tab[data-view="' + D.goto + '"]'); if (alvo){ alvo.click(); window.scrollTo(0,0); } return; }
    if (D.ctAba){ S.aba = D.ctAba; if (D.ctSel) S.sel = D.ctSel; paint(); window.scrollTo(0, box.getBoundingClientRect().top + window.scrollY - 80); return; }
    if (D.ctSel){ S.sel = D.ctSel; paint(); return; }
    if (D.ctToggle){ S.sel = S.sel === D.ctToggle ? null : D.ctToggle; paint(); return; }
    if (D.ctRep){ var mon = {}; ['e1','s1','e2','s2'].forEach(function(q){ mon[q] = (box.querySelector('[data-ct-j="0:' + q + '"]') || {}).value || ''; }); if (!mon.e1){ msg('Preencha a segunda-feira primeiro.'); return; } for (var i = 1; i < 5; i++) ['e1','s1','e2','s2'].forEach(function(q){ var el = box.querySelector('[data-ct-j="' + i + ':' + q + '"]'); if (el) el.value = mon[q]; }); atualizarW(); return; }
    if (D.ctSalvar){
      var id = D.ctSalvar, f = S.fun[id] || {}, J = lerJornada(), bad = J.some(function(j){ return j && !(j.e1 && j.s2); });
      if (bad){ msg('Algum dia está com entrada ou saída faltando.'); return; }
      var sal = (document.getElementById('ct-sal') || {}).value || '', row = { colaborador_id:id, salario: sal ? n(sal.replace(/\./g,'').replace(',','.')) : null, cpf: ((document.getElementById('ct-cpf')||{}).value || '').trim() || null, pis: ((document.getElementById('ct-pis')||{}).value || '').trim() || null, jornada:J, dados: Object.assign({}, f.dados || {}, { ferias_ate: (document.getElementById('ct-fer')||{}).value || null, sab_rodizio: !!(document.getElementById('ct-sabrod')||{}).checked }, document.getElementById('ct-estdocs') ? { estagio_docs: !!document.getElementById('ct-estdocs').checked } : {}), atualizado_em: new Date().toISOString() };
      if (f.salario && row.salario != null && row.salario < n(f.salario) && !window.confirm('O salário novo é menor que o anterior. Reduzir salário é proibido na mudança para a 5x2. Salvar mesmo assim?')) return;
      t.disabled = true; var r = await sb.from('contabil_func').upsert(row); t.disabled = false;
      if (r.error){ msg('Erro ao salvar: ' + r.error.message); return; }
      S.fun[id] = row; S.sel = null; msg('Salvo.'); paint(); publicarAvisos(); agendarPainel(); return;
    }
    if (D.ctAddoc){
      var dt = (document.getElementById('ct-oc-d')||{}).value, tp = (document.getElementById('ct-oc-t')||{}).value, mi = parseInt((document.getElementById('ct-oc-m')||{}).value, 10) || 0, ob = ((document.getElementById('ct-oc-o')||{}).value || '').trim();
      if (!dt){ msg('Escolha o dia.'); return; }
      if ((tp === 'atraso' || tp === 'saida' || tp === 'extra' || tp === 'feriado') && !mi){ msg('Informe os minutos.'); return; }
      if (tp === 'extra' && mi > 120 && !window.confirm('Mais de 2h extras no dia passa do limite da CLT (art. 59). Lançar mesmo assim?')) return;
      var oc = { id: uid(), colaborador_id: D.ctAddoc, data: dt, tipo: tp, minutos: mi, obs: ob || null };
      var r2 = await sb.from('contabil_ocorrencias').insert(oc); if (r2.error){ msg('Erro ao lançar: ' + r2.error.message); return; }
      if (dt.slice(0,7) === S.ym) S.oc.push(oc); msg('Lançado.'); paint(); agendarPainel(); return;
    }
    if (D.ctDeloc){ if (!window.confirm('Remover esta ocorrência?')) return; var r3 = await sb.from('contabil_ocorrencias').delete().eq('id', D.ctDeloc); if (r3.error){ msg('Erro ao remover.'); return; } S.oc = S.oc.filter(function(o){ return o.id !== D.ctDeloc; }); paint(); agendarPainel(); return; }
    if (D.ctCfg){ var al = ((document.getElementById('ct-aliq')||{}).value || '').replace(',','.'); var ok = await salvarCfg({ regime: (document.getElementById('ct-reg')||{}).value || 'simples', aliquota: al ? n(al) : null, cnpj: ((document.getElementById('ct-cnpj')||{}).value || '').trim() || null }); msg(ok ? 'Salvo.' : 'Erro ao salvar.'); paint(); agendarPainel(); return; }
    if (D.ctNovodesc){ S.descAberto = D.ctNovodesc; paint(); var vv = document.getElementById('ct-dv'); if (vv) vv.focus(); return; }
    if (D.ctDescx){ S.descAberto = null; paint(); return; }
    if (D.ctAddesc){
      var tp = (document.getElementById('ct-dt') || {}).value, vl = parseBRL((document.getElementById('ct-dv') || {}).value), ob = ((document.getElementById('ct-do') || {}).value || '').trim(), di = parseInt((document.getElementById('ct-dd') || {}).value, 10) || 0;
      if (!(vl > 0)){ msg('Informe o valor do desconto.'); return; }
      var fx = S.fun[D.ctAddesc] || {}, atual = (((fx.dados || {}).descontos || {})[S.ym] || []).slice(), it = { t: tp, v: vl };
      if (ob) it.obs = ob; if (tp === 'Falta' && di) it.dias = di;
      atual.push(it); t.disabled = true;
      if (await salvarDescontos(D.ctAddesc, atual)){ S.descAberto = null; msg('Desconto lançado.'); }
      t.disabled = false; paint(); return;
    }
    if (D.ctDeldesc){
      var fy = S.fun[D.ctDeldesc] || {}, lst = (((fy.dados || {}).descontos || {})[S.ym] || []).slice(), ix = +D.i;
      if (!window.confirm('Remover o desconto "' + rotDesc(lst[ix] || {}) + '"?')) return;
      lst.splice(ix, 1); if (await salvarDescontos(D.ctDeldesc, lst)) msg('Removido.'); paint(); return;
    }
    if (D.ctResumo){
      var cr = S.col.filter(function(x){ return String(x.id) === String(D.ctResumo); })[0]; if (!cr) return;
      var inp = box.querySelector('[data-ct-com="' + D.ctResumo + '"]');
      if (inp && parseBRL(inp.value) !== comissaoDe(cr, S.ym).vendas){ if (!(await salvarComissao(cr.id, parseBRL(inp.value)))) return; }
      t.disabled = true; msg('Gerando a imagem…');
      try { await entregar(await imagemResumo(cr, S.ym)); msg(''); } catch(x){ console.error(x); msg('Não consegui gerar a imagem.'); }
      t.disabled = false; paint(); return;
    }
    if (D.ctContr){
      var cc = S.col.filter(function(x){ return String(x.id) === String(D.id); })[0]; if (!cc) return;
      t.disabled = true; msg('Gerando o PDF…');
      try { await entregar(await pdfContrato(cc, D.ctContr)); msg('Confira e complete os campos em branco antes de imprimir. Se mudou o horário, salve antes de gerar.'); } catch(x){ console.error(x); msg('Não consegui gerar o PDF. Confira a internet e tente de novo.'); }
      t.disabled = false; return;
    }
    if (D.ctDoc || D.ctDocs){
      t.disabled = true; msg('Gerando o PDF…');
      try {
        var PD = await pdfDocsEquipe(S.ym, D.ctDoc ? { id: D.id, tipo: D.ctDoc } : null);
        if (!PD){ msg('Nada para gerar.'); t.disabled = false; return; }
        await entregar(PD); msg('');
        if (D.ctDocs){ await sb.from('contabil_obrigacoes').upsert({ chave:'docs:' + S.ym, feito_em: new Date().toISOString() }); S.obr['docs:' + S.ym] = new Date().toISOString(); paint(); }
      } catch(x){ console.error(x); msg('Não consegui gerar o PDF. Confira a internet e tente de novo.'); }
      t.disabled = false; return;
    }
    if (D.ctPdf){ t.disabled = true; await enviarFechamento(D.ctPdf === 'baixar'); t.disabled = false; return; }
    if (D.ctCode){ var cod = ((document.getElementById('ct-code')||{}).value || '').trim(); if (!cod) return; t.disabled = true; msg('Conferindo…');
      try { var rr = await rpc('escala_entrar', { p_codigo: cod }); t.disabled = false; if (!rr){ msg('Código não encontrado. Confira com a ' + OFFICE.curto + '.'); return; } await salvarCfg({ pontual_codigo: cod.toUpperCase() }); S.painelNome = rr.nome || ''; var ok2 = await enviarPainel(true); msg(ok2 ? 'Conectado ao painel da ' + OFFICE.curto + '.' : 'Conectado, mas o envio falhou. Tente “Atualizar o painel”.'); paint(); publicarAvisos(); }
      catch(x){ t.disabled = false; msg('Sem conexão. Tente de novo.'); } return; }
    if (D.ctSync){ t.disabled = true; var ok3 = await enviarPainel(true); t.disabled = false; if (ok3) msg('Painel da ' + OFFICE.curto + ' atualizado.'); paint(); return; }
    if (D.ctUncode){ if (!window.confirm('Desconectar do painel da ' + OFFICE.curto + '? Ela deixa de ver as atualizações.')) return; await salvarCfg({ pontual_codigo: null }); paint(); publicarAvisos(); return; }
  }
  async function onChange(e){
    var t = e.target;
    if (t.id === 'ct-mes'){ S.ym = t.value; msg('Carregando…'); await carregar(); paint(); return; }
    if (t.dataset && t.dataset.ctJ){ atualizarW(); return; }
    if (t.id === 'ct-dt' || t.id === 'ct-dd'){
      var falta = (document.getElementById('ct-dt') || {}).value === 'Falta', dEl = document.getElementById('ct-dd'), dic = document.getElementById('ct-ddica'), fm = t.closest('[data-desc-form]');
      if (dEl) dEl.style.display = falta ? '' : 'none'; if (dic) dic.style.display = falta ? '' : 'none';
      if (falta && fm){ var sl = n((S.fun[fm.dataset.descForm] || {}).salario), dd2 = parseInt(dEl.value, 10) || 0; if (dd2 && sl) document.getElementById('ct-dv').value = (Math.round(sl / 30 * dd2 * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); }
      return;
    }
    if (t.dataset && t.dataset.ctCom){ if (await salvarComissao(t.dataset.ctCom, parseBRL(t.value))){ msg('Salvo.'); paint(); } return; }
    if (t.dataset && t.dataset.ctChk){ var k = t.dataset.ctChk, on = t.checked;
      var r = on ? await sb.from('contabil_obrigacoes').upsert({ chave:k, feito_em: new Date().toISOString() }) : await sb.from('contabil_obrigacoes').delete().eq('chave', k);
      if (r.error){ msg('Erro ao salvar.'); t.checked = !on; return; }
      if (on) S.obr[k] = new Date().toISOString(); else delete S.obr[k]; paint(); publicarAvisos(); agendarPainel(); }
  }

  window.setMesContabil = async function(ym){ if (!ym || ym === S.ym) return; S.ym = ym; await carregar(); paint(); };
  window.recarregarContabil = async function(){ await carregar(); paint(); publicarAvisos(); };

  if (!(await carregar())) return;
  paint();
  if (!box.dataset.wired){ box.addEventListener('click', onClick); box.addEventListener('change', onChange); box.addEventListener('input', function(e){ if (e.target.dataset && e.target.dataset.ctJ) atualizarW(); }); box.dataset.wired = '1'; }
  publicarAvisos();
  if (S.cfg.pontual_codigo){ enviarPainel(false).then(function(){ if (S.aba === 'fechamento') paint(); }); }
};
