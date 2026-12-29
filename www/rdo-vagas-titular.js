/* rdo-vagas-titular.js (v1.28.0, 29/12/2026, Robson)
   Status de quem deixou de ser titular. Arquivo separado de propósito: o rdo-equipes.js é recopiado do Dropbox
   a cada 10 min (tools/espelho_front.py) e qualquer ajuste feito nele no GitHub seria apagado.

   1) Aba "Vagas": mostra a lista "deixou de ser titular" que o servidor já calcula (statusListar -> sugestoes)
      e que nenhuma tela mostrava. Cada linha tem o status sugerido e um botão "Aplicar". Nada é aplicado sozinho.
   2) Troca manual de status: o freio do EWAuth (feito contra laços automáticos) não segura mais um clique de
      pessoa, e o motivo real da recusa aparece na tela no lugar de "Não salvou (falha)".
   3) RDVagasStatus.perguntar(): usado pelo "Substituir técnico" para pedir o novo status de quem sai.
   4) Técnico que está num projeto (RDO do dia ou card dos Blocos 1/2/3): antes de mudar o status, a tela mostra onde ele está
      e só salva com "estou ciente e assumo a responsabilidade" marcado. A ciência fica gravada no motivo (o servidor guarda quem e quando).
   Para desligar tudo: remova a linha <script src="rdo-vagas-titular.js"> do dashboard-reuniao-diaria.html. */
(function () {
  'use strict';
  var CHAVE_SALVAR = 'indicarEquipes|statusSalvar';
  var MOTIVOS = {
    TENTE_MAIS_TARDE: 'o servidor está ocupado agora; tente de novo em alguns segundos',
    SEM_REDE: 'sem conexão com o servidor',
    RESPOSTA_INVALIDA: 'o servidor respondeu algo inesperado',
    ERRO_INTERNO: 'erro no servidor',
    SESSAO: 'sessão expirada; entre de novo no Painel'
  };
  var ult = { sug: [], tec: {}, opcoes: [], edita: false, em: 0 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function hoje() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2); }

  /* texto legível para uma recusa sem "error" (o servidor às vezes só manda o código em "motivo") */
  function explicar(r) {
    if (!r || r.ok === true || r.error || r.motivo === 'NEGADO') return r;
    r.error = MOTIVOS[r.motivo] || (r.motivo ? 'servidor: ' + r.motivo : 'o servidor não respondeu');
    return r;
  }

  function salvarStatus(mat, status, motivo) {
    delete window.EWAuth._bloq[CHAVE_SALVAR];   // clique de pessoa: um pedido por clique, o freio não se aplica
    return window.EWAuth.post({ action: 'indicarEquipes', modo: 'statusSalvar', mat: String(mat), status: status, motivo: motivo }).then(function (r) {
      explicar(r);
      if (!r || r.ok !== true) throw new Error(r && r.motivo === 'NEGADO' ? 'sem permissão para alterar status' : (r && r.error) || 'o servidor não respondeu');
      return r;
    });
  }

  /* embrulha o EWAuth.post uma vez: guarda a última lista e trata as trocas manuais de status */
  function embrulhar() {
    var A = window.EWAuth;
    if (!A || !A.post || A.post._rdvt) return !!(A && A.post && A.post._rdvt);
    var orig = A.post;
    var novo = function (corpo) {
      var modo = corpo && corpo.action === 'indicarEquipes' ? corpo.modo : '';
      if (modo === 'statusSalvar') delete A._bloq[CHAVE_SALVAR];
      return orig.apply(A, arguments).then(function (r) {
        if (modo === 'statusSalvar') { explicar(r); if (r && r.ok === true && ult.tec[String(corpo.mat)]) ult.tec[String(corpo.mat)].status = r.status || corpo.status; }
        if (modo === 'statusListar' && r && r.ok === true && Array.isArray(r.tecnicos)) guardar(r);
        return r;
      });
    };
    novo._rdvt = true;
    A.post = novo;
    return true;
  }

  function guardar(r) {
    var tec = {};
    r.tecnicos.forEach(function (t) { tec[String(t[0])] = { mat: String(t[0]), nome: String(t[1] || ''), status: String(t[4] || ''), aloc: String(t[8] || '') }; });
    ult = { sug: Array.isArray(r.sugestoes) ? r.sugestoes : [], tec: tec, opcoes: r.opcoes || [], edita: !!r.pode_editar, em: Date.now() };
    setTimeout(desenharAviso, 0);   // depois que o rdo-equipes.js redesenhar a tabela
  }

  /* ---------- 4) técnico em projeto: aviso + ciência antes de mudar o status ---------- */
  var G = function (n) { try { return (0, eval)(n); } catch (e) { return undefined; } };   // DATA é global da Reunião Diária (pode ser let)
  function palavras(v) {   // "58 - VICENTE PAULO — CE (backup)" -> ['VICENTE','PAULO']
    return norm(String(v || '').replace(/^\s*\d+\s*[·-]\s*/, '').split(/\s[—–-]\s|\s\(|=/)[0].replace(/\s*[—–-]\s*[A-Z]{2}\s*$/, '')).split(' ').filter(Boolean);
  }
  function mesmoTecnico(celula, t) {
    var mm = /^\s*(\d+)\s*[·-]/.exec(String(celula || ''));
    if (mm) return mm[1] === t.mat;
    var a = palavras(celula), b = palavras(t.nome);
    if (a.length < 2 || !b.length || a[0] !== b[0]) return false;   // nome de uma palavra só não basta
    return a.every(function (w) { return b.indexOf(w) >= 0; });
  }
  /* onde o técnico aparece hoje: cards da Reunião Diária (titular ou backup); a alocação do servidor ("No RDO") só entra se nenhum card for achado */
  function projetosDo(t, ignorar) {
    var L = [], D = G('DATA'), ig = norm(ignorar || '');
    try {
      (D.parques || []).forEach(function (p) {
        if (!p || p.Placeholder || (ig && norm(p.NomeParque) === ig)) return;
        var nm = String(p.NomeParque || p.ParkID || '').trim(), bl = String(p.Bloco || '').replace('b', 'Bloco ');
        var tit = (D.equipe || []).some(function (r) { return r.ParkID === p.ParkID && mesmoTecnico(r.Val1, t); });
        var bkp = !tit && (D.aprovados || []).some(function (r) { return r.ParkID === p.ParkID && !r.Placeholder && mesmoTecnico(r.Nome, t); });
        if (tit || bkp) L.push({ nome: nm, onde: bl + (tit ? ' · titular' : ' · backup'), b1: p.Bloco === 'b1' });
      });
    } catch (e) { }
    if (!L.length && t.aloc) L.push({ nome: t.aloc, onde: 'segundo o servidor', b1: /Bloco 1/i.test(t.aloc) });
    return L;
  }
  /* status que combina com o lugar onde ele está: não precisa de aviso */
  function statusEsperado(L) { return L.some(function (x) { return x.b1; }) ? 'Ativo' : 'Aguardando convocação'; }

  var CSS_RISCO = '#rdvtRisco{position:fixed;inset:0;z-index:100001;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center}' +
    '#rdvtRisco .bx{background:#fff;color:#1E2B38;max-width:480px;width:92%;border-radius:10px;padding:16px 18px;box-shadow:0 12px 32px rgba(0,0,0,.35);font:13.5px/1.45 "Open Sans",sans-serif}' +
    '#rdvtRisco h3{margin:0 0 8px;color:#b42318;font-size:16px}#rdvtRisco ul{margin:6px 0 10px;padding-left:18px}#rdvtRisco li{margin:2px 0}' +
    '#rdvtRisco label{display:flex;gap:8px;align-items:flex-start;margin:10px 0;font-weight:600;cursor:pointer}#rdvtRisco input{margin-top:3px}' +
    '#rdvtRisco .bt{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}#rdvtRisco button{font:600 13px sans-serif;padding:7px 14px;border-radius:6px;cursor:pointer;border:1px solid #94a3b8;background:#fff;color:#1E2B38}' +
    '#rdvtRisco button.ok{background:#b42318;border-color:#b42318;color:#fff}#rdvtRisco button.ok:disabled{opacity:.45;cursor:default}';

  /* resolve com o texto a juntar no motivo ('' = sem risco) ou null se a pessoa desistir */
  function confirmarRisco(t, novo, ignorar) {
    var L = projetosDo(t, ignorar);
    if (!L.length || novo === t.status || novo === statusEsperado(L)) return Promise.resolve('');
    if (!document.getElementById('rdvtCssR')) { var st = document.createElement('style'); st.id = 'rdvtCssR'; st.textContent = CSS_RISCO; document.head.appendChild(st); }
    return new Promise(function (fim) {
      var ov = document.createElement('div'); ov.id = 'rdvtRisco';
      ov.innerHTML = '<div class="bx" role="dialog" aria-modal="true"><h3>⚠ ' + esc(t.nome) + ' está em projeto</h3>' +
        '<div>Hoje ele aparece em:</div><ul>' + L.map(function (x) { return '<li><b>' + esc(x.nome) + '</b> (' + esc(x.onde) + ')</li>'; }).join('') + '</ul>' +
        '<div>Você vai mudar o status de <b>"' + esc(t.status) + '"</b> para <b>"' + esc(novo) + '"</b>. O card e a escala <b>não</b> mudam sozinhos: ele continua no projeto até alguém substituí-lo.</div>' +
        '<label><input type="checkbox"> Estou ciente de que ele está nesse projeto e assumo a responsabilidade por esta mudança.</label>' +
        '<div class="bt"><button type="button" class="cn">Cancelar</button><button type="button" class="ok" disabled>Mudar mesmo assim</button></div></div>';
      document.body.appendChild(ov);
      var ck = ov.querySelector('input'), ok = ov.querySelector('.ok');
      function sair(v) { ov.remove(); document.removeEventListener('keydown', esc_); fim(v); }
      function esc_(e) { if (e.key === 'Escape') sair(null); }
      document.addEventListener('keydown', esc_);
      ck.onchange = function () { ok.disabled = !ck.checked; };
      ov.querySelector('.cn').onclick = function () { sair(null); };
      ov.onclick = function (e) { if (e.target === ov) sair(null); };
      ok.onclick = function () { if (ck.checked) sair(' [ciente: estava em ' + L.map(function (x) { return x.nome; }).join(', ') + ']'); };
      ck.focus();
    });
  }
  function juntarMotivo(m, extra) { m = String(m || '').replace(/\s*\[ciente: [^\]]*\]\s*$/, ''); if (!extra) return m; extra = extra.slice(0, 200); return (m.slice(0, 200 - extra.length) + extra).trim(); }   // se passar de 200, corta o motivo e nunca a ciência

  /* tabela do Vagas (rdo-equipes.js): segura a troca de status antes do salvamento quando ele está em projeto */
  var passe = false;
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (passe || !el || !el.matches || !el.matches('#vagas select[data-k="s"][data-vm]')) return;
    var mat = el.getAttribute('data-vm'), t = ult.tec[mat]; if (!t) return;
    var novo = el.value, L = projetosDo(t);
    if (!L.length || novo === t.status || novo === statusEsperado(L)) return;
    e.stopPropagation();          // o salvamento do rdo-equipes.js só roda depois da ciência
    el.value = t.status;
    confirmarRisco(t, novo).then(function (extra) {
      if (extra === null) return;   // desistiu: fica como estava
      var row = el.closest('tr'), inp = row && row.querySelector('input[data-k="m"]');
      el.value = novo; if (inp) inp.value = juntarMotivo(inp.value, extra);
      passe = true; try { el.dispatchEvent(new Event('change', { bubbles: true })); } finally { passe = false; }
    });
  }, true);

  /* ---------- 1) aviso na aba Vagas ---------- */
  var CSS = '#rdvtAviso{margin:0 0 10px;border:1px solid #f0b429;background:#fff8e6;border-radius:8px;padding:8px 12px;font-size:13px;color:#1E2B38}' +
    '#rdvtAviso summary{cursor:pointer;font-weight:700}#rdvtAviso p{margin:6px 0;color:#5b6573}' +
    '#rdvtAviso table{width:100%;border-collapse:collapse;margin-top:6px}#rdvtAviso td,#rdvtAviso th{padding:4px 6px;border-bottom:1px solid #f3dfa8;text-align:left;vertical-align:middle}' +
    '#rdvtAviso th{font-size:11px;text-transform:uppercase;color:#7a6a3a}#rdvtAviso select,#rdvtAviso input{font-size:12.5px;padding:3px 5px;max-width:100%}' +
    '#rdvtAviso button{font:600 12px sans-serif;padding:4px 10px;border-radius:6px;border:1px solid #1d6f42;background:#1d6f42;color:#fff;cursor:pointer}#rdvtAviso button:disabled{opacity:.6;cursor:default}' +
    '#rdvtAviso .rdvt-err{color:#b42318;font-weight:600}#rdvtAviso .rdvt-ok{color:#1d6f42;font-weight:600}#rdvtAviso .rdvt-rdo{color:#b42318;font-size:11.5px}' +
    '.rdvt-ask{margin-top:10px;padding:10px;border:1px solid #f0b429;background:#fff8e6;border-radius:8px;text-align:left}.rdvt-ask select,.rdvt-ask input{width:100%;margin:4px 0 6px;padding:6px;font-size:13px;box-sizing:border-box}';
  function css() { if (document.getElementById('rdvtCss')) return; var s = document.createElement('style'); s.id = 'rdvtCss'; s.textContent = CSS; document.head.appendChild(s); }

  function opcoesHtml(lista, sel) { return lista.map(function (o) { return '<option' + (o === sel ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join(''); }

  function pendentes() {   // só o que ainda vale: o status de hoje continua igual ao que o servidor viu
    return ult.sug.filter(function (s) { var t = ult.tec[String(s.mat)]; return t && (!s.de || t.status === s.de) && t.status !== s.para; });
  }

  function desenharAviso() {
    var pg = document.getElementById('vagas'), res = pg && pg.querySelector('#rdoeqVRes');
    if (!res) return;
    var box = document.getElementById('rdvtAviso'), L = pendentes();
    if (!L.length) { if (box) box.remove(); return; }
    css();
    var aberto = box ? box.open : false;
    if (!box) { box = document.createElement('details'); box.id = 'rdvtAviso'; res.parentNode.insertBefore(box, res); }
    var ops = ult.opcoes.filter(function (o) { return o !== 'Desligado'; });   // Desligado apaga a linha da VAGAS: só pela tabela, com confirmação
    var h = '<summary>⚠ ' + L.length + ' técnico' + (L.length > 1 ? 's deixaram' : ' deixou') + ' de ser titular e continua' + (L.length > 1 ? 'm' : '') + ' com o status antigo</summary>' +
      '<p>O sistema põe o titular de projeto em "Aguardando convocação", mas não muda o status quando ele sai do projeto. Confira cada um e aplique o status certo. Nada muda sem o clique em "Aplicar".</p>' +
      '<table><thead><tr><th>Mat.</th><th>Técnico</th><th>Status hoje</th><th>Novo status</th><th>Motivo</th><th></th></tr></thead><tbody>';
    L.forEach(function (s) {
      var t = ult.tec[String(s.mat)], m = String(s.mat);
      h += '<tr data-rdvt="' + esc(m) + '"><td>' + esc(m) + '</td><td>' + esc(t.nome) + (function () { var P = projetosDo(t); return P.length ? '<div class="rdvt-rdo">Ainda aparece em: ' + esc(P.map(function (x) { return x.nome + ' (' + x.onde + ')'; }).join('; ')) + '</div>' : ''; })() + '</td><td>' + esc(t.status) + '</td>' +
        (ult.edita
          ? '<td><select data-k="s">' + opcoesHtml(ops, s.para) + '</select></td><td><input data-k="m" maxlength="200" value="' + esc('Deixou de ser titular (conferido em ' + hoje() + ')') + '"></td><td><button type="button" data-ap="' + esc(m) + '">Aplicar</button><div data-msg></div></td>'
          : '<td>' + esc(s.para) + '</td><td>' + esc(s.motivo || '') + '</td><td><small>Somente consulta</small></td>') + '</tr>';
    });
    box.innerHTML = h + '</tbody></table>';
    box.open = aberto;
    box.onclick = function (e) {
      var b = e.target.closest ? e.target.closest('button[data-ap]') : null; if (!b) return;
      var tr = b.closest('tr'), msg = tr.querySelector('[data-msg]'), mat = b.getAttribute('data-ap');
      var st = tr.querySelector('select').value, mo = tr.querySelector('input').value;
      var t = ult.tec[mat]; b.disabled = true;
      confirmarRisco(t, st).then(function (extra) {
        if (extra === null) { b.disabled = false; return; }
        msg.className = ''; msg.textContent = 'Salvando…';
        return salvarStatus(mat, st, juntarMotivo(mo, extra)).then(aplicado);
      }).catch(function (er) { b.disabled = false; msg.className = 'rdvt-err'; msg.textContent = 'Não salvou: ' + er.message; });
      function aplicado(r) {
        msg.className = 'rdvt-ok'; msg.textContent = 'Salvo ✓';
        if (ult.tec[mat]) ult.tec[mat].status = r.status || st;
        var vt = document.querySelector('.rdoeq-vtab');
        setTimeout(function () { if (vt) vt.click(); else desenharAviso(); }, 900);   // recarrega a tabela e o aviso
      }
    };
  }

  /* ---------- 3) pergunta para o "Substituir técnico" ---------- */
  var SUGERE = { 'Indisponibilidade do técnico': 'Indisponível', 'Convocado para outro Projeto Extreme': '', 'Desligamento': '' };
  function acharTecnico(nome) {
    var n = norm(String(nome || '').replace(/^\s*\d+\s*[·-]\s*/, '').split(/\s[—–-]\s|\s\(/)[0]), mm = /^\s*(\d+)\s*[·-]/.exec(String(nome || ''));
    if (mm && ult.tec[mm[1]]) return ult.tec[mm[1]];
    var achados = Object.keys(ult.tec).map(function (k) { return ult.tec[k]; }).filter(function (t) { return norm(t.nome) === n; });
    if (achados.length === 1) return achados[0];
    var parc = Object.keys(ult.tec).map(function (k) { return ult.tec[k]; }).filter(function (t) { var a = norm(t.nome); return n && (a.indexOf(n) === 0 || n.indexOf(a) === 0); });
    return parc.length === 1 ? parc[0] : null;   // homônimo ou nome curto demais: não adivinha
  }
  function carregarLista() {
    if (Object.keys(ult.tec).length && Date.now() - ult.em < 120000) return Promise.resolve();   // lista com até 2 min serve
    return window.EWAuth.post({ action: 'indicarEquipes', modo: 'statusListar' }).then(function () { });
  }

  /* el: onde desenhar; nome: quem saiu (texto do card); motivo: um dos motivos do Substituir; projeto: nome do parque */
  function perguntar(el, nome, motivo, projeto) {
    if (!el || !window.EWAuth || !window.EWAuth.post) return;
    css();
    var div = document.createElement('div'); div.className = 'rdvt-ask'; div.textContent = 'Conferindo o status de quem saiu…'; el.appendChild(div);
    div.addEventListener('click', function (e) { e.stopPropagation(); });   // a janela do Substituir fecha com qualquer clique nela
    carregarLista().then(function () {
      var t = acharTecnico(nome);
      if (!t) { div.innerHTML = '<b>Status de quem saiu</b><p>Não achei ' + esc(nome) + ' na lista de técnicos (nome repetido ou diferente). Ajuste o status dele na aba Vagas.</p>'; return; }
      if (!ult.edita) { div.innerHTML = '<b>Status de ' + esc(t.nome) + ':</b> ' + esc(t.status) + '. Seu perfil não altera status; avise quem cuida da aba Vagas.'; return; }
      if (motivo === 'Desligamento') { div.innerHTML = '<b>' + esc(t.nome) + ' (mat. ' + esc(t.mat) + ')</b><p>Desligamento: marque "Desligado" na aba Vagas. Lá o portal pede confirmação, porque a linha dele é apagada da planilha VAGAS.</p>'; return; }
      var sug = SUGERE[motivo] || t.status, ops = ult.opcoes.filter(function (o) { return o !== 'Desligado'; });
      div.innerHTML = '<b>' + esc(t.nome) + ' (mat. ' + esc(t.mat) + ') está como "' + esc(t.status) + '".</b><p style="margin:4px 0">Qual o status dele agora?' + (motivo === 'Convocado para outro Projeto Extreme' ? ' Se ele já está em outro projeto, deixe como está.' : '') + '</p>' +
        '<select>' + opcoesHtml(ops, sug) + '</select><input maxlength="200" value="' + esc(motivo + (projeto ? ' (saiu de ' + projeto + ' em ' + hoje() + ')' : '')) + '">' +
        '<button type="button" class="rds-btn okb">Salvar status</button><div data-msg style="margin-top:4px"></div>';
      var b = div.querySelector('button'), msg = div.querySelector('[data-msg]');
      b.onclick = function () {
        var st = div.querySelector('select').value;
        if (st === t.status) { msg.textContent = 'Status mantido: ' + st + '.'; return; }
        b.disabled = true;
        confirmarRisco(t, st, projeto).then(function (extra) {   // o projeto de onde ele acabou de sair não conta
          if (extra === null) { b.disabled = false; return; }
          msg.style.color = ''; msg.textContent = 'Salvando…';
          return salvarStatus(t.mat, st, juntarMotivo(div.querySelector('input').value, extra)).then(function (r) {
            t.status = r.status || st; msg.style.color = '#1d6f42'; msg.textContent = 'Salvo ✓ ' + t.nome + ' agora está como "' + t.status + '".';
          });
        }).catch(function (er) { b.disabled = false; msg.style.color = '#b42318'; msg.textContent = 'Não salvou: ' + er.message + '. Dá para ajustar na aba Vagas.'; });
      };
    }).catch(function () { div.innerHTML = 'Não consegui conferir o status agora. Ajuste na aba Vagas.'; });
  }

  window.RDVagasStatus = { perguntar: perguntar, projetos: projetosDo, versao: 2 };

  /* o EWAuth pode chegar depois: tenta por até 15 s */
  var n = 0; (function tentar() { if (embrulhar() || ++n > 30) return; setTimeout(tentar, 500); })();
})();
