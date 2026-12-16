/* rdo-status-rdo.js - 16/12/2026 (Robson): o Status do card do Bloco 1 (Em atividade / Stand-by / Stop Work) vem do ULTIMO RDO enviado da equipe
 * (aba Aux_Analise da planilha do RDO). Nao grava nada na planilha e nao influencia Gantt/dashboards.
 * Regra: no ultimo dia com RDO do parque -> alguma atividade que nao seja parada nem almoco = Em atividade; so paradas = Em Stand-by;
 * so paradas e alguma "EXTREME" = Stop Work Extreme. Desmobilizacao continua manual. Stop Work Cliente: ainda sem marca no RDO. */
(function () {
  'use strict';
  if (window.__rdoStatusRdo) return; window.__rdoStatusRdo = true;
  var G = function (n) { try { return (0, eval)(n); } catch (e) { return undefined; } };
  var BY = null, carregando = false, aplicando = false, tAplicar = null;

  function chave(n) {
    return String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
      .replace(/\s*[-\u2013\u2014]?\s*EQ\.?\s*(\d+)\s*$/, ' $1').replace(/\s+/g, ' ').trim();
  }
  function dataTxt(s) {
    var d = new Date(Math.round((s - 25569) * 86400000));
    return ('0' + d.getUTCDate()).slice(-2) + '/' + ('0' + (d.getUTCMonth() + 1)).slice(-2);
  }
  function carregar() {
    if (carregando) return Promise.resolve();
    var id = G('ANALISE_SHEET_ID'), f = G('fetchGvizComRetry');
    if (!id || typeof f !== 'function') return Promise.resolve();
    carregando = true;
    var url = 'https://docs.google.com/spreadsheets/d/' + id + '/gviz/tq?tqx=out:json&headers=1&sheet=' + encodeURIComponent('Aux_Analise');
    return f(url, 3).then(function (j) {
      var lab = j.table.cols.map(function (c) { return String(c.label || '').trim(); });
      var iP = lab.indexOf('Parque_norm'), iD = lab.indexOf('Data'), iA = lab.indexOf('Atividade_norm'), iH = lab.indexOf('Horas'), iE = lab.indexOf('Eh_Parada');
      if (iP < 0 || iD < 0 || iA < 0 || iH < 0 || iE < 0) throw new Error('colunas de Aux_Analise nao encontradas');
      var by = {};
      (j.table.rows || []).forEach(function (r) {
        var p = chave(r.c[iP] && r.c[iP].v), d = r.c[iD] && r.c[iD].v;
        if (!p || d == null || isNaN(+d)) return;
        (by[p] = by[p] || []).push({ d: +d, a: String((r.c[iA] && r.c[iA].v) || '').toUpperCase(), h: +((r.c[iH] && r.c[iH].v) || 0), par: +((r.c[iE] && r.c[iE].v) || 0) });
      });
      BY = by;
    }).catch(function (e) { console.error('rdo-status-rdo: falha ao carregar Aux_Analise', e); })
      .then(function () { carregando = false; });
  }
  function derivar(nome) {
    if (!BY) return null;
    var k = chave(nome), L = BY[k] || BY[k + ' 1'];
    if (!L) return null;
    var m = 0; L.forEach(function (x) { if (x.d > m) m = x.d; });
    var ult = L.filter(function (x) { return x.d === m && x.h > 0; });
    if (!ult.length) return null;
    var ativ = ult.some(function (x) { return !x.par && !/^ALMO/.test(x.a); });
    var st = ativ ? 'ativa' : (ult.some(function (x) { return /EXTREME/.test(x.a); }) ? 'stop_extreme' : 'standby');
    return { st: st, d: m };
  }
  function aplicar() {
    if (!BY || aplicando) return;
    aplicando = true;
    try {
      var DATA = G('DATA'), mapa = {};
      ((DATA && DATA.parques) || []).forEach(function (p) { mapa[p.ParkID] = p; });
      document.querySelectorAll('#b1 .panel[data-parkid] select.status-select[data-field="Status"]').forEach(function (sel) {
        var pn = sel.closest('.panel'), p = pn && mapa[pn.dataset.parkid];
        if (!p || String(p.Status || '') === 'desmob') return;
        var d = derivar(p.NomeParque);
        if (!d) return;
        if (sel.value !== d.st) sel.value = d.st;
        sel.className = 'status-select st-' + d.st;
        sel.disabled = true;
        sel.title = 'Status do ultimo RDO enviado (' + dataTxt(d.d) + '). Automatico.';
      });
    } finally { aplicando = false; }
  }
  function agendar() { clearTimeout(tAplicar); tAplicar = setTimeout(aplicar, 300); }
  function iniciar() {
    var n = 0, t = setInterval(function () {
      var b1 = document.getElementById('b1');
      if (!b1 || !G('DATA')) { if (++n > 90) clearInterval(t); return; }
      clearInterval(t);
      new MutationObserver(agendar).observe(b1, { childList: true, subtree: true });
      carregar().then(aplicar);
      setInterval(function () { carregar().then(aplicar); }, 600000);
    }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
