# -*- coding: utf-8 -*-
"""
sync_diario_bordo.py -- espelha os eventos de Mob/Desmob do portal (logistica) no Diario de Bordo (Dropbox).
ETAPA 1 (esta versao): so INSPECIONA o Diario e conta os eventos do portal que seriam espelhados. NAO grava nada.
O log do repositorio e PUBLICO: so contagens e estrutura; nunca nome, matricula ou valor de pessoa.
Variaveis: DROPBOX_APP_KEY/SECRET/REFRESH_TOKEN, DROPBOX_WRITE_REFRESH_TOKEN, PORTAL_STATUS_URL, PORTAL_STATUS_KEY, DRY_RUN (padrao true), DESDE (aaaa-mm-dd).
"""
import base64
import datetime
import io
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import zipfile

NS = "5005317713"
CAMINHO = "CONTROLE DAS EQUIPES GERAL/Diário de Bordo (Extreme Wind).xlsx"
ABA = "DADOS"


def log(m):
    print(m, flush=True)


def _post(url, headers, data=None, timeout=120):
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read(), dict(r.headers)
    except urllib.error.HTTPError as e:
        try:
            c = e.read().decode("utf-8", "replace")[:300]
        except Exception:
            c = ""
        raise RuntimeError("Dropbox HTTP %s em %s: %s" % (e.code, url.split("/2/")[-1], c))


def token():
    k, s = os.environ.get("DROPBOX_APP_KEY", ""), os.environ.get("DROPBOX_APP_SECRET", "")
    rt = os.environ.get("DROPBOX_WRITE_REFRESH_TOKEN", "") or os.environ.get("DROPBOX_REFRESH_TOKEN", "")
    if not (k and s and rt):
        raise RuntimeError("Faltam segredos do Dropbox.")
    b = base64.b64encode(("%s:%s" % (k, s)).encode()).decode()
    r, _ = _post("https://api.dropbox.com/oauth2/token", {"Authorization": "Basic " + b, "Content-Type": "application/x-www-form-urlencoded"},
                 urllib.parse.urlencode({"grant_type": "refresh_token", "refresh_token": rt}).encode())
    return json.loads(r.decode())["access_token"]


def baixar(tok):
    arg = json.dumps({"path": "ns:%s/%s" % (NS, CAMINHO)}, ensure_ascii=True)
    dados, h = _post("https://content.dropboxapi.com/2/files/download", {"Authorization": "Bearer " + tok, "Dropbox-API-Arg": arg}, None, 180)
    res = json.loads({k.lower(): v for k, v in h.items()}["dropbox-api-result"])
    return dados, res["rev"], res.get("server_modified", "")


def _portal(extra, timeout=90):
    url, chave = os.environ.get("PORTAL_STATUS_URL", ""), os.environ.get("PORTAL_STATUS_KEY", "")
    if not (url and chave):
        raise RuntimeError("Faltam PORTAL_STATUS_URL e/ou PORTAL_STATUS_KEY.")
    corpo = {"action": "indicarEquipes", "chave": chave, "modo": "diarioMob"}
    corpo.update(extra)
    req = urllib.request.Request(url, data=json.dumps(corpo).encode(), headers={"Content-Type": "text/plain"}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def ler_eventos():
    d = _portal({"op": "ler", "desde": os.environ.get("DESDE", "2026-12-26")})
    if not d.get("ok"):
        raise RuntimeError("Portal recusou (%s)." % str(d.get("error") or d.get("motivo") or d.get("ok"))[:40])
    return d.get("eventos", []), d.get("total", 0)


# ------------------------------------------------------------ xlsx (leitura)
def _strings(z):
    if "xl/sharedStrings.xml" not in z.namelist():
        return []
    ss = z.read("xl/sharedStrings.xml").decode("utf-8")
    return ["".join(re.findall(r"<t[^>]*>(.*?)</t>", s, flags=re.S)).replace("&amp;", "&") for s in re.findall(r"<si>(.*?)</si>", ss, flags=re.S)]


def achar_aba(z):
    wb = z.read("xl/workbook.xml").decode("utf-8")
    rels = z.read("xl/_rels/workbook.xml.rels").decode("utf-8")
    for nm, rid in re.findall(r'<sheet [^>]*?name="([^"]*)"[^>]*?r:id="([^"]*)"', wb):
        if nm.strip().upper() == ABA:
            m = re.search(r'<Relationship [^>]*?Id="%s"[^>]*?Target="([^"]*)"' % rid, rels) or re.search(r'<Relationship [^>]*?Target="([^"]*)"[^>]*?Id="%s"' % rid, rels)
            return "xl/" + m.group(1).lstrip("/").replace("xl/", "")
    raise RuntimeError("Aba DADOS nao encontrada.")


def _celulas(x, T):
    out = {}
    for m in re.finditer(r'<c r="([A-Z]+)(\d+)"([^>]*?)(?:/>|>(.*?)</c>)', x, flags=re.S):
        v = re.search(r"<v>(.*?)</v>", m.group(4) or "", flags=re.S)
        if not v:
            continue
        out[(m.group(1), int(m.group(2)))] = T[int(v.group(1))] if 't="s"' in m.group(3) else v.group(1)
    return out


def _iso(v):
    try:
        if re.fullmatch(r"\d+(\.\d+)?", str(v).strip()):
            return (datetime.date(1899, 12, 30) + datetime.timedelta(days=int(float(v)))).isoformat()
    except Exception:
        pass
    return ""


def inspecionar(dados):
    z = zipfile.ZipFile(io.BytesIO(dados))
    T = _strings(z)
    caminho = achar_aba(z)
    x = z.read(caminho).decode("utf-8")
    cel = _celulas(x, T)
    cab = {c: str(v).strip() for (c, r), v in cel.items() if r == 2 and len(c) <= 2}
    mats = sorted(r for (c, r), v in cel.items() if c == "A" and r > 2 and re.fullmatch(r"\d{1,5}(\.0)?", str(v).strip()))
    ult = mats[-1] if mats else 0
    log("[diario] arquivo %d bytes; aba DADOS: %d linha(s) com matricula; ultima linha de dados: %d; ultima linha da aba: %s" % (
        len(dados), len(mats), ult, max([int(n) for n in re.findall(r'<row\b[^>]*?\br="(\d+)"', x)] or [0])))
    log("[diario] cabecalhos A..P: %s" % json.dumps({c: cab[c] for c in sorted(cab, key=lambda k: (len(k), k)) if len(c) == 1 and c <= "P"}, ensure_ascii=False))
    mrow = re.search(r'<row\b[^>]*?\br="%d"[^>]*>' % ult, x) if ult else None
    log("[diario] tag da ultima linha: %s" % (mrow.group(0) if mrow else "-"))
    desc = []
    for c in "ABCDEFGHIJKLMNOP":
        m = re.search(r'<c r="%s%d"([^>]*?)(?:/>|>(.*?)</c>)' % (c, ult), x, flags=re.S) if ult else None
        if not m:
            desc.append("%s:-" % c)
            continue
        at, b = m.group(1), m.group(2) or ""
        tp = re.search(r't="(\w+)"', at)
        st = re.search(r's="(\d+)"', at)
        desc.append("%s:%s/s%s%s" % (c, tp.group(1) if tp else "n", st.group(1) if st else "-", "/FORMULA" if "<f" in b else ""))
    log("[diario] colunas da ultima linha (tipo/estilo): %s" % " ".join(desc))
    forms = {}
    for m in re.finditer(r'<c r="([A-Z]+)(\d+)"[^>]*?>(.*?)</c>', x, flags=re.S):
        if int(m.group(2)) > 2 and "<f" in m.group(3):
            forms[m.group(1)] = forms.get(m.group(1), 0) + 1
    log("[diario] formulas por coluna (linhas>2): %s" % json.dumps(forms, sort_keys=True))
    datas = [_iso(v) for (c, r), v in cel.items() if c == "D" and r > 2]
    datas = sorted(d for d in datas if d)
    log("[diario] coluna D (DATA): %d data(s), de %s ate %s" % (len(datas), datas[0] if datas else "-", datas[-1] if datas else "-"))
    flags = {t: bool(re.search("<" + t + r"\b", x)) for t in ("tableParts", "mergeCells", "conditionalFormatting", "dataValidations", "autoFilter", "legacyDrawing", "drawing")}
    log("[diario] recursos da aba: %s; calcChain: %s" % (json.dumps(flags), "xl/calcChain.xml" in z.namelist()))
    dim = re.search(r'<dimension ref="([^"]+)"', x)
    log("[diario] dimension: %s" % (dim.group(1) if dim else "-"))
    return {str(v).strip().replace(".0", "") for (c, r), v in cel.items() if c == "A" and r > 2}


def main():
    try:
        tok = token()
        dados, rev, quando = baixar(tok)
        conhecidas = inspecionar(dados)
        try:
            evs, total = ler_eventos()
            por_tipo = {}
            for e in evs:
                por_tipo[e.get("tipo", "?")] = por_tipo.get(e.get("tipo", "?"), 0) + 1
            log("[portal] elegiveis: %d (devolvidos %d); por tipo: %s" % (total, len(evs), json.dumps(por_tipo)))
            log("[portal] sem nome: %d; matricula ja existente no Diario: %d; sem chegada: %d" % (
                sum(1 for e in evs if not e.get("nome")), sum(1 for e in evs if str(e.get("mat")) in conhecidas), sum(1 for e in evs if not e.get("chegada"))))
        except Exception as e:  # noqa: BLE001
            log("[portal] AVISO: %s" % str(e)[:200])
        log("Etapa 1: nada foi gravado.")
        return 0
    except Exception as e:  # noqa: BLE001
        log("[ERRO] %s" % str(e)[:300])
        return 1


if __name__ == "__main__":
    sys.exit(main())
