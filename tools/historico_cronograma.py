#!/usr/bin/env python3
"""Histórico de cronogramas (Blocos 2/3): lê a fila do receptor, gera 1 PDF por evento e grava no Dropbox.
Env: HIST_URL, HIST_KEY_LEITURA, DROPBOX_APP_KEY/SECRET, DROPBOX_WRITE_REFRESH_TOKEN (ou DROPBOX_REFRESH_TOKEN). Log só com contagens."""
import os, sys, json, re, datetime, urllib.request, urllib.parse, urllib.error, base64, io
NS = "2024164339"
PASTA = "17 - SITE E APP (DASHBOARDS)/Histórico Cronograma de Mobilizações"
ROT = ["Aprovação Data Life / Prevent (Tdoc)", "Abertura no sistema do cliente", "Documentação técnico / veículo",
       "E-mail / Solicitação de análise", "Aprovação do cliente", "Agendamento da integração",
       "Mobilização (Almox., Frotas, Log.)", "Liberado para integração"]

def log(m): print(m, flush=True)
def http(url, hdr=None, dados=None, t=120):
    rq = urllib.request.Request(url, data=dados, headers=hdr or {})
    with urllib.request.urlopen(rq, timeout=t) as r: return r.read()
def token():
    k, s = os.environ["DROPBOX_APP_KEY"], os.environ["DROPBOX_APP_SECRET"]
    rt = os.environ.get("DROPBOX_WRITE_REFRESH_TOKEN") or os.environ["DROPBOX_REFRESH_TOKEN"]
    b = base64.b64encode(("%s:%s" % (k, s)).encode()).decode()
    r = http("https://api.dropbox.com/oauth2/token", {"Authorization": "Basic " + b},
             urllib.parse.urlencode({"grant_type": "refresh_token", "refresh_token": rt}).encode())
    return json.loads(r)["access_token"]
def subir(tok, caminho, dados):
    arg = json.dumps({"path": "ns:%s/%s" % (NS, caminho), "mode": "add", "autorename": True, "mute": True}, ensure_ascii=True)
    http("https://content.dropboxapi.com/2/files/upload", {"Authorization": "Bearer " + tok, "Dropbox-API-Arg": arg,
         "Content-Type": "application/octet-stream"}, dados, 240)
def link_pdf(tok, caminho):
    """Link publico de DOWNLOAD (dl=1) do PDF, para quem nao tem login no Dropbox. Se falhar, devolve '' (o PDF continua valendo)."""
    path = "ns:%s/%s" % (NS, caminho)
    hdr = {"Authorization": "Bearer " + tok, "Content-Type": "application/json"}
    def chamar(ep, corpo):
        return json.loads(http("https://api.dropboxapi.com/2/sharing/" + ep, hdr, json.dumps(corpo, ensure_ascii=True).encode(), 60))
    try:
        try:
            u = chamar("create_shared_link_with_settings", {"path": path, "settings": {"requested_visibility": "public", "audience": "public", "access": "viewer"}})["url"]
        except urllib.error.HTTPError as e:
            corpo = e.read().decode("utf-8", "ignore")
            if "shared_link_already_exists" not in corpo: raise RuntimeError(corpo[:200])
            ls = chamar("list_shared_links", {"path": path, "direct_only": True}).get("links", [])
            if not ls: raise RuntimeError("link existente nao encontrado")
            u = ls[0]["url"]
        return re.sub(r"([?&])dl=0", r"\1dl=1", u) if "dl=" in u else u + ("&" if "?" in u else "?") + "dl=1"
    except Exception as e:
        log("[AVISO] sem link de download (%s)" % str(e)[:160]); return ""

def br(iso):
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", str(iso or ""))
    return "%s/%s/%s" % (m.group(3), m.group(2), m.group(1)) if m else ("sem data" if iso == "sd" else (str(iso) if iso else "—"))
def dd(a, b):
    try: return (datetime.date.fromisoformat(b[:10]) - datetime.date.fromisoformat(a[:10])).days
    except Exception: return None
def baixar_pdf(tok, caminho):
    arg = json.dumps({"path": "ns:%s/%s" % (NS, caminho)}, ensure_ascii=True)
    return http("https://content.dropboxapi.com/2/files/download", {"Authorization": "Bearer " + tok, "Dropbox-API-Arg": arg}, b"", 240)
def link_drive(url, ch, ev_id, nome, dados):
    """07/12/2026: copia do PDF no Drive da conta (via receptor), link publico de download. Se falhar, devolve ''."""
    try:
        corpo = json.dumps({"chave": ch, "acao": "pdfdrive", "id": ev_id, "nome": nome, "b64": base64.b64encode(dados).decode()}).encode()
        r = json.loads(http(url, {"Content-Type": "text/plain;charset=utf-8"}, corpo, 240))
        if r.get("ok") and r.get("link"): return r["link"]
        log("[AVISO] Drive recusou (%s)" % str(r.get("error"))[:60])
    except Exception as e:
        log("[AVISO] sem link do Drive (%s)" % str(e)[:120])
    return ""
def seguro(n): return re.sub(r'[\\/:*?"<>|]+', "-", str(n or "projeto")).strip()[:80] or "projeto"

def pdf(ev, www="www"):
    """Renderiza o proprio card do portal (mesmo codigo dos Blocos 2/3) com os dados do evento e o relogio congelado no dia do evento."""
    import threading, http.server, functools, socketserver, datetime as DT
    from playwright.sync_api import sync_playwright
    d = ev["dados"]; park = dict(d.get("park", {})); origem = d.get("origem") or park.get("Bloco") or "b2"
    park["Bloco"] = origem
    pid = park.get("ParkID")
    DATA = {"parques": [park], "equipe": d.get("equipe", []), "aprovados": d.get("aprovados", []), "notas": [], "tecnicos": [],
            "relatorios": [], "atividades": [], "classificacao": []}
    quando = (ev.get("quando") or "").replace("Z", "+00:00")
    try: t0 = DT.datetime.fromisoformat(quando)
    except Exception: t0 = DT.datetime.now(DT.timezone.utc)
    H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=www)
    H.log_message = lambda *a, **k: None
    srv = socketserver.TCPServer(("127.0.0.1", 0), H); porta = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            ctx = b.new_context(viewport={"width": 1900, "height": 1200}, locale="pt-BR", timezone_id="America/Sao_Paulo")
            pg = ctx.new_page()
            pg.add_init_script("window.RDC_PDF=true;")
            pg.clock.install(time=t0)
            def rota(rt):
                if rt.request.method == "POST":
                    rt.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body='{"ok":true,"result":{"newRow":99}}')
                else:
                    rt.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps(DATA))
            def tudo(rt):
                u = rt.request.url
                if "script.google.com" in u or "script.googleusercontent.com" in u: return rota(rt)
                if u.startswith("http://127.0.0.1") or "fonts.googleapis.com" in u or "fonts.gstatic.com" in u: return rt.continue_()
                rt.fulfill(status=200, content_type="application/json", body="{}")  # nada mais sai do portal (planilhas, outros dashboards)
            pg.route("**/*", tudo)
            pg.goto("http://127.0.0.1:%d/dashboard-reuniao-diaria.html" % porta)
            pg.clock.run_for(3000); pg.wait_for_timeout(1500)
            pg.evaluate("(b)=>{const t=document.querySelector('[data-block=\"'+b+'\"]');if(t)t.click();}", origem); pg.wait_for_timeout(600)
            pg.evaluate("()=>{document.querySelectorAll('.rdc .rdc-card.min [data-a2=min]').forEach(b=>b.click());}"); pg.wait_for_timeout(600)
            pg.evaluate("()=>{[...document.querySelectorAll('.rdc button')].find(b=>/EXPANDIR TODOS/i.test(b.textContent))?.click();}"); pg.wait_for_timeout(700)
            pg.evaluate("()=>{document.querySelectorAll('.rdc .tgr').forEach(b=>b.click());}"); pg.wait_for_timeout(700)
            pg.evaluate("""()=>{const st=document.createElement('style');st.textContent='body *{visibility:hidden!important} .panel[data-parkid],.panel[data-parkid] *{visibility:visible!important} .panel[data-parkid]{position:absolute!important;left:0;top:0;width:1860px;margin:0!important} .panel-footer,.rdc .obs,.rdc .tools,.rdc button.tg:not(.tgr),.rdc button.sec,.rdc [data-a2=old],.rdc [data-a2=rec]{display:none!important} body{background:#fff!important}';document.head.appendChild(st);
              [...document.querySelectorAll('button')].find(b=>/Modo Diurno/.test(b.textContent))?.click();}""")
            pg.wait_for_timeout(500)
            h = pg.evaluate("()=>Math.ceil(document.querySelector('.panel[data-parkid]').getBoundingClientRect().height)")
            dados = pg.pdf(width="1900px", height="%dpx" % (h + 40), print_background=True, margin={"top": "10px", "bottom": "10px", "left": "10px", "right": "10px"})
            b.close()
    finally:
        srv.shutdown()
    return dados

def main():
    url, ch = os.environ.get("HIST_URL", ""), os.environ.get("HIST_KEY_LEITURA", "")
    if not (url and ch):
        log("Historico ainda nao configurado (sem HIST_URL/HIST_KEY_LEITURA): nada a fazer."); return 0
    j = json.loads(http(url + "?" + urllib.parse.urlencode({"chave": ch}), t=60))
    if not j.get("ok"): raise RuntimeError("receptor recusou: %s" % j.get("error"))
    pend = j.get("pendentes", []); log("Pendentes: %d" % len(pend))
    semlink = j.get("semlink", []); log("Sem link de download: %d" % len(semlink))
    if not pend and not semlink: return 0
    tok = token(); ok = 0
    for it in semlink:  # PDFs ja gravados antes que ainda nao tem link de download
        lk = link_pdf(tok, PASTA + "/" + it["arquivo"])
        if not lk:
            try: lk = link_drive(url, ch, it["id"], it["arquivo"], baixar_pdf(tok, PASTA + "/" + it["arquivo"]))
            except Exception as e: log("[AVISO] nao baixei o PDF para o Drive (%s)" % str(e)[:100])
            continue  # o receptor ja gravou o link
        if lk: http(url + "?" + urllib.parse.urlencode({"chave": ch, "acao": "link", "id": it["id"], "link": lk}), t=60)
    for ev in pend:
        data = (ev.get("quando") or "")[:10] or datetime.date.today().isoformat()
        nome = "%s - %s - %s.pdf" % (data, seguro(ev.get("nome")), "avancou p Bloco 1" if ev["evento"] == "avancar" else "excluido cancelado")
        dados_pdf = pdf(ev, os.environ.get("WWW_DIR", "www"))
        subir(tok, PASTA + "/" + nome, dados_pdf)
        lk = link_pdf(tok, PASTA + "/" + nome)
        http(url + "?" + urllib.parse.urlencode({"chave": ch, "acao": "feito", "id": ev["id"], "arquivo": nome, "link": lk}), t=60)
        if not lk: link_drive(url, ch, ev["id"], nome, dados_pdf)  # Dropbox sem permissao de link: cai para o Drive
        ok += 1
    log("PDFs gravados: %d de %d." % (ok, len(pend))); return 0

if __name__ == "__main__":
    try: sys.exit(main())
    except Exception as e: log("[ERRO] %s" % str(e)[:300]); sys.exit(1)
