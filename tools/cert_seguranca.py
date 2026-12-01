# -*- coding: utf-8 -*-
"""
cert_seguranca.py -- CERTIFICACOES pela planilha de Seguranca (30/11/2026, Robson).

Fonte unica de certificacoes para o algoritmo de equipes e para a Reuniao Diaria:
"CONTROLE DE VENC. TREINAMENTOS EXTREME rev.xlsx", aba "CONTR VENC TREINAM E DOCS" (EHS).
Le a VALIDADE de GWO-BST, GWO-ART, Acesso por cordas, ASO e NR-10 LOTO por matricula e manda ao portal
(modo certSeguranca, com a chave do sincronismo). O portal grava a aba EQ_CertSeguranca; curso vencido nao conta.
Datas gravadas como numero (serial do Excel) ou texto dd/mm/aaaa tambem sao lidas.

Log PUBLICO: so contagens. Variaveis: DROPBOX_APP_KEY/SECRET/REFRESH_TOKEN, PORTAL_STATUS_URL, PORTAL_STATUS_KEY, DRY_RUN.
Uso local (sem rede): python cert_seguranca.py --arquivo S.xlsx --so-ler
"""
import datetime, json, os, re, sys, unicodedata, openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
NS_EW = "2024164339"
CAMINHO = "5 - SEGURANCA E MEIO AMBIENTE/3 - CONTROLE DE TREINAMENTO/CONTROLE DE VENC. TREINAMENTOS EXTREME rev.xlsx"
ABA = "CONTR VENC TREINAM E DOCS"
GRUPOS = {"bst": "GWO-BST", "art": "GWO-ART", "cordas": "ACESSO POR CORDAS", "aso": "ASO", "loto": "NR-10 LOTO"}


def log(m):
    print(m, flush=True)


def sem_acento(s):
    return unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().upper().strip()


def data_iso(v):
    if isinstance(v, datetime.datetime):
        return v.strftime("%Y-%m-%d") if 2000 <= v.year <= 2100 else ""
    if isinstance(v, datetime.date):
        return v.strftime("%Y-%m-%d") if 2000 <= v.year <= 2100 else ""
    if isinstance(v, (int, float)) and 36526 <= v <= 73051:          # serial do Excel (2000..2099)
        return (datetime.date(1899, 12, 30) + datetime.timedelta(days=int(v))).strftime("%Y-%m-%d")
    s = str(v or "").strip()
    m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{2,4})", s)
    if m:
        a = int(m.group(3)); a = a + 2000 if a < 100 else a
        try:
            return datetime.date(a, int(m.group(2)), int(m.group(1))).strftime("%Y-%m-%d")
        except ValueError:
            return ""
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    return m.group(0) if m else ""


def ler(arquivo):
    wb = openpyxl.load_workbook(arquivo, read_only=True, data_only=True)
    ws = wb[ABA]
    linhas = list(ws.iter_rows(values_only=True))
    # cabecalho: linha com "MAT." + a linha de cima com os nomes dos grupos (celulas mescladas)
    hi = next(i for i, r in enumerate(linhas[:10]) if r and any(sem_acento(c).startswith("MAT") for c in r if c))
    sup, cab = linhas[hi - 1], linhas[hi]
    grupo, cur = [], ""
    for j in range(len(cab)):
        if j < len(sup) and sup[j]:
            cur = sem_acento(sup[j])
        grupo.append(cur)
    col = {}
    for chave, nome in GRUPOS.items():
        alvo = sem_acento(nome)
        for j, c in enumerate(cab):
            g = grupo[j]
            if "VALIDADE" in sem_acento(c) and (g == alvo or g.startswith(alvo + " ") or g.startswith(alvo + "(")):
                col.setdefault(chave, j)
    faltam = [k for k in GRUPOS if k not in col]
    if faltam:
        raise RuntimeError("colunas de validade nao encontradas: %s" % ", ".join(faltam))
    out = {}
    for r in linhas[hi + 1:]:
        m = str(r[0]).replace(".0", "").strip() if r and r[0] is not None else ""
        if not m.isdigit():
            continue
        out[m] = {k: data_iso(r[j]) if j < len(r) else "" for k, j in col.items()}
    return out


def main():
    args = sys.argv[1:]
    if "--arquivo" in args:
        certs = ler(args[args.index("--arquivo") + 1])
    else:
        from base_algoritmo import token, baixar
        os.makedirs("ws_cert", exist_ok=True)
        baixar(token(), NS_EW, CAMINHO, "ws_cert/S.xlsx")
        certs = ler("ws_cert/S.xlsx")
    hoje = datetime.date.today().strftime("%Y-%m-%d")
    cont = {k: sum(1 for x in certs.values() if x.get(k) and x[k] >= hoje) for k in GRUPOS}
    log("Seguranca lida: %d tecnicos. Validos hoje: BST %d, ART %d, cordas %d, ASO %d, NR-10 LOTO %d." %
        (len(certs), cont["bst"], cont["art"], cont["cordas"], cont["aso"], cont["loto"]))
    if "--so-ler" in args:
        return 0
    from base_algoritmo import _post
    url, chave = os.environ.get("PORTAL_STATUS_URL", ""), os.environ.get("PORTAL_STATUS_KEY", "")
    if not (url and chave):
        raise RuntimeError("Faltam PORTAL_STATUS_URL e/ou PORTAL_STATUS_KEY.")
    dry = os.environ.get("DRY_RUN", "false").strip().lower() == "true"
    corpo = {"action": "indicarEquipes", "modo": "certSeguranca", "chave": chave, "certs": certs,
             "gerado_em": datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S"), "dry": dry}
    r, _ = _post(url, {"Content-Type": "text/plain"}, json.dumps(corpo).encode(), 180)
    d = json.loads(r.decode("utf-8"))
    if not d.get("ok"):
        raise RuntimeError("portal recusou: %s" % str(d.get("error") or d.get("motivo"))[:120])
    log("%s Portal: %s tecnicos com validade gravados." % ("[TESTE, nada gravado]" if dry else "Gravado.", d.get("linhas")))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:  # noqa: BLE001
        log("[ERRO] %s" % str(e)[:300])
        sys.exit(1)
