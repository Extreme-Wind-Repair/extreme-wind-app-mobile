/* rdo-status-rdo.js - 16/12/2026 (Robson): o Status do card do Bloco 1 (Em atividade / Stand-by / Stop Work) vem do ULTIMO RDO enviado da equipe
 * (aba Aux_Analise da planilha do RDO). Nao grava nada na planilha e nao influencia Gantt/dashboards.
 *
 * 21/12/2026 (v1.24.0) - regra ajustada e caixa DESTRAVADA:
 *  1. Decisao do Lider de HUB no Status RDO do portal vale primeiro (mesma leitura da bolinha do Ultimo RDO):
 *     Stop-work EW = Stop Work Extreme; Stop-work Cliente = Stop Work Cliente; stand-by = Em Stand-by.
 *  2. Sem decisao no portal, olha o ultimo dia com RDO: so conta como "Em atividade" se houver atividade de
 *     REPARO de verdade. DDS, mobilizacao, deslocamento, integracao, organizacao, LOTO, subida, ancoragem, almoco,
 *     "outra atividade nao listada" e paradas NAO contam. Sem reparo = Em Stand-by (ou Stop Work Extreme se
 *     alguma parada tiver "EXTREME").
 *  3. RDO com mais de 3 dias: nao mexe (fica o que esta gravado na planilha, escolha manual).
 *  4. A caixa fica livre: quem trocar a mao grava na planilha como antes, e a troca vale neste computador ate
 *     chegar um RDO mais novo da equipe. Desmobilizacao gravada na planilha continua manual. */
(function () {
  'use strict';
  if (window.__rdoStatusRdo) return; window.__rdoStatusRdo = true;
  var G = function (n) { try { return (0, eval)(n); } catch (e) { return undefined; } };
  var BY = null, carregando = false, aplicando = false, tAplicar = null;
  var DIAS_MAX = 3;
  var LS_MANUAL = 'ewRdStatusManual';
  /* atividades que NAO sao reparo (texto da Atividade sem acento, em maiusculas) */
  var NAO_REPARO = /^(ALMO|INTERVALO)|\bDDS\b|MOB\w*LIZA|DESLOCAMENTO|INTEGRA|TREINAMENTO|ORGANIZA|LOTO|ISOLAMENTO|SUBIDA|DESCIDA|ANCORAGEM|SETUP|PREENCHIMENTO|OUTRA ATIVIDADE|AGUARD|STAND ?BY|LIBERADO|NENHUMA/;

  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); }
  function chave(n) {
    return semAcento(n).replace(/\s*[-\u2013\u2014]?\s*EQ\.?\s*(\d+)\s*$/, ' $1').replace(/\s+/g, ' ').trim();
  }
  function dataTxt(s) {
    var d = new Date(Math.round((s - 25569) * 86400000));
    return ('0' + d.getUTCDate()).slice(-2) + '/' + ('0' + (d.getUTCMonth() + 1)).slice(-2);
  }
  function hojeSerial() {
    var a = new Date();
    return Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) / 86400000) + 25569);
  }
  function lerManual() { try { return JSON.parse(localStorage.getItem(LS_MANUAL) || '{}') || {}; } catch (e) { return {}; } }
  function gravarManual(m) { try { localStorage.setItem(LS_MANUAL, JSON.stringify(m)); } catch (e) {} }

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
        (by[p] = by[p] || []).push({ d: +d, a: semAcento((r.c[iA] && r.c[iA].v) || ''), h: +((r.c[iH] && r.c[iH].v) || 0), par: +((r.c[iE] && r.c[iE].v) || 0) });
      });
      BY = by;
    }).catch(function (e) { console.error('rdo-status-rdo: falha ao carregar Aux_Analise', e); })
      .then(function () { carregando = false; });
  }
  /* decisao do Lider de HUB para o ultimo RDO do card (RDO_VALID e lido pela propria Reuniao no portal) */
  function doPortal(pn) {
    var RV = G('RDO_VALID'), el = pn.querySelector('[data-rdo-id]:not([data-rdo-id=""])');
    var id = el ? el.getAttribute('data-rdo-id') : '';
    if (!RV || !id) return null;
    if (RV.ids && RV.ids[id]) return null;
    if (RV.stop && RV.stop[id] === 'EW') return { st: 'stop_extreme', motivo: 'Stop-work EW marcado pelo Lider de HUB' };
    if (RV.stop && RV.stop[id] === 'Cliente') return { st: 'stop_cliente', motivo: 'Stop-work Cliente marcado pelo Lider de HUB' };
    if (RV.sb && RV.sb[id]) return { st: 'standby', motivo: 'Stand-by marcado pelo Lider de HUB' };
    return null;
  }
  function derivar(nome) {
    if (!BY) return null;
    var k = chave(nome), L = BY[k] || BY[k + ' 1'];
    if (!L) return null;
    var m = 0; L.forEach(function (x) { if (x.d > m) m = x.d; });
    var ult = L.filter(function (x) { return x.d === m && x.h > 0; });
    if (!ult.length) return null;
    var reparo = ult.some(function (x) { return !x.par && !NAO_REPARO.test(x.a); });
    var st = reparo ? 'ativa' : (ult.some(function (x) { return /EXTREME/.test(x.a); }) ? 'stop_extreme' : 'standby');
    return { st: st, d: m, motivo: reparo ? 'teve atividade de reparo' : 'sem atividade de reparo (so DDS, deslocamento, setup ou paradas)' };
  }
  function aplicar() {
    if (!BY || aplicando) return;
    aplicando = true;
    try {
      var DATA = G('DATA'), mapa = {}, manual = lerManual(), hoje = hojeSerial();
      ((DATA && DATA.parques) || []).forEach(function (p) { mapa[p.ParkID] = p; });
      document.querySelectorAll('#b1 .panel[data-parkid] select.status-select[data-field="Status"]').forEach(function (sel) {
        var pn = sel.closest('.panel'), p = pn && mapa[pn.dataset.parkid];
        sel.disabled = false;
        if (!p || String(p.Status || '') === 'desmob') return;
        var d = derivar(p.NomeParque);
        if (!d) return;
        var man = manual[pn.dataset.parkid];
        if (man && man.d >= d.d) { sel.title = 'Escolhido manualmente na reuniao (vale ate chegar RDO mais novo).'; return; }
        if (hoje - d.d > DIAS_MAX) { sel.title = 'Ultimo RDO de ' + dataTxt(d.d) + ' (mais de ' + DIAS_MAX + ' dias): escolha manual.'; return; }
        var pt = doPortal(pn), st = pt ? pt.st : d.st;
        if (sel.value !== st) sel.value = st;
        sel.className = 'status-select st-' + st;
        sel.title = 'Automatico pelo ultimo RDO (' + dataTxt(d.d) + '): ' + (pt ? pt.motivo : d.motivo) + '. Pode trocar a mao se precisar.';
      });
    } finally { aplicando = false; }
  }
  /* troca feita a mao: a Reuniao grava na planilha (como sempre) e aqui guardamos para nao sobrescrever */
  function aoTrocar(ev) {
    var sel = ev.target;
    if (!sel || !sel.matches || !sel.matches('#b1 select.status-select[data-field="Status"]') || !ev.isTrusted) return;
    var pn = sel.closest('.panel'), DATA = G('DATA');
    if (!pn) return;
    var p = ((DATA && DATA.parques) || []).filter(function (x) { return String(x.ParkID) === String(pn.dataset.parkid); })[0];
    var d = p ? derivar(p.NomeParque) : null;
    var m = lerManual();
    m[pn.dataset.parkid] = { st: sel.value, d: d ? d.d : hojeSerial() };
    gravarManual(m);
    sel.title = 'Escolhido manualmente na reuniao (vale ate chegar RDO mais novo).';
  }
  function agendar() { clearTimeout(tAplicar); tAplicar = setTimeout(aplicar, 300); }
  function iniciar() {
    document.addEventListener('change', aoTrocar, true);
    var n = 0, t = setInterval(function () {
      var b1 = document.getElementById('b1');
      if (!b1 || !G('DATA')) { if (++n > 90) clearInterval(t); return; }
      clearInterval(t);
      new MutationObserver(agendar).observe(b1, { childList: true, subtree: true });
      carregar().then(aplicar);
      setInterval(function () { carregar().then(aplicar); }, 600000);
      setTimeout(aplicar, 15000);   /* reaplica quando a leitura do portal (RDO_VALID) ja chegou */
    }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
