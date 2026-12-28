/* Acesso Extreme Wind — cliente do backend de login (Apps Script).
 * Um único lugar com a URL do backend. O token fica em sessionStorage (some ao fechar o navegador) ou, só se a pessoa
 * marcar "Manter conectado", em localStorage (vale os dias definidos no servidor; Sair apaga). */
(function () {
  var URL_BACKEND = 'https://script.google.com/macros/s/AKfycbxRBVgyZWN74VcswYUfMTfEXQEdz91Y0WFXfrZqFXeprtpjSugzVJ0dMbrNrd_JCTgjiw/exec';
  /* 28/12/2026: implantacao exclusiva do Mob/Desmob (so as acoes mob* vao para ela; protege o dashboard de deploys de outras frentes) */
  var URL_MOB = 'https://script.google.com/macros/s/AKfycbzj8uRAmDy80HNc7KJQcRRsakHfudCZayX26hlA13eV4Fhg8hpxB44Q8whtYIGjQGpdnA/exec';
  function urlPara(c) { return (URL_MOB && /^mob/.test(String((c && c.action) || ''))) ? URL_MOB : URL_BACKEND; }   // URL do aplicativo da Web (termina em /exec)
  var K_TOK = 'ew_tok', K_INFO = 'ew_info';
  /* Fila de chamadas (28/12/2026): no maximo 4 chamadas ao backend ao mesmo tempo (compartilhada entre os quadros da mesma aba). O Apps Script recusa rajadas (dezenas de chamadas simultaneas) e a recusa chega ao navegador como erro de rede. */
  var FILA = (function () { try { var T = window.top; if (!T.__ewq) T.__ewq = { n: 0, f: [] }; return T.__ewq; } catch (e) { return window.__ewq || (window.__ewq = { n: 0, f: [] }); } })();
  function naFila(fn) {
    return new Promise(function (ok, er) {
      function fim() { FILA.n--; var x = FILA.f.shift(); if (x) x(); }
      function ir() { FILA.n++; var p; try { p = fn(); } catch (e) { p = Promise.reject(e); } p.then(function (v) { fim(); ok(v); }, function (e) { fim(); er(e); }); }
      if (FILA.n < 4) ir(); else FILA.f.push(ir);
    });
  }

  function lerSS(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function gravarSS(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function apagarSS(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  function lerLS(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravarLS(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function apagarLS(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function ler(k) { var v = lerSS(k); return v !== null ? v : lerLS(k); }

  var EWAuth = {
    url: URL_BACKEND,
    configurado: function () { return /^https:\/\/script\.google\.com\//.test(URL_BACKEND); },
    token: function () { return ler(K_TOK); },
    info: function () { try { return JSON.parse(ler(K_INFO) || 'null'); } catch (e) { return null; } },
    guardar: function (r, lembrar) {
      if (r && r.ok && r.token) {
        EWAuth.limpar();
        var g = lembrar === true && r.lembrado === true ? gravarLS : gravarSS;   // só vai para localStorage se o servidor confirmou
        g(K_TOK, r.token); g(K_INFO, JSON.stringify({ perfil: r.perfil, nome: r.nome || '', funcao: r.funcao || '' }));
      }
      return r;
    },
    limpar: function () { apagarSS(K_TOK); apagarSS(K_INFO); apagarLS(K_TOK); apagarLS(K_INFO); },
    /* chamada crua (sem token). text/plain evita o "preflight" que o Apps Script não aceita */
    raw: function (corpo) {
      if (!EWAuth.configurado()) return Promise.resolve({ ok: false, motivo: 'NAO_CONFIGURADO' });
      /* o Apps Script as vezes recusa a chamada na hora (sem resposta); tenta de novo ate 4x antes de dar SEM_REDE */
      var corpoTxt = JSON.stringify(corpo);
      function tentar(n) {
        return naFila(function () { return fetch(urlPara(corpo), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: corpoTxt, redirect: 'follow' }).then(function (r) { return r.text(); }); })
          .then(function (t) { try { return JSON.parse(t); } catch (e) { return { ok: false, motivo: 'RESPOSTA_INVALIDA' }; } })
          .catch(function () {
            if (n < 7) return new Promise(function (ok) { setTimeout(ok, Math.min(1000 + n * 1500, 6000) + Math.floor(Math.random() * 1500)); }).then(function () { return tentar(n + 1); });
            return { ok: false, motivo: 'SEM_REDE' };
          });
      }
      return tentar(1);
    },
    /* chamada autenticada: junta o token e trata sessão vencida */
    /* Freio contra laço de repetição (14/12/2026): se a MESMA ação (action+modo) falhar por NEGADO / TENTE_MAIS_TARDE / sem rede / erro do servidor,
       não chama o servidor de novo por um tempo (negado: 5 min; demais: 8 s dobrando até 10 min). Sucesso zera. Vale para todos os painéis que usam EWAuth. */
    post: function (corpo) {
      var c = {}; for (var k in corpo) c[k] = corpo[k];
      var chave = String(corpo.action || '') + '|' + String(corpo.modo || '');
      var b = EWAuth._bloq[chave];
      if (b && Date.now() < b.ate) return Promise.resolve({ ok: false, motivo: b.m, freio: true });
      c.token = EWAuth.token();
      return EWAuth.raw(c).then(function (r) {
        if (r && r.motivo === 'SESSAO') { EWAuth.limpar(); EWAuth.aoPerderSessao(); return r; }
        var m = r && r.motivo;
        if (r && r.ok === true) { delete EWAuth._bloq[chave]; }
        else if (m === 'NEGADO' || m === 'TENTE_MAIS_TARDE' || m === 'SEM_REDE' || m === 'RESPOSTA_INVALIDA' || m === 'ERRO_INTERNO') {
          var n = (b ? b.n : 0) + 1, base = m === 'NEGADO' ? 300000 : 8000;
          EWAuth._bloq[chave] = { n: n, m: m, ate: Date.now() + Math.min(base * Math.pow(2, n - 1), 600000) };
        }
        return r;
      });
    },
    _bloq: {},
    aoPerderSessao: function () {
      try { if (window.top !== window) { window.top.postMessage({ ew: 'sessao-perdida' }, '*'); return; } } catch (e) {}
      if (!/index\.html$|\/$/.test(location.pathname)) location.href = 'index.html';
      else location.reload();
    },
    login: function (m, s, lembrar) { return EWAuth.raw({ action: 'login', matricula: m, senha: s, lembrar: lembrar === true }).then(function (r) { return EWAuth.guardar(r, lembrar === true); }); },
    ativar: function (d) { d.action = 'ativar'; return EWAuth.raw(d).then(EWAuth.guardar); },
    entrarConvite: function (cod) { return EWAuth.raw({ action: 'loginConvite', codigo: cod }).then(EWAuth.guardar); },
    /* Login único, caminho de volta (21/12/2026): código de uso único que o Portal Administrativo entrega (ver portalEntrada abaixo) */
    entrarPortal: function (cod) {   /* fica guardada no navegador (12 h renovando), igual ao Painel -> Portal */
      return EWAuth.raw({ action: 'sessaoPortal', codigo: cod }).then(function (r) { return EWAuth.guardar(r, true); });
    },
    pedirRecuperacao: function (m) { return EWAuth.raw({ action: 'recuperarPedir', matricula: m }); },
    confirmarRecuperacao: function (d) { d.action = 'recuperarConfirmar'; return EWAuth.raw(d); },
    validar: function () {
      if (!EWAuth.token()) return Promise.resolve(null);
      return EWAuth.post({ action: 'sessao' }).then(function (r) { return r && r.ok ? r : null; });
    },
    sair: function () {
      var t = EWAuth.token(); EWAuth.limpar();
      return t ? EWAuth.raw({ action: 'sair', token: t }) : Promise.resolve({ ok: true });
    }
  };
  window.EWAuth = EWAuth;

  /* Login único, caminho de volta (21/12/2026): o Portal Administrativo abre o Painel com #ewPortal=CODIGO.
     O código vale uma vez só e por 2 minutos; sai da barra de endereço na hora (não fica no histórico).
     Quem diz a matrícula é o servidor (o do Painel troca o código no do Portal), nunca o navegador. */
  (function portalEntrada() {
    var m = /(?:^#|&)ewPortal=([A-Za-z0-9]{40})(?:&|$)/.exec(location.hash || '');
    if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    // Quem chegou pelo Portal não pode ver a sessão de outra pessoa que ficou aberta neste navegador:
    // encerra a antiga antes da troca. Se a troca falhar, aparece o login com o motivo, nunca o Painel alheio.
    var antigo = EWAuth.token();
    if (antigo) { EWAuth.limpar(); EWAuth.raw({ action: 'sair', token: antigo }).catch(function () {}); }
    var MSG = {
      PENDENTE: 'Sua conta do Painel ainda não foi ativada. Faça o primeiro acesso aqui (matrícula, CPF e nascimento) uma vez; depois o Portal abre o Painel direto.',
      SEM_CONTA_PAINEL: 'Sua matrícula não tem conta no Painel Geral. Procure o administrador do Painel.',
      INATIVO: 'Sua conta do Painel Geral está inativa. Procure o administrador do Painel.',
      CODIGO_INVALIDO: 'O link do Portal venceu ou já foi usado. Volte ao Portal e clique em Painel Geral de novo.'
    };
    function avisar(t, ok) {
      function por() { var el = document.getElementById('ewL_m'); if (!el) return false; el.className = 'm ' + (ok ? 'ok' : 'er'); el.textContent = t; return true; }
      if (!por()) document.addEventListener('DOMContentLoaded', por);
    }
    avisar('Entrando com o login do Portal Administrativo…', true);
    EWAuth.entrarPortal(m[1]).then(function (r) {
      if (r && r.ok && r.token) { location.reload(); return; }
      avisar(MSG[r && r.motivo] || 'Não consegui entrar pelo Portal agora. Entre com matrícula e senha do Painel.', false);
    }, function () {
      avisar('Não consegui entrar pelo Portal agora. Entre com matrícula e senha do Painel.', false);
    });
  })();
})();

/* Crachá do usuário logado na barra superior do Painel Geral (matrícula · nome · função · perfil).
 * Só age na página que tem #themeToggleBtn e #ewSair (o index); nas demais não faz nada. Usa textContent (sem innerHTML). */
(function () {
  function montar() {
    var ref = document.getElementById('themeToggleBtn');
    if (!ref || !document.getElementById('ewSair') || document.getElementById('ewQuem')) return;
    var b = document.createElement('div');
    b.id = 'ewQuem'; b.className = 'badge'; b.style.cssText = 'display:none;margin-right:8px;max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    ref.parentNode.insertBefore(b, ref);
    function mostrar(d) {
      if (!d) return;
      var p = [];
      if (d.matricula && !/^(VISITA|SERVICO)/.test(String(d.matricula))) p.push(String(d.matricula));
      if (d.nome) p.push(String(d.nome));
      if (d.funcao) p.push(String(d.funcao));
      if (d.perfil) p.push(String(d.perfil));
      if (!p.length) return;
      b.textContent = '\uD83D\uDC64 ' + p.join(' \u00B7 '); b.title = p.join(' \u00B7 '); b.style.display = '';
    }
    mostrar(EWAuth.info());                       // imediato, com o que o login já guardou
    function buscar() {
      if (!EWAuth.token()) { b.style.display = 'none'; return; }
      EWAuth.post({ action: 'sessao' }).then(function (r) { if (r && r.ok) mostrar({ matricula: r.matricula, nome: r.nome || (EWAuth.info() || {}).nome, funcao: r.funcao || (EWAuth.info() || {}).funcao, perfil: r.perfil }); });
    }
    buscar();
    document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#ewL_go,#ewA_go,#ewV_go')) setTimeout(buscar, 2500); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
