/* rdo-tecnico-card.js — 19/12/2026 (Robson)
 * Aba Vagas: clicar no nome do tecnico abre um card com a ficha basica
 * (matricula, perfil, status, nivel IRATA, UF, alocacao, certificacoes com validade e telefone).
 * Fontes (ja existentes no portal): EWAuth.post indicarEquipes -> contatos, certValidades.
 * Arquivo proprio: nao e sobrescrito pelo espelho do Dropbox. Somente leitura, nada e gravado.
 */
(function () {
  'use strict';
  var CT = null, CE = null, pend = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var st = document.createElement('style');
  st.textContent = '.rdoeq-vt tbody td:nth-child(2){cursor:pointer}.rdoeq-vt tbody td:nth-child(2):hover{text-decoration:underline;text-underline-offset:3px}' +
    '#rtcOv{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px}' +
    '#rtcBox{background:var(--panel,#16222e);color:var(--text,#e8eef4);border:1px solid var(--line,#2b3b4b);border-radius:12px;width:min(460px,100%);max-height:90vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.5);font-size:14px}' +
    '#rtcBox .rtc-h{background:linear-gradient(135deg,#055384,#016596,#2F6E9C);color:#fff;padding:14px 16px;border-radius:12px 12px 0 0;display:flex;justify-content:space-between;gap:10px;align-items:flex-start}' +
    '#rtcBox .rtc-n{font-weight:800;font-size:16px;letter-spacing:.01em;text-transform:uppercase}#rtcBox .rtc-m{font-size:12px;opacity:.85;margin-top:2px}' +
    '#rtcBox .rtc-x{background:none;border:0;color:#fff;font-size:22px;line-height:1;cursor:pointer;padding:0 4px}' +
    '#rtcBox .rtc-b{padding:14px 16px}#rtcBox .rtc-g{display:grid;grid-template-columns:110px 1fr;gap:7px 10px}' +
    '#rtcBox .rtc-k{color:var(--muted,#8fa3b5);font-size:11.5px;text-transform:uppercase;letter-spacing:.03em;padding-top:2px}' +
    '#rtcBox a{color:#9CC7E8}#rtcBox .rtc-c{display:flex;flex-wrap:wrap;gap:6px}' +
    '#rtcBox .rtc-p{border-radius:6px;padding:2px 8px;font-size:12px;font-weight:700;border:1px solid}' +
    '#rtcBox .ok{color:#2fbf71;border-color:#2fbf71}#rtcBox .av{color:#e6a817;border-color:#e6a817}#rtcBox .vc{color:#ef5350;border-color:#ef5350}#rtcBox .nd{color:var(--muted,#8fa3b5);border-color:var(--line,#2b3b4b)}' +
    '#rtcBox .rtc-s{margin:12px 0 6px;font-weight:700;font-size:12px;text-transform:uppercase;color:#9CC7E8;letter-spacing:.03em}';
  document.head.appendChild(st);

  function fone(d) {
    d = String(d || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return d;
  }
  function dmy(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function carregar() {
    if (pend) return pend;
    var A = window.EWAuth;
    if (!A || !A.post) return Promise.resolve();
    pend = Promise.all([
      A.post({ action: 'indicarEquipes', modo: 'contatos' }).catch(function () { return null; }),
      A.post({ action: 'indicarEquipes', modo: 'certValidades' }).catch(function () { return null; })
    ]).then(function (r) {
      var m = {};
      if (r[0] && r[0].ok && Array.isArray(r[0].contatos)) r[0].contatos.forEach(function (x) { m[String(x[0])] = x[2]; });
      CT = m; CE = (r[1] && r[1].ok && r[1].certs) || {};
      if (!Object.keys(m).length && !Object.keys(CE).length) { pend = null; CT = null; CE = null; }
    }).catch(function () { pend = null; });
    return pend;
  }
  function cert(rot, d) {
    if (!d) return '<span class="rtc-p nd" title="Sem data na planilha da Segurança">' + rot + ' —</span>';
    var dias = Math.floor((new Date(d + 'T12:00:00') - new Date()) / 864e5);
    var c = dias < 0 ? 'vc' : dias <= 30 ? 'av' : 'ok';
    return '<span class="rtc-p ' + c + '" title="' + (dias < 0 ? 'Vencido' : 'Válido') + ' até ' + dmy(d) + '">' + rot + ' ' + dmy(d) + '</span>';
  }
  function fechar() { var o = document.getElementById('rtcOv'); if (o) o.remove(); document.removeEventListener('keydown', esc27); }
  function esc27(e) { if (e.key === 'Escape') fechar(); }
  function abrir(tr) {
    var mat = tr.getAttribute('data-vr'), td = tr.children;
    var nomeTd = td[1], sm = nomeTd.querySelector('small');
    var nome = nomeTd.textContent.replace(sm ? sm.textContent : '', '').trim();
    var ufn = sm ? sm.textContent.trim() : '', uf = ufn.split('/')[0] || '', niv = ufn.split('/')[1] || '';
    function cel(i) { var c = td[i]; if (!c) return ''; var f = c.querySelector('select,input'); return (f ? f.value : c.textContent).trim(); }
    var perfil = cel(2), status = cel(3), motivo = cel(4), aloc = cel(5);
    var perfisVis = (window.EWAuth && EWAuth.info && (EWAuth.info() || {}).perfil) || '';
    var verFone = perfisVis !== 'VISITANTE';
    fechar();
    var ov = document.createElement('div'); ov.id = 'rtcOv';
    ov.innerHTML = '<div id="rtcBox" role="dialog" aria-modal="true"><div class="rtc-h"><div><div class="rtc-n">' + esc(nome) + '</div><div class="rtc-m">Matrícula ' + esc(mat) + '</div></div><button class="rtc-x" type="button" aria-label="Fechar">×</button></div><div class="rtc-b" id="rtcB">Carregando…</div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('.rtc-x')) fechar(); });
    document.addEventListener('keydown', esc27);
    carregar().then(function () {
      var b = document.getElementById('rtcB'); if (!b) return;
      var ce = (CE && CE[mat]) || null, tel = CT && CT[mat];
      var h = '<div class="rtc-g">';
      h += '<div class="rtc-k">Perfil</div><div>' + esc(perfil || '—') + '</div>';
      h += '<div class="rtc-k">Status</div><div>' + esc(status || '—') + (motivo ? ' <small style="color:var(--muted,#8fa3b5)">· ' + esc(motivo) + '</small>' : '') + '</div>';
      h += '<div class="rtc-k">Nível IRATA</div><div>' + esc(niv || '—') + '</div>';
      h += '<div class="rtc-k">Estado (UF)</div><div>' + esc(uf || '—') + '</div>';
      h += '<div class="rtc-k">No RDO</div><div>' + esc(aloc || '—') + '</div>';
      if (verFone) {
        var d = String(tel || '').replace(/\D/g, '');
        h += '<div class="rtc-k">Telefone</div><div>' + (d ? '<a href="tel:+55' + d.replace(/^55(?=\d{10,11}$)/, '') + '">' + esc(fone(d)) + '</a> · <a target="_blank" rel="noopener" href="https://wa.me/55' + d.replace(/^55(?=\d{10,11}$)/, '') + '">WhatsApp</a>' : '—') + '</div>';
      }
      h += '</div><div class="rtc-s">Certificações</div><div class="rtc-c">';
      if (CE === null) h += '<span class="rtc-p nd">indisponível</span>';
      else h += cert('BST', ce && ce.bst) + cert('ART', ce && ce.art) + cert('CORDAS', ce && ce.cordas) + cert('ASO', ce && ce.aso) + cert('LOTO', ce && ce.loto);
      h += '</div>';
      b.innerHTML = h;
    });
  }
  document.addEventListener('click', function (e) {
    var td = e.target.closest && e.target.closest('.rdoeq-vt tbody td:nth-child(2)');
    if (!td) return;
    var tr = td.parentElement;
    if (tr && tr.getAttribute('data-vr')) abrir(tr);
  });
})();
