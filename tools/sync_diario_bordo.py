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
    url, chave = (os.environ.get("PORTAL_MOB_URL") or "https://script.google.com/macros/s/AKfycbwx7cexptE0B861Ua0n6t2wQwn9PEgrM2bM2HBzzfdY8Hl0JP7G0KZ19lk2QGEL3xRA9w/exec"), os.environ.get("PORTAL_STATUS_KEY", "")
    if not (url and chave):
        raise RuntimeError("Faltam PORTAL_STATUS_URL e/ou PORTAL_STATUS_KEY.")
    corpo = {"action": "indicarEquipes", "chave": chave, "modo": "diarioMob"}
    corpo.update(extra)
    req = urllib.request.Request(url, data=json.dumps(corpo).encode(), headers={"Content-Type": "text/plain"}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def ler_eventos():
    d = _portal({"op": "ler", "desde": (os.environ.get("DESDE") or "2026-12-01")})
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
            iv = re.search(r"<is>(.*?)</is>", m.group(4) or "", flags=re.S)
            if iv:
                tv = "".join(re.findall(r"<t[^>]*>(.*?)</t>", iv.group(1), flags=re.S))
                out[(m.group(1), int(m.group(2)))] = tv.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"').replace("&amp;", "&")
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


def _norm(s):
    import unicodedata
    return unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().upper().strip()


def _letras(c):
    n = 0
    for ch in c:
        n = n * 26 + ord(ch) - 64
    return n


def inspecionar(dados):
    z = zipfile.ZipFile(io.BytesIO(dados))
    T = _strings(z)
    caminho = achar_aba(z)
    x = z.read(caminho).decode("utf-8")
    cel = _celulas(x, T)
    hdr = None
    for (c, r), v in sorted(cel.items(), key=lambda kv: (kv[0][1], _letras(kv[0][0]))):
        if r <= 12 and _norm(v) == "MAT":
            hdr = (c, r)
            break
    if not hdr:
        log("[diario] linha de cabecalho (MAT) nao encontrada nas 12 primeiras linhas")
        return set()
    cm, rh = hdr
    titulos = {c: str(v).strip() for (c, r), v in cel.items() if r == rh and _letras(c) <= 40}
    log("[diario] cabecalho na linha %d; coluna da matricula: %s" % (rh, cm))
    log("[diario] titulos: %s" % json.dumps({c: titulos[c] for c in sorted(titulos, key=_letras)}, ensure_ascii=False))
    mats = sorted(r for (c, r), v in cel.items() if c == cm and r > rh and re.fullmatch(r"\d{1,5}(\.0)?", str(v).strip()))
    ult = mats[-1] if mats else 0
    todas = sorted(int(n) for n in re.findall(r'<row\b[^>]*?\br="(\d+)"', x))
    log("[diario] linhas com matricula: %d; primeira: %s; ultima: %d; linhas na aba depois da ultima de dados: %d (ate a linha %d)" % (
        len(mats), mats[0] if mats else "-", ult, len([n for n in todas if n > ult]), todas[-1] if todas else 0))
    for alvo in (ult, ult + 1):
        mrow = re.search(r'<row\b[^>]*?\br="%d"[^>]*>(.*?)</row>' % alvo, x, flags=re.S)
        if not mrow:
            log("[diario] linha %d: nao existe" % alvo)
            continue
        tag = re.search(r'<row\b[^>]*?\br="%d"[^>]*>' % alvo, x).group(0)
        cols = []
        for m in re.finditer(r'<c r="([A-Z]+)%d"([^>]*?)(?:/>|>(.*?)</c>)' % alvo, mrow.group(0), flags=re.S):
            if _letras(m.group(1)) > 40:
                continue
            at, b = m.group(2), m.group(3) or ""
            tp = re.search(r't="(\w+)"', at)
            st = re.search(r's="(\d+)"', at)
            f = re.search(r"<f([^>]*)>(.*?)</f>|<f([^>]*)/>", b, flags=re.S)
            ftxt = ""
            if f:
                ftxt = " F[%s%s]" % ((f.group(1) or f.group(3) or "").strip(), (f.group(2) or "")[:90])
            tem_v = "v" if "<v>" in b else "-"
            cols.append("%s:%s/s%s/%s%s" % (m.group(1), tp.group(1) if tp else "n", st.group(1) if st else "-", tem_v, ftxt))
        log("[diario] linha %d %s -> %s" % (alvo, tag, " | ".join(cols)))
    cd = [c for c, t in titulos.items() if _norm(t) == "DATA"]
    if cd:
        datas = sorted(d for d in (_iso(v) for (c, r), v in cel.items() if c == cd[0] and r > rh) if d)
        log("[diario] DATA: %d data(s), de %s ate %s" % (len(datas), datas[0] if datas else "-", datas[-1] if datas else "-"))
    af = re.search(r'<autoFilter\b[^>]*>', x)
    mc = re.findall(r'<mergeCell ref="([^"]+)"', x)
    cf = re.findall(r'<conditionalFormatting sqref="([^"]+)"', x)
    dim = re.search(r'<dimension ref="([^"]+)"', x)
    log("[diario] autoFilter: %s; mesclagens: %d (ex.: %s); formatacao condicional: %d (ex.: %s); dimension: %s; calcChain: %s" % (
        af.group(0) if af else "-", len(mc), mc[:3], len(cf), cf[:6], dim.group(1) if dim else "-", "xl/calcChain.xml" in z.namelist()))
    nomes_def = re.findall(r'<definedName [^>]*name="([^"]+)"[^>]*>([^<]{0,80})', z.read("xl/workbook.xml").decode("utf-8"))
    log("[diario] nomes definidos: %d (ex.: %s)" % (len(nomes_def), nomes_def[:4]))
    return {str(v).strip().replace(".0", "") for (c, r), v in cel.items() if c == cm and r > rh}


# ------------------------------------------------------------ ETAPA 2 (escrita no Diario)
COLS = ["B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "AA", "AB"]
LIM_MIN = 30  # nao grava se o arquivo foi alterado ha menos de 30 min (alguem pode estar com o Excel aberto)

def _esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

def _serial(txt):
    t = str(txt or "").strip()
    m = re.match(r"(\d{2})/(\d{2})/(\d{4})", t)
    if m:
        d = datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
    else:
        m = re.match(r"(\d{4})-(\d{2})-(\d{2})", t)
        if not m:
            return None
        d = datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    return (d - datetime.date(1899, 12, 30)).days

MESES_PT = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"]

def _mes_pt(serial):
    d = datetime.date(1899, 12, 30) + datetime.timedelta(days=int(serial))
    return "%s/%02d" % (MESES_PT[d.month - 1], d.year % 100)

def _sig(s):
    return re.sub(r"[^\W\d_]", "a", re.sub(r"\d", "9", str(s)))

def _num(v):
    try:
        return str(int(float(v)))
    except Exception:
        return str(v).strip()

def _modelo(x, ult):
    mrow = re.search(r'<row\b[^>]*?\br="%d"[^>]*>(.*?)</row>' % ult, x, flags=re.S)
    tag = re.search(r'<row\b[^>]*?\br="%d"[^>]*>' % ult, x).group(0)
    est = {}
    for c in re.finditer(r'<c r="([A-Z]+)%d"([^>]*?)/?>' % ult, mrow.group(0)):
        s = re.search(r's="(\d+)"', c.group(2))
        est[c.group(1)] = s.group(1) if s else None
    return tag, est

def _topo(cel, col, rows, n=8):
    f = {}
    for r in rows:
        v = cel.get((col, r))
        if v not in (None, ""):
            f[str(v)] = f.get(str(v), 0) + 1
    return sorted(f.items(), key=lambda kv: -kv[1])[:n]

def preparar(dados, evs):
    z = zipfile.ZipFile(io.BytesIO(dados))
    T = _strings(z)
    cam = achar_aba(z)
    x = z.read(cam).decode("utf-8")
    cel = _celulas(x, T)
    rh = next((r for (c, r), v in cel.items() if c == "B" and r <= 12 and _norm(v) == "MAT"), None)
    if not rh:
        raise RuntimeError("Cabecalho (MAT) nao encontrado.")
    mats = sorted(r for (c, r), v in cel.items() if c == "B" and r > rh and re.fullmatch(r"\d{1,5}(\.0)?", str(v).strip()))
    ult = mats[-1]
    todas = sorted(int(n) for n in re.findall(r'<row\b[^>]*?\br="(\d+)"', x))
    if todas[-1] != ult:
        raise RuntimeError("Ha linhas depois da ultima de dados; nao escrevo.")
    tag, est = _modelo(x, ult)
    ultD, ja = {}, set()
    for r in mats:
        m = _num(cel.get(("B", r)))
        if cel.get(("D", r)):
            ultD[m] = str(cel.get(("D", r)))
        if cel.get(("E", r)) is not None:
            ja.add((m, _num(cel.get(("E", r)))))
    mapI = {}
    for k, n in _topo(cel, "I", mats, 40):
        nk = _norm(k)
        if "DESMOB" in nk:
            mapI.setdefault("DESMOB", k)
        elif "MOB" in nk:
            mapI.setdefault("MOB", k)
    novas, pul = [], {"sem_data": 0, "sem_mat": 0, "duplicado": 0}
    n = ult
    for e in evs:
        mat = _num(e.get("mat"))
        if not re.fullmatch(r"\d{1,5}", mat):
            pul["sem_mat"] += 1
            continue
        E, F = _serial(e.get("data")), _serial(e.get("chegada"))
        if E is None or F is None:
            pul["sem_data"] += 1
            continue
        if (mat, str(E)) in ja:
            pul["duplicado"] += 1
            continue
        ja.add((mat, str(E)))
        n += 1
        v = {"B": int(mat), "C": e.get("nome"), "D": (e.get("nivel") or ultD.get(mat)), "E": E, "F": F, "G": F - E, "H": _mes_pt(E),
             "I": mapI.get(e.get("tipo")), "J": e.get("origem"), "K": e.get("destino"), "L": e.get("parque"), "M": e.get("cliente"),
             "N": e.get("motivo"), "O": e.get("plano"), "P": e.get("obs"), "Q": e.get("semana")}
        novas.append((n, e, v))
    return {"z": z, "cam": cam, "x": x, "cel": cel, "rh": rh, "mats": mats, "ult": ult, "tag": tag, "est": est, "novas": novas, "pul": pul, "mapI": mapI}

def _xml_linha(n, tag, est, v):
    cs = []
    for col in COLS:
        s = est.get(col)
        sa = ' s="%s"' % s if s else ""
        ref = "%s%d" % (col, n)
        val = v.get(col)
        if col == "G" and val is not None:
            cs.append('<c r="%s"%s><f>F%d-E%d</f><v>%s</v></c>' % (ref, sa, n, n, val))
        elif val is None or val == "":
            cs.append('<c r="%s"%s/>' % (ref, sa))
        elif isinstance(val, (int, float)):
            cs.append('<c r="%s"%s><v>%s</v></c>' % (ref, sa, val))
        else:
            cs.append('<c r="%s"%s t="inlineStr"><is><t xml:space="preserve">%s</t></is></c>' % (ref, sa, _esc(val)))
    return re.sub(r'\br="\d+"', 'r="%d"' % n, tag, count=1) + "".join(cs) + "</row>"

def montar(p):
    ult = p["ult"]
    novo = p["novas"][-1][0] if p["novas"] else ult
    x = p["x"]
    linhas = "".join(_xml_linha(n, p["tag"], p["est"], v) for n, e, v in p["novas"])
    x = x.replace("</sheetData>", linhas + "</sheetData>", 1)
    x = re.sub(r'(<dimension ref="[A-Z]+\d+:[A-Z]+)%d"' % ult, lambda m: m.group(1) + '%d"' % novo, x, count=1)
    x = re.sub(r'(<autoFilter ref="[A-Z]+\d+:[A-Z]+)%d"' % ult, lambda m: m.group(1) + '%d"' % novo, x, count=1)
    out = io.BytesIO()
    z = p["z"]
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zo:
        for it in z.infolist():
            nm = it.filename
            if nm == "xl/calcChain.xml":
                continue
            b = z.read(nm)
            if nm == p["cam"]:
                b = x.encode("utf-8")
            elif nm == "xl/sharedStrings.xml":
                # 29/12/2026: unifica o parque VILA ACRE (VSM) com VSM (padrao unico VSM/RN)
                b, nun = re.subn(rb"(<t(?: [^>]*)?>)VILA ACRE \(VSM\)/RN(</t>)", rb"\1VSM/RN\2", b)
                log("[diario] parques unificados VILA ACRE (VSM) -> VSM/RN: %d" % nun)
            elif nm == "[Content_Types].xml":
                b = re.sub(rb'<Override [^>]*calcChain[^>]*/>', b"", b)
            elif nm == "xl/_rels/workbook.xml.rels":
                b = re.sub(rb'<Relationship [^>]*calcChain[^>]*/>', b"", b)
            elif nm == "xl/workbook.xml":
                b = re.sub(rb"(DADOS'?!\$B\$3:\$Q\$)%d" % ult, lambda m: m.group(1) + str(novo).encode(), b)
            zo.writestr(it, b)
    return out.getvalue(), novo

def verificar(bytes_novos, p, novo):
    z = zipfile.ZipFile(io.BytesIO(bytes_novos))
    if z.testzip() is not None:
        raise RuntimeError("Arquivo novo corrompido (zip).")
    x = z.read(achar_aba(z)).decode("utf-8")
    cel = _celulas(x, _strings(z))
    ult2 = max(r for (c, r), v in cel.items() if c == "B" and re.fullmatch(r"\d{1,5}(\.0)?", str(v).strip()))
    if ult2 != novo:
        raise RuntimeError("Verificacao: ultima linha %d, esperado %d." % (ult2, novo))
    for k in ("<sheetData>", "</sheetData>", "<worksheet"):
        if k not in x:
            raise RuntimeError("Verificacao: XML sem %s." % k)
    return True

def subir(tok, caminho, dados, rev=None):
    arg = json.dumps({"path": "ns:%s/%s" % (NS, caminho), "mode": ({".tag": "update", "update": rev} if rev else {".tag": "add"}),
                      "autorename": False, "mute": True}, ensure_ascii=True)
    _post("https://content.dropboxapi.com/2/files/upload", {"Authorization": "Bearer " + tok, "Dropbox-API-Arg": arg, "Content-Type": "application/octet-stream"}, dados, 300)

def _idade_min(quando):
    try:
        d = datetime.datetime.strptime(quando[:19], "%Y-%m-%dT%H:%M:%S")
        return (datetime.datetime.utcnow() - d).total_seconds() / 60.0
    except Exception:
        return None

def publicar_espelho(dados):
    """Publica no portal as linhas do MES ATUAL do Diario (colunas B a Q), para conferencia."""
    import datetime
    z = zipfile.ZipFile(io.BytesIO(dados))
    T = _strings(z)
    x = z.read(achar_aba(z)).decode("utf-8")
    cel = _celulas(x, T)
    rh = next((r for (c, r), v in cel.items() if c == "B" and r <= 12 and _norm(v) == "MAT"), None)
    if not rh:
        raise RuntimeError("Cabecalho (MAT) nao encontrado.")
    hoje = datetime.datetime.utcnow() - datetime.timedelta(hours=3)
    base = datetime.date(1899, 12, 30)
    ano_f, mes_f = (hoje.year + 1, 1) if hoje.month == 12 else (hoje.year, hoje.month + 1)
    ini = (datetime.date(hoje.year, hoje.month, 1) - base).days
    # 02/01/2027: o mes anterior tambem vai no espelho (o portal o mostra ate a validacao do fechamento)
    ini_cur = ini
    ano_p, mes_p = (hoje.year - 1, 12) if hoje.month == 1 else (hoje.year, hoje.month - 1)
    ini = (datetime.date(ano_p, mes_p, 1) - base).days
    fim = (datetime.date(ano_f, mes_f, 1) - base).days

    def tx(c, r):
        v = cel.get((c, r))
        return "" if v is None else str(v).strip()

    def dt(c, r):
        try:
            return (base + datetime.timedelta(days=int(float(tx(c, r))))).strftime("%d/%m/%Y")
        except Exception:
            return tx(c, r)

    linhas = []
    for r in sorted({r for (c, r) in cel if r > rh}):
        try:
            e = int(float(tx("E", r)))
        except Exception:
            continue
        if not (ini <= e < fim) or not tx("B", r):
            continue
        f = tx("F", r)
        try:
            tempo = str(int(float(f)) - e) if f else ""
        except Exception:
            tempo = tx("G", r)
        linhas.append([re.sub(r"\.0$", "", tx("B", r)), tx("C", r), tx("D", r), dt("E", r), dt("F", r) if f else "", tempo, _mes_pt(e), tx("I", r), tx("J", r), tx("K", r), tx("L", r), tx("M", r), tx("N", r), tx("O", r), tx("P", r), tx("Q", r)])
    # 29/12/2026: quem esta MOBILIZADO no Diario (ultimo evento do ano = MOBILIZACAO) vai junto, para o portal listar quem nao esta em parque ativo
    ult = {}
    ano0 = (datetime.date(hoje.year, 1, 1) - base).days
    for r in sorted({r for (c, r) in cel if r > rh}):
        try:
            e = int(float(tx("E", r)))
        except Exception:
            continue
        m = re.sub(r"\.0$", "", tx("B", r))
        if not m or e < ano0 or _norm(tx("I", r)).startswith("CANCEL"):
            continue
        if m not in ult or e >= ult[m][0]:
            ult[m] = (e, r)
    mobs = []
    for m, (e, r) in ult.items():
        if _norm(tx("I", r)).startswith("MOBILIZ"):
            mobs.append([m, tx("C", r), dt("E", r), tx("K", r), tx("L", r), tx("M", r)])
    d = _portal({"op": "espelhar", "mes": _mes_pt(ini_cur), "linhas": linhas, "mobilizados": mobs})
    if not d.get("ok"):
        raise RuntimeError("Portal recusou o espelho (%s)." % str(d.get("error") or d.get("motivo") or d.get("ok"))[:40])
    log("[espelho] mes %s (com o anterior): %d linhas do Diario publicadas no portal (%s)" % (_mes_pt(ini_cur), len(linhas), d.get("linhas")))
    log("[espelho] mobilizados no Diario publicados: %d" % len(mobs))


def main():
    dry = os.environ.get("DRY_RUN", "true").strip().lower() != "false"
    try:
        tok = token()
        dados, rev, quando = baixar(tok)
        idade = _idade_min(quando)
        log("[diario] arquivo %d bytes; alterado ha %s min" % (len(dados), "?" if idade is None else int(idade)))
        try:
            publicar_espelho(dados)
        except Exception as e:
            log("[espelho] falhou: %s" % str(e)[:80])
        evs, total = ler_eventos()
        por_tipo = {}
        for e in evs:
            por_tipo[e.get("tipo", "?")] = por_tipo.get(e.get("tipo", "?"), 0) + 1
        log("[portal] elegiveis: %d (devolvidos %d); por tipo: %s" % (total, len(evs), json.dumps(por_tipo)))
        p = preparar(dados, evs)
        rows = p["mats"]
        log("[diario] cabecalho linha %d; ultima linha de dados %d" % (p["rh"], p["ult"]))
        for col in ("H", "I", "N", "O", "Q", "D"):
            log("[diario] coluna %s: valores mais comuns %s" % (col, json.dumps(_topo(p["cel"], col, rows, 8), ensure_ascii=False)))
        log("[diario] coluna I mapeada: %s" % json.dumps(p["mapI"], ensure_ascii=False))
        log("[plano] novas linhas: %d; puladas: %s" % (len(p["novas"]), json.dumps(p["pul"])))
        if p["novas"]:
            n0, n1 = p["novas"][0][0], p["novas"][-1][0]
            cont = {}
            for n, e, v in p["novas"]:
                for c, val in v.items():
                    if val not in (None, ""):
                        cont[c] = cont.get(c, 0) + 1
            log("[plano] linhas %d a %d; colunas preenchidas (de %d linhas): %s" % (n0, n1, len(p["novas"]), json.dumps(cont, sort_keys=True)))
            for col in ("H", "Q"):
                log("[plano] formato da coluna %s: existente %s | novo %s" % (col,
                    sorted({_sig(v) for v, _ in _topo(p["cel"], col, rows, 30)})[:4], sorted({_sig(v.get(col)) for n, e, v in p["novas"] if v.get(col)})[:4]))
            log("[plano] valores novos nas colunas H/I/N/O/Q: %s" % json.dumps({c: sorted({str(v.get(c)) for n, e, v in p["novas"] if v.get(c)})[:6] for c in ("H", "I", "N", "O", "Q")}, ensure_ascii=False))
        if not p["novas"]:
            log("Nada a espelhar.")
            return 0
        novos, novo = montar(p)
        verificar(novos, p, novo)
        log("[plano] arquivo novo verificado (%d bytes, ultima linha %d)." % (len(novos), novo))
        if dry:
            log("DRY_RUN: nada foi gravado.")
            return 0
        if idade is not None and idade < LIM_MIN:
            log("[%s] Diario alterado ha %d min (< %d): nao grava agora." % ("AVISO" if os.environ.get("GITHUB_EVENT_NAME") == "schedule" else "ERRO", int(idade), LIM_MIN))
            # rodada automatica: nao e falha, a proxima (30 min depois) tenta de novo
            return 0 if os.environ.get("GITHUB_EVENT_NAME") == "schedule" else 1
        carimbo = datetime.datetime.utcnow().strftime("%Y%m%d-%H%M")
        subir(tok, CAMINHO.replace(".xlsx", " - backup %s.xlsx" % carimbo), dados)
        log("[gravacao] backup criado.")
        subir(tok, CAMINHO, novos, rev)
        log("[gravacao] Diario atualizado com %d linha(s)." % len(p["novas"]))
        r = _portal({"op": "marcar", "itens": [{"id": e.get("id"), "linha": str(n)} for n, e, v in p["novas"]]})
        log("[portal] marcados como espelhados: %s" % str(r.get("marcados")))
        return 0
    except Exception as e:  # noqa: BLE001
        log("[ERRO] %s" % str(e)[:300])
        return 1

if __name__ == "__main__":
    sys.exit(main())
