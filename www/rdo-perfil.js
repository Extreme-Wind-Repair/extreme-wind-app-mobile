/* rdo-perfil.js — 11/12/2026 (Robson)
 * Colore a caixa do nome do tecnico na Reuniao Diaria conforme o PERFIL da VAGAS MESTRE:
 *   LIDER            -> verde escuro (cabeca de equipe no parque)
 *   AJUDANTE SENIOR  -> verde claro  (em avaliacao/treinamento para virar lider)
 *   demais           -> como estava
 * Fonte: modo "perfis" do portal (coluna PERFIL, por matricula). Nomes: celulas .nome-curto ("MAT - NOME - UF") e
 * nomes do cronograma (.rdc .nm[data-mat]). Arquivo proprio: nao e sobrescrito pelo espelho do Dropbox.
 */
(function () {
  'use strict';
  var PERF = null, pend = false, tm = null, B1 = {};
  var COD = { 'LIDER': 'L', 'AJUDANTE SENIOR': 'S', 'AJUDANTE SENIOR (NOVO)': 'N', 'AJUDANTE (NOVO)': 'A' };

  function css() {
    if (document.getElementById('rdoPerfilCss')) return;
    var s = document.createElement('style'); s.id = 'rdoPerfilCss';
    s.textContent =
      '.nome-curto[data-perfil="L"]{background:#146c2e !important;color:#fff !important;font-weight:700}' +
      '.nome-curto[data-perfil="S"]{background:#a5d6a7 !important;color:#12361a !important;font-weight:700}' +
      '.nome-curto[data-perfil="N"]{background:#a5d6a7 !important;color:#12361a !important;font-weight:700;outline:2px dashed #146c2e;outline-offset:-2px}' +
      '.rdc .nm[data-perfil="N"]{background:#a5d6a7;color:#12361a;outline:2px dashed #146c2e;outline-offset:-2px}' +
      '.nome-curto[data-perfil="A"]{outline:2px dashed #5E6B7A;outline-offset:-2px}' +
      '.rdc .nm[data-perfil="A"]{outline:2px dashed #5E6B7A;outline-offset:-2px}' +
      '.rdc .nm[data-perfil]{padding:1px 8px;border-radius:6px;font-weight:700}' +
      '.rdc .nm[data-perfil="L"]{background:#146c2e;color:#fff}' +
      '.rdc .nm[data-perfil="S"]{background:#a5d6a7;color:#12361a}';
    document.head.appendChild(s);
  }

  function marca(el, mat) {
    var p = PERF && mat ? COD[PERF[String(mat)]] : '';
    if (p && B1[String(mat)]) { if (p === 'N') p = 'S'; else if (p === 'A') p = ''; }
    if (p) { if (el.getAttribute('data-perfil') !== p) el.setAttribute('data-perfil', p); if (p === 'N') el.title = 'Ajudante Sênior (Novo)'; if (p === 'A') el.title = 'Ajudante (Novo)'; }
    else if (el.hasAttribute('data-perfil')) el.removeAttribute('data-perfil');
  }

  function aplicar() {
    if (!PERF) return;
    B1 = {}; document.querySelectorAll('[data-parkid^="b1"] .nome-curto').forEach(function (td) { var q = /^\s*(\d{1,5})\s*-/.exec(td.textContent || ''); if (q) B1[q[1]] = 1; });
    document.querySelectorAll('.nome-curto').forEach(function (td) {
      var m = /^\s*(\d{1,5})\s*-/.exec(td.textContent || ''); marca(td, m && m[1]);
    });
    document.querySelectorAll('.rdc .nm[data-mat]').forEach(function (e) { marca(e, e.getAttribute('data-mat')); });
  }

  function agenda() { clearTimeout(tm); tm = setTimeout(aplicar, 250); }

  function carregar() {
    if (PERF || pend) return;
    var A = window.EWAuth;
    if (!A || !A.post) { setTimeout(carregar, 1500); return; }
    pend = true;
    A.post({ action: 'indicarEquipes', modo: 'perfis' }).then(function (j) {
      if (j && j.ok && j.perfis) { PERF = j.perfis; var FORCA = ['404', '418', '422', '423']; FORCA.forEach(function (m) { var p = String(PERF[m] || '').toUpperCase(); if (!p || p.indexOf('CONVOCA') >= 0) PERF[m] = 'AJUDANTE SENIOR (NOVO)'; });
      ['224','103','122','133','134','136','147','157','177','183','232','237','238','262','289','297','320','370','384','386'].forEach(function (m) { var p = String(PERF[m] || '').toUpperCase(); if (!p || p.indexOf('CONVOCA') >= 0) PERF[m] = 'AJUDANTE (NOVO)'; });
      aplicar(); }
    }).catch(function () { }).then(function () { pend = false; if (!PERF) setTimeout(carregar, 60000); });
  }

  function iniciar() {
    css();
    new MutationObserver(agenda).observe(document.body, { childList: true, subtree: true });
    carregar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
