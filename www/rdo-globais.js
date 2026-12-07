/* 07/12/2026 (Robson): treinamentos GLOBAIS marcados na VAGAS MESTRE (sem validade): BTT, BRT, BTT-E, LOTO GE.
   Caminho: robo sync_mestre_status.py -> aba EQ_VagasAtributos (col. Globais) -> modo 'resumoVagas' (3o campo) -> selos aqui.
   So acrescenta selos simples (sem data) depois dos selos de nivel/BST/ART da coluna "Certificacao" (blocos 1, 2 e 3), so para quem tem.
   Arquivo proprio (nao e espelhado do Dropbox). Se o servidor nao devolver o campo, nada aparece. */
(function () {
  'use strict';
  var GLOB = null, pedido = null, at = 0, RECARGA = 600000;
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function carregar() {
    if (pedido || !window.EWAuth || !EWAuth.post) return;
    pedido = EWAuth.post({ action: 'indicarEquipes', modo: 'resumoVagas' }).then(function (j) {
      at = Date.now();
      if (j && j.ok && j.resumos) { var g = {}; Object.keys(j.resumos).forEach(function (m) { var v = j.resumos[m]; g[m] = String((v && v[2]) || ''); }); GLOB = g; }
      else if (GLOB === null) GLOB = false;
    }).catch(function () { at = Date.now(); if (GLOB === null) GLOB = false; }).then(function () { pedido = null; roda(); });
  }
  function textoNome(tr) {
    var n = tr.querySelector('td[data-field="Val1"]'); if (!n) return '';
    return String(n.dataset.raw != null && n.dataset.raw !== '' ? n.dataset.raw : n.textContent).split('=')[0];
  }
  function matDaLinha(tr) {
    var txt = textoNome(tr), mm = /^\s*(\d+)\s*[·-]/.exec(txt); if (mm) return mm[1];
    var k = norm(txt.split(/\s[—–-]\s|\s\(/)[0]); if (!k) return '';
    try { if (typeof NOMES_OFICIAIS !== 'undefined' && NOMES_OFICIAIS[k]) return String(NOMES_OFICIAIS[k]); } catch (e) { }
    return '';
  }
  function aplicar() {
    var tds = document.querySelectorAll('#b1 td.cert-td, #b2 td.cert-td, #b3 td.cert-td');
    if (!tds.length) return;
    if (GLOB === null || Date.now() - at > RECARGA) carregar();
    if (!GLOB) return;
    Array.prototype.forEach.call(tds, function (td) {
      var box = td.querySelector('.cv-box'); if (!box || td.isContentEditable) return;
      var tr = td.closest('tr[data-row]'); if (!tr) return;
      var mat = matDaLinha(tr), lista = mat && GLOB[mat] ? GLOB[mat].split(',').filter(Boolean) : [];
      var atual = box.querySelectorAll('.cv-glob'), chave = lista.join(',');
      if (box.dataset.glob === chave && atual.length === lista.length) return;
      Array.prototype.forEach.call(atual, function (e) { e.remove(); });
      lista.forEach(function (rot) {
        var s = document.createElement('span'); s.className = 'badge-cert cv-glob'; s.textContent = rot;
        s.title = rot + ' (marcado na VAGAS MESTRE, sem data de validade)'; box.appendChild(s);
      });
      box.dataset.glob = chave;
    });
  }
  /* 07/12/2026 (Robson): coluna Certificacao mais larga, selos em 2 colunas (N1 BST / ART BTT-E ...) */
  var css = document.createElement('style');
  css.textContent = 'td.cert-td{min-width:215px}' +
    'td.cert-td .tech-cert-badges.cv-box{display:grid;grid-template-columns:repeat(2,max-content);gap:5px 6px;align-items:start}';
  document.head.appendChild(css);
  var ag = 0;
  function roda() { if (ag) return; ag = requestAnimationFrame(function () { ag = 0; try { aplicar(); } catch (e) { } }); }
  new MutationObserver(roda).observe(document.body, { childList: true, subtree: true });
  roda();
})();
