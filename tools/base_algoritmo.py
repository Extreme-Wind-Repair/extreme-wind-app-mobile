# -*- coding: utf-8 -*-
"""
base_algoritmo.py -- gera a BASE DO ALGORITMO de equipes todo dia, sem PC e sem tarefa do Claude (28/11/2026, Robson).

1) Baixa do Dropbox: Matriz de Avaliacao e Habilidades.xlsx, controle de treinamentos da Seguranca, Diario de Bordo,
   fila de pendencias e os scripts de Gerenciamento de Equipes/_automacao (a fonte das regras continua no Dropbox).
2) Numa COPIA da Matriz: atualiza ASO e certificados (BST, ART, IRATA, LOTO) pela Seguranca e recalcula no LibreOffice
   (vencimentos por TODAY() ficam certos). A Matriz do Dropbox NAO e alterada.
3) Roda gerar_cenarios_rdo.py e manda as linhas ao portal (modo baseMestre, com a chave do sincronismo).
   O portal recusa se o cabecalho mudar ou a base encolher mais de 15%, e mantem quem esta na VAGAS mas ainda nao entrou na Matriz.

Log PUBLICO: so contagens. Variaveis: DROPBOX_APP_KEY/SECRET/REFRESH_TOKEN, PORTAL_STATUS_URL, PORTAL_STATUS_KEY, DRY_RUN.
"""
import base64, json, os, subprocess, sys, urllib.parse, urllib.request, openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))  # antes do chdir
NS_EW, NS_MAN = "2024164339", "5005317713"
G = "17 - SITE E APP (DASHBOARDS)/Gerenciamento de Equipes"
ARQ = [
    (NS_EW, G + "/Matriz de Avaliação e Habilidades.xlsx", "M.xlsx", True),
    (NS_EW, "5 - SEGURANCA E MEIO AMBIENTE/3 - CONTROLE DE TREINAMENTO/CONTROLE DE VENC. TREINAMENTOS EXTREME rev.xlsx", "S.xlsx", False),
    (NS_MAN, "CONTROLE DAS EQUIPES GERAL/Diário de Bordo (Extreme Wind).xlsx", "D.xlsx", False),
    (NS_MAN, "CONTROLE DAS EQUIPES GERAL/pendencias_mobilizacao.json", "pendencias_mobilizacao.json", False),
] + [(NS_EW, G + "/_automacao/" + f, "a/" + f, True) for f in ("sel.py", "gerar_cenarios_rdo.py", "b3_ocupados.py", "atualizar_certificacoes.py", "vazio.json", "cenarios.json")]


def log(m):
    print(m, flush=True)


def _post(url, headers, data=None, timeout=180):
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read(), dict(r.headers)


def token():
    k, s, rt = (os.environ.get(x, "") for x in ("DROPBOX_APP_KEY", "DROPBOX_APP_SECRET", "DROPBOX_REFRESH_TOKEN"))
    if not (k and s and rt):
        raise RuntimeError("Faltam segredos do Dropbox.")
    b = base64.b64encode(("%s:%s" % (k, s)).encode()).decode()
    r, _ = _post("https://api.dropbox.com/oauth2/token", {"Authorization": "Basic " + b, "Content-Type": "application/x-www-form-urlencoded"},
                 urllib.parse.urlencode({"grant_type": "refresh_token", "refresh_token": rt}).encode())
    return json.loads(r.decode())["access_token"]


def baixar(tok, ns, caminho, local):
    arg = json.dumps({"path": "ns:%s/%s" % (ns, caminho)}, ensure_ascii=True)
    dados, _ = _post("https://content.dropboxapi.com/2/files/download", {"Authorization": "Bearer " + tok, "Dropbox-API-Arg": arg})
    os.makedirs(os.path.dirname(local) or ".", exist_ok=True)
    open(local, "wb").write(dados)


def rdo_vazio(p):
    # titulares ocupados (Bloco 1/2/3) o portal ja calcula ao vivo pela Reuniao Diaria; aqui vai uma RDO vazia
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = "RD_Parques"
    ws.append(["ParkID", "Bloco", "Ordem", "Fabricante", "NomeParque", "Tipo", "Card", "Supervisor", "Cliente", "Data", "EHS", "Condicao", "Status"])
    wb.create_sheet("RD_Equipe").append(["ParkID", "Ordem", "Val1"])
    wb.save(p)


def main():
    dry = os.environ.get("DRY_RUN", "false").strip().lower() == "true"
    os.makedirs("ws/a", exist_ok=True); os.chdir("ws")
    tok = token()
    for ns, cam, loc, obrig in ARQ:
        try:
            baixar(tok, ns, cam, loc)
        except Exception as e:  # noqa: BLE001
            if obrig:
                raise RuntimeError("arquivo obrigatorio nao baixou (%s): %s" % (loc, str(e)[:120]))
            log("[AVISO] %s nao baixou; segue sem ele." % loc)
    log("Arquivos baixados do Dropbox.")
    if os.path.exists("S.xlsx"):
        subprocess.run([sys.executable, "a/atualizar_certificacoes.py", "--matriz", "M.xlsx", "--seg", "S.xlsx", "--log", "cert.json"],
                       check=True, stdout=subprocess.DEVNULL)
        c = json.load(open("cert.json")).get("resumo", {})
        log("Certificados pela Seguranca: %s ASO e %s certificado(s) atualizados na copia." % (c.get("aso_alterados", "?"), c.get("cert_alteradas_ou_novas", "?")))
    rc = subprocess.run([sys.executable, os.path.join(HERE, "recalc_lo.py"), "M.xlsx"], timeout=600).returncode
    if rc != 0:
        raise RuntimeError("recalculo no LibreOffice falhou (rc=%s)" % rc)
    log("Matriz recalculada.")
    rdo_vazio("rdo.xlsx")
    cmd = [sys.executable, "a/gerar_cenarios_rdo.py", "--matriz", "M.xlsx", "--rdo", "rdo.xlsx", "--saida", "out"]
    if os.path.exists("D.xlsx"):
        cmd += ["--diario", "D.xlsx"]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, env=dict(os.environ, TZ="America/Sao_Paulo"))
    b = json.load(open("out/_base_teste.json", encoding="utf8"))
    log("Base gerada: %d tecnicos, %d colunas." % (len(b["rows"]), len(b["cols"])))
    url, chave = os.environ.get("PORTAL_STATUS_URL", ""), os.environ.get("PORTAL_STATUS_KEY", "")
    if not (url and chave):
        raise RuntimeError("Faltam PORTAL_STATUS_URL e/ou PORTAL_STATUS_KEY.")
    corpo = {"action": "indicarEquipes", "modo": "baseMestre", "chave": chave, "cols": b["cols"], "rows": b["rows"], "gerado_em": b["gerado_em"], "dry": dry}
    r, _ = _post(url, {"Content-Type": "text/plain"}, json.dumps(corpo).encode(), 240)
    d = json.loads(r.decode("utf-8"))
    if not d.get("ok"):
        raise RuntimeError("portal recusou a base: %s" % str(d.get("error") or d.get("motivo"))[:120])
    log("%s Portal: %s linhas (antes %s; %s mantidas da base anterior)." % ("[TESTE, nada gravado]" if dry else "Gravado.", d.get("linhas"), d.get("antes"), d.get("mantidos")))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:  # noqa: BLE001
        log("[ERRO] %s" % str(e)[:300])
        sys.exit(1)
