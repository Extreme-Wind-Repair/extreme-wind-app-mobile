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
  var PERF = null, pend = false, pt = 0, ERR = '', tm = null, B1 = {};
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
      '.rdc .nm[data-perfil="S"]{background:#a5d6a7;color:#12361a}' +
      '.panel-head .park-info{zoom:1.2}' +
      '.rdop-vaga{display:block;margin:3px 0;padding:4px 10px;border-radius:8px;border:1px dashed #E87D0C;color:#E87D0C;font-style:italic;font-weight:700}.rdop-nm{display:block;margin:3px 0;padding:4px 10px;border-radius:8px;line-height:1.5}' +
      '.rdop-nm + br{display:none}' +
      '.rdop-nm[data-perfil]{font-weight:700}' +
      '.rdop-nm[data-perfil="L"]{background:#146c2e;color:#fff}' +
      '.rdop-nm[data-perfil="S"]{background:#a5d6a7;color:#12361a}' +
      '.rdop-nm[data-perfil="N"]{background:#a5d6a7;color:#12361a;outline:2px dashed #146c2e;outline-offset:-2px}' +
      '.rdop-nm[data-perfil="A"]{outline:2px dashed #5E6B7A;outline-offset:-2px}' +
      '.rdop-irata{display:inline-block;margin-left:3px;padding:0 6px;border-radius:8px;background:#E1EEF6;color:#055384;font:700 10px/16px Montserrat,Arial,sans-serif;vertical-align:middle}';
    document.head.appendChild(s);
  }

  function marca(el, mat) {
    var p = PERF && mat ? COD[PERF[String(mat)]] : '';
    if (p && B1[String(mat)]) { if (p === 'N') p = 'S'; else if (p === 'A') p = ''; }
    if (p) { if (el.getAttribute('data-perfil') !== p) el.setAttribute('data-perfil', p); if (p === 'N') el.title = 'Ajudante Sênior (Novo)'; if (p === 'A') el.title = 'Ajudante (Novo)'; }
    else if (el.hasAttribute('data-perfil')) el.removeAttribute('data-perfil');
  }

  var OPC = ['LIDER', 'AJUDANTE SENIOR', 'AJUDANTE', 'AJUDANTE (NOVO)', 'AJUDANTE SENIOR (NOVO)'];
  var ROT = { 'LIDER': 'Líder', 'AJUDANTE SENIOR': 'Ajudante Sênior', 'AJUDANTE': 'Ajudante', 'AJUDANTE (NOVO)': 'Ajudante (Novo)', 'AJUDANTE SENIOR (NOVO)': 'Ajudante Sênior (Novo)' };

  /* 11/12/2026: coluna "Perfil" na aba Vagas (editavel por quem pode alterar status). Grava no portal (perfilSalvar);
   * a automacao grava na VAGAS MESTRE. ADM e LIDER DE HUB nao sao editados aqui. */
  function colunaPerfil() {
    var tb = document.querySelector('table.rdoeq-vt');
    if (!tb) return; var hr = tb.querySelector('thead tr'); if (!hr) return; var ph0 = hr.querySelector('.rdop-th'); if (ph0) { if (PERF && ph0.getAttribute('data-ph')) { tb.querySelectorAll('.rdop-th,.rdop-td').forEach(function (e) { e.remove(); }); } else return; } if (!PERF) { var th0 = document.createElement('th'); th0.className = 'rdop-th'; th0.setAttribute('data-ph', '1'); th0.textContent = 'Perfil (carregando…' + (ERR ? ' erro: ' + ERR : '') + ')'; hr.insertBefore(th0, hr.children[2] || null); tb.querySelectorAll('tbody tr[data-vr]').forEach(function (tr) { var t0 = document.createElement('td'); t0.className = 'rdop-td'; t0.textContent = '…'; tr.insertBefore(t0, tr.children[2] || null); }); return; }
    var th = document.createElement('th'); th.className = 'rdop-th'; th.textContent = 'Perfil';
    hr.insertBefore(th, hr.children[2] || null);
    tb.querySelectorAll('tbody tr[data-vr]').forEach(function (tr) {
      var mat = tr.getAttribute('data-vr'), cur = String(PERF[mat] || '').toUpperCase(), td = document.createElement('td');
      td.className = 'rdop-td';
      var edit = !!tr.querySelector('select[data-k="s"]');
      if (edit && (!cur || OPC.indexOf(cur) >= 0 || /CONVOCA/.test(cur))) {
        var s = document.createElement('select'); s.className = 'rdoeq-sel';
        s.innerHTML = '<option value="">— definir —</option>' + OPC.map(function (o) { return '<option value="' + o + '">' + ROT[o] + '</option>'; }).join('');
        var prev = OPC.indexOf(cur) >= 0 ? cur : ''; s.value = prev;
        var msg = document.createElement('span'); msg.style.cssText = 'font-size:11px;margin-left:6px;opacity:.8';
        s.onchange = function () {
          var novo = s.value;
          if (!novo) { s.value = prev; return; }
          msg.textContent = 'Salvando…';
          window.EWAuth.post({ action: 'indicarEquipes', modo: 'perfilSalvar', mat: mat, valor: novo }).then(function (j) {
            if (!j || !j.ok) throw new Error((j && j.error) || 'falha');
            PERF[mat] = novo; prev = novo; msg.textContent = 'Salvo ✓'; aplicar();
          }).catch(function (e) { s.value = prev; msg.textContent = 'Erro: ' + (e && e.message || 'falha'); });
        };
        td.appendChild(s); td.appendChild(msg);
      } else td.textContent = ROT[cur] || cur || '—';
      tr.insertBefore(td, tr.children[2] || null);
    });
  }

  /* 11/12/2026: ao entrar no Bloco 1 da Reuniao Diaria, "(NOVO)" deixa de existir de forma permanente:
   * AJUDANTE (NOVO) -> AJUDANTE e AJUDANTE SENIOR (NOVO) -> AJUDANTE SENIOR (grava no portal; a automacao leva para a VAGAS MESTRE). */
  var ENV = {}, NEGADO = false, VOO = false;
  function baixaNovo() {
    if (NEGADO || VOO || !PERF) return;
    var itens = [];
    Object.keys(B1).forEach(function (m) {
      var p = String(PERF[m] || '').toUpperCase();
      if (ENV[m]) return;
      if (p === 'AJUDANTE (NOVO)') itens.push([m, 'AJUDANTE']);
      else if (p === 'AJUDANTE SENIOR (NOVO)') itens.push([m, 'AJUDANTE SENIOR']);
    });
    if (!itens.length || !window.EWAuth) return;
    VOO = true;
    window.EWAuth.post({ action: 'indicarEquipes', modo: 'perfilLote', itens: itens }).then(function (j) {
      if (j && j.ok) { itens.forEach(function (it) { PERF[it[0]] = it[1]; ENV[it[0]] = 1; }); }
      else NEGADO = true;
    }).catch(function () { NEGADO = true; }).then(function () { VOO = false; agenda(); });
  }

  /* 11/12/2026: cartao "Equipe" do bloco (nomes em texto corrido): marca o perfil e mostra o nivel IRATA (N1/N2/N3) ao lado da UF.
   * O nivel vem da celula de certificacoes da mesma linha da tabela do parque (ex.: "N1 + BST + ART"). */
  function cartaoEquipe() {
    document.querySelectorAll('.chip-value').forEach(function (cv) {
      if (!cv.querySelector('.ew-mob')) return;
      Array.prototype.slice.call(cv.childNodes).forEach(function (n) {
        if (n.nodeType !== 3) return;
        var q = /^\s*(\d{1,5})\s*-\s*\S/.exec(n.nodeValue || ''); if (!q) return;
        var nx = n.nextSibling, mob = null, g = 0;
        while (nx && g++ < 3) { if (nx.nodeType === 1 && nx.querySelector) { mob = nx.matches('.ew-mob-v') ? nx : nx.querySelector('.ew-mob-v'); if (mob) break; } nx = nx.nextSibling; }
        var sp = document.createElement('span'); sp.className = 'rdop-nm'; sp.setAttribute('data-mat', q[1]);
        if (mob) sp.setAttribute('data-row', mob.getAttribute('data-row'));
        sp.appendChild(document.createTextNode(n.nodeValue.replace(/^\s+/, '').replace(/\s+$/, '')));
        cv.replaceChild(sp, n);
      });
      var pn = cv.closest('.panel');
      cv.querySelectorAll('.rdop-nm').forEach(function (sp) {
        if (sp.querySelector('.rdop-irata') || !pn || !sp.getAttribute('data-row')) return;
        var cert = pn.querySelector('tr[data-row="' + sp.getAttribute('data-row') + '"] .cert-td');
        var lv = cert ? /\bN\s?([123])\b/i.exec(cert.getAttribute('data-raw') || '') : null;
        if (!lv) return;
        var b = document.createElement('span'); b.className = 'rdop-irata'; b.textContent = 'N' + lv[1]; b.title = 'IRATA nível ' + lv[1];
        sp.appendChild(document.createTextNode(' ')); sp.appendChild(b);
      });
    });
  }

  function aplicar() { try { colunaPerfil(); } catch (e) { ERR = 'col ' + (e && e.message); } try { document.querySelectorAll('.ew-equipe-chip .chip-value').forEach(function (cv) { Array.prototype.slice.call(cv.childNodes).forEach(function (n) { if (n.nodeType === 3 && /VAGA\s*-\s*AGUARDANDO/i.test(n.textContent)) { var s = document.createElement('span'); s.className = 'rdop-vaga'; s.textContent = 'Vaga — aguardando substituto'; cv.replaceChild(s, n); var q = s.nextSibling; while (q && q.nodeName === 'BR') { q.style.display = 'none'; q = q.nextSibling; } if (q && q.classList && q.classList.contains('ew-mob')) { q.style.display = 'none'; var b = q.nextSibling; if (b && b.nodeName === 'BR') b.style.display = 'none'; } } }); }); } catch (e) { } if (!PERF) return;
    B1 = {}; document.querySelectorAll('[data-parkid^="b1"] .nome-curto').forEach(function (td) { var q = /^\s*(\d{1,5})\s*-/.exec(td.textContent || ''); if (q) B1[q[1]] = 1; });
    try { baixaNovo(); } catch (e) { }
    document.querySelectorAll('.nome-curto').forEach(function (td) {
      var m = /^\s*(\d{1,5})\s*-/.exec(td.textContent || ''); marca(td, m && m[1]);
    });
    document.querySelectorAll('.rdc .nm[data-mat]').forEach(function (e) { marca(e, e.getAttribute('data-mat')); });
    try { cartaoEquipe(); } catch (e) { }
    document.querySelectorAll('.rdop-nm[data-mat]').forEach(function (e) { marca(e, e.getAttribute('data-mat')); });
  }

  function agenda() { if (!PERF) carregar(); clearTimeout(tm); tm = setTimeout(aplicar, 250); }

  function carregar() {
    if (PERF || (pend && Date.now() - pt < 8000)) return; if (!PERF) { try { var cc = JSON.parse(localStorage.getItem('ew_perf_v1') || 'null'); if (cc && cc.p) { PERF = cc.p; aplicar(); } } catch (e) { } }
    var A = window.EWAuth;
    if (!A || !A.post) { setTimeout(carregar, 1500); return; }
    pend = true; pt = Date.now(); A.post({ action: 'indicarEquipes', modo: 'perfis' }).then(function (j) {
      if (!(j && j.ok && j.perfis)) ERR = String((j && (j.error || j.erro)) || 'sem perfis').slice(0, 80); if (j && j.ok && j.perfis) { PERF = j.perfis; try { localStorage.setItem('ew_perf_v1', JSON.stringify({ p: j.perfis })); } catch (e) { }
        Object.keys(PERF).forEach(function (m) { if (String(PERF[m] || '').toUpperCase().indexOf('CONVOCA') >= 0) PERF[m] = 'AJUDANTE (NOVO)'; });
        aplicar(); }
    }).catch(function (e) { ERR = String((e && e.message) || e || 'falha').slice(0, 80); }).then(function () { pend = false; setTimeout(function () { pend = false; carregar(); }, PERF ? 120000 : 600000); });
  }

  function iniciar() { /* 11/12/2026: apagar o nome de um tecnico da equipe (Bloco 1) deixa a vaga marcada, em vez de sumir */ document.addEventListener('blur', function (e) { try { var td = e.target; if (!td || !td.matches || !td.matches('td.nome-curto[data-field="Val1"]') || !td.closest('#b1')) return; var prev = (td.dataset.raw || '').trim(); if (!td.textContent.trim() && prev && !/^VAGA/i.test(prev)) td.textContent = 'VAGA - AGUARDANDO SUBSTITUTO'; } catch (x) { } }, true);
    css();
    new MutationObserver(agenda).observe(document.body, { childList: true, subtree: true }); setInterval(function () { try { if (PERF) aplicar(); else agenda(); var bd = document.getElementById('rdopBadge'); if (!bd) { bd = document.createElement('div'); bd.id = 'rdopBadge'; bd.style.cssText = 'position:fixed;left:8px;bottom:4px;z-index:9999;font:10px Arial;opacity:.55;color:#9CC7E8;pointer-events:none'; document.body.appendChild(bd); } bd.textContent = 'perfil v-p · ' + (PERF ? Object.keys(PERF).length + ' perfis' : 'sem perfis' + (ERR ? ' (' + ERR + ')' : '')); } catch (e) { } }, 1000);
    carregar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
