/* rdo-troca-equipes.js - 16/12/2026 (Robson): trocar tecnico entre equipes do MESMO projeto (Bloco 1) so no card.
 * Troca Val1 (nome) + MobData (data de mobilizacao) entre duas linhas de RD_Equipe via apiPost updateCell, com desfazer se algo falhar.
 * Nao mexe em Gantt, dashboard nem Status. Perfis: ADMIN, EDITOR, SERVICO. */
(function () {
  'use strict';
  if (window.__rdoTrocaEq) return; window.__rdoTrocaEq = true;
  var G = function (n) { try { return (0, eval)(n); } catch (e) { return undefined; } };
  var OK = ['ADMIN', 'EDITOR', 'SERVICO'], ov = null;
  function permitido() { try { var i = (typeof EWAuth === 'object' && EWAuth && EWAuth.info) ? EWAuth.info() : null; return !!(i && OK.indexOf(String(i.perfil)) >= 0); } catch (e) { return false; } }
  function base(n) { return String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s*[-\u2013\u2014]?\s*EQ\.?\s*\d+\s*$/, '').replace(/\s+/g, ' ').trim(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function irmas(p) { var D = G('DATA'); var b = base(p.NomeParque); return ((D && D.parques) || []).filter(function (q) { return q && q.Bloco === 'b1' && !q.Placeholder && q.ParkID !== p.ParkID && base(q.NomeParque) === b; }); }
  function linhas(id) { var D = G('DATA'); return ((D && D.equipe) || []).filter(function (e) { return e.ParkID === id; }).sort(function (a, b) { return a.Ordem - b.Ordem; }); }
  function tecs(id) { return linhas(id).filter(function (r) { return String(r.Val1 || '').trim(); }); }
  function parque(id) { var D = G('DATA'); return ((D && D.parques) || []).filter(function (q) { return q.ParkID === id; })[0]; }
  function css() { if (document.getElementById('rteCss')) return; var s = document.createElement('style'); s.id = 'rteCss'; s.textContent = '.rte-btn{display:inline-flex;align-items:center;gap:6px;margin:6px 0 0 8px;padding:5px 10px;border:1px solid #016596;border-radius:8px;background:#fff;color:#016596;font:700 11px Montserrat,Arial,sans-serif;cursor:pointer}.rte-btn:hover{background:#E1EEF6}#rteOv{position:fixed;inset:0;background:rgba(3,69,111,.45);z-index:99999;display:none;align-items:center;justify-content:center}#rteBx{background:#fff;border-radius:12px;padding:20px;width:min(460px,92vw);font:13px "Open Sans",Arial,sans-serif;color:#1E2B38}#rteBx h3{margin:0 0 12px;font:800 15px Montserrat,Arial,sans-serif;color:#03456F}#rteBx label{display:block;margin:10px 0 4px;font:700 11px Montserrat,Arial,sans-serif;color:#016596;text-transform:uppercase}#rteBx select{width:100%;padding:7px;border:1px solid #9CC7E8;border-radius:8px}#rteBx .rte-a{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}#rteBx button{padding:8px 14px;border-radius:8px;border:0;font:700 12px Montserrat,Arial,sans-serif;cursor:pointer}#rteBx .ok{background:#016596;color:#fff}#rteBx .cn{background:#E1EEF6;color:#03456F}#rteBx .ms{margin-top:10px;font-size:12px;color:#5E6B7A}'; document.head.appendChild(s); }
  function fechar() { if (ov) ov.style.display = 'none'; }
  function abrir(html) { css(); if (!ov) { ov = document.createElement('div'); ov.id = 'rteOv'; ov.innerHTML = '<div id="rteBx"></div>'; ov.addEventListener('mousedown', function (e) { if (e.target === ov) fechar(); }); document.body.appendChild(ov); } ov.firstChild.innerHTML = html; ov.style.display = 'flex'; return ov.firstChild; }
  function opts(arr, f) { return arr.map(function (x, i) { return '<option value="' + i + '">' + esc(f(x)) + '</option>'; }).join(''); }
  function setar(r, campo, valor) { return Promise.resolve(G('apiPost')({ action: 'updateCell', sheet: 'RD_Equipe', row: r._row, field: campo, value: valor })).then(function (resp) { if (resp && resp.ok === false) throw new Error(resp.error || 'o servidor recusou'); r[campo] = valor; }); }
  function trocar(rA, rB, msg) {
    var fa = { Val1: rA.Val1 || '', MobData: rA.MobData || '' }, fb = { Val1: rB.Val1 || '', MobData: rB.MobData || '' }, feitos = [];
    var passos = [[rA, 'Val1', fb.Val1, fa.Val1], [rA, 'MobData', fb.MobData, fa.MobData], [rB, 'Val1', fa.Val1, fb.Val1], [rB, 'MobData', fa.MobData, fb.MobData]];
    return passos.reduce(function (pr, s) { return pr.then(function () { return setar(s[0], s[1], s[2]).then(function () { feitos.push(s); }); }); }, Promise.resolve()).catch(function (e) {
      msg.textContent = 'Falhou (' + e.message + '). Desfazendo...';
      return feitos.reverse().reduce(function (pr, s) { return pr.then(function () { return setar(s[0], s[1], s[3]); }); }, Promise.resolve()).then(function () { throw new Error('Nada foi alterado: ' + e.message); });
    });
  }
  function dialogo(p) {
    var ir = irmas(p), meus = tecs(p.ParkID);
    if (!ir.length || !meus.length) { var b0 = abrir('<h3>Trocar entre equipes</h3><p>Sem tecnico nesta equipe ou sem outra equipe do mesmo projeto no Bloco 1.</p><div class="rte-a"><button class="cn">Fechar</button></div>'); b0.querySelector('.cn').onclick = fechar; return; }
    var bx = abrir('<h3>Trocar tecnico entre equipes</h3><label>Tecnico de ' + esc(p.NomeParque) + ' que sai</label><select id="rteA">' + opts(meus, function (r) { return r.Val1; }) + '</select><label>Equipe de destino</label><select id="rteE">' + opts(ir, function (q) { return q.NomeParque; }) + '</select><label>Tecnico da outra equipe que vem para ca</label><select id="rteB"></select><div class="ms" id="rteM">Os dois trocam de equipe (nome e data de mobilizacao). Nada mais muda.</div><div class="rte-a"><button class="cn">Cancelar</button><button class="ok">Trocar</button></div>');
    var sA = bx.querySelector('#rteA'), sE = bx.querySelector('#rteE'), sB = bx.querySelector('#rteB'), ms = bx.querySelector('#rteM'), ok = bx.querySelector('.ok'), alvo = [];
    function carregaB() { alvo = tecs(ir[sE.selectedIndex].ParkID); sB.innerHTML = alvo.length ? opts(alvo, function (r) { return r.Val1; }) : '<option>(equipe sem tecnico)</option>'; ok.disabled = !alvo.length; }
    sE.onchange = carregaB; carregaB();
    bx.querySelector('.cn').onclick = fechar;
    ok.onclick = function () {
      var rA = meus[sA.selectedIndex], rB = alvo[sB.selectedIndex]; if (!rA || !rB) return;
      ok.disabled = true; ms.textContent = 'Trocando...';
      trocar(rA, rB, ms).then(function () { fechar(); try { var rb = G('renderBlock'); if (typeof rb === 'function') rb('b1'); } catch (e) { } }).catch(function (e) { ms.textContent = e.message; ok.disabled = false; });
    };
  }
  function varrer() {
    if (!permitido()) return;
    css();
    Array.prototype.forEach.call(document.querySelectorAll('#b1 .panel[data-parkid]'), function (pn) {
      if (pn.querySelector('.rte-btn')) return;
      var p = parque(pn.getAttribute('data-parkid')); if (!p || !irmas(p).length) return;
      var host = pn.querySelector('.panel-head .park-info') || pn.querySelector('.panel-head'); if (!host) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'rte-btn'; b.textContent = '\u21C4 Trocar entre equipes'; b.title = 'Trocar um tecnico com a outra equipe do mesmo projeto';
      b.onclick = function (ev) { ev.stopPropagation(); dialogo(p); };
      host.appendChild(b);
    });
  }
  function iniciar() {
    var n = 0, t = setInterval(function () { var c = document.getElementById('b1'); if (c && G('DATA') && window.EWAuth) { clearInterval(t); varrer(); new MutationObserver(function () { clearTimeout(window.__rteT); window.__rteT = setTimeout(varrer, 300); }).observe(c, { childList: true, subtree: true }); } else if (++n > 90) clearInterval(t); }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
