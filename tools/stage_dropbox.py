# -*- coding: utf-8 -*-
"""
stage_dropbox.py -- prepara e fecha a geracao dos dashboards no GitHub Actions.

  python tools/stage_dropbox.py baixar <WS>   baixa do Dropbox (API) os arquivos de entrada e o proprio
                                              gerar_dashboards.py para uma arvore identica a do PC, e copia
                                              www/ para <WS>/<SITE>/ (modelos HTML atuais).
  python tools/stage_dropbox.py voltar <WS>   compara as saidas geradas com www/ e copia so as que mudaram.
                                              Escreve changed.txt e a saida changed=true/false do workflow.

Segredos (env): DROPBOX_APP_KEY, DROPBOX_APP_SECRET, DROPBOX_REFRESH_TOKEN. Nunca imprime credenciais.

15/12/2026 -- checklists de veiculo (ferramenta de campo grava sempre solto na pasta-mae):
  * organizar_checklists: move cada CHECKLIST_VEICULO_* solto para CHECKLIST/CHECKLIST W<n> pela regra
    do Robson (semana sexta-terca, rotulo = semana ISO da segunda). Quarta/quinta ficam soltos (decisao
    humana). So move com ORGANIZAR_CHECKLISTS=1 (rodada que publica); senao so mostra o que faria.
    Nunca sobrescreve nem apaga: se ja existir arquivo com o mesmo nome na pasta da semana, deixa solto.
  * 15/12/2026 (v1.12.2): criar pasta/mover usa DROPBOX_WRITE_REFRESH_TOKEN (o mesmo token de escrita do
    historico_cronograma/restaurar_mestre/sync_mestre_status). Listar e baixar continuam com o token de
    leitura de sempre. Na simulacao, uma checagem que nao altera nada (criar a pasta CHECKLIST, que ja
    existe: tem que responder "conflict") mostra se a escrita funciona.
  * listar_checklists: grava <WS>/<SITE>/_scripts/_checklists_listagem.json (nome/pasta/tamanho) para o
    gerar_checklists_busca.py, que antes dava [SKIP] na nuvem (busca parada na W49).
"""
import base64
import datetime
import json
import re
import unicodedata
import os
import shutil
import sys
import urllib.error
import urllib.parse
import urllib.request

SITE = "17 - SITE E APP (DASHBOARDS)"
FROTA = "Controle de Frota - TESTE DE FORMULAÇÃO (BACK UP) - ATUAL.xlsb.xlsx"
BOL = "13 - LOGISTICA/CONTROLE DE VEÍCULOS/Zz-PRINCIPAIS/BOLETOS LOCADORAS/01. CONTROLE DE CONTAS A PAGAR UNIDAS.xlsx"
ENV_DIR = "3 - SUPRIMENTOS/01 - ALMOXARIFADO/02 - ENTREGA MATERIAIS/Controle_Logistico_Requisicoes.xlsx"
DIARIO = "CONTROLE DAS EQUIPES GERAL/Diário de Bordo (Extreme Wind).xlsx"
PEND = "CONTROLE DAS EQUIPES GERAL/pendencias_mobilizacao.json"


def reemb(ano):
    return "REEMBOLSO SEMANAL/REEMBOLSOS %d/Formulário de Reembolso Master (%d).xlsx" % (ano, ano)


# (namespace, caminho no Dropbox, caminho local dentro de WS, obrigatorio)
ITENS = [
    ("2024164339", SITE + "/_scripts/gerar_dashboards.py", SITE + "/_scripts/gerar_dashboards.py", True),
    ("2024164339", SITE + "/_scripts/gerar_checklists_busca.py", SITE + "/_scripts/gerar_checklists_busca.py", True),
    ("2024164339", SITE + "/_scripts/checklists_links.json", SITE + "/_scripts/checklists_links.json", False),
    ("2024164339", SITE + "/_scripts/validar_frota.py", SITE + "/_scripts/validar_frota.py", False),
    ("2024164339", SITE + "/Checklist (Sr. Fernando)/" + FROTA, SITE + "/Checklist (Sr. Fernando)/" + FROTA, True),
  ("2024164339", SITE + "/Checklist (Sr. Fernando)/KPI consolidado da frota.html", SITE + "/Checklist (Sr. Fernando)/KPI consolidado da frota.html", False),
    ("2024164339", SITE + "/Checklist (Sr. Fernando)/painel_combustivel_2026.html",
     SITE + "/Checklist (Sr. Fernando)/painel_combustivel_2026.html", False),
    ("2024164339", BOL, BOL, True),
    ("2024164339", "2 - RH & DP/8 - VAGAS/VAGAS MESTRE.xlsx", "2 - RH & DP/8 - VAGAS/VAGAS MESTRE.xlsx", True),
    ("2024164339", "2 - RH & DP/8 - VAGAS/controle_efetivo_independente.html",
     "2 - RH & DP/8 - VAGAS/controle_efetivo_independente.html", False),
    ("5005317713", DIARIO, DIARIO, True),
    ("5005317713", PEND, PEND, False),
    ("5005317713", reemb(2026), reemb(2026), True),
    ("5005317713", reemb(2025), reemb(2025), False),
    ("12772033633", "01 - ALMOXARIFADO/02 - ENTREGA MATERIAIS/Controle_Logistico_Requisicoes.xlsx", ENV_DIR, True),
]

# arquivos do topo de www/ que o gerador NAO produz (nunca voltam para o repositorio)
EXCLUIR = {"dashboard-reuniao-diaria.html", "dashboard-equipes-vivo.html", "mob_resumo.json", "manifest.json", "dashboard-resumo-equipes.html"}

# marca (dentro de WS) de que a lista de assinaturas validadas no portal nao foi lida nesta rodada
SEM_ASSINATURAS = "_sem_assinaturas_portal"
ENVIOS_HTML = "dashboard-envios-logisticos.html"


def log(msg):
    print(msg, flush=True)


def token(var="DROPBOX_REFRESH_TOKEN"):
    chave = os.environ.get("DROPBOX_APP_KEY", "")
    segredo = os.environ.get("DROPBOX_APP_SECRET", "")
    refresh = os.environ.get(var, "")
    if not (chave and segredo and refresh):
        raise RuntimeError("faltam segredos do Dropbox")
    basico = base64.b64encode(("%s:%s" % (chave, segredo)).encode()).decode()
    corpo = urllib.parse.urlencode({"grant_type": "refresh_token", "refresh_token": refresh}).encode()
    req = urllib.request.Request("https://api.dropbox.com/oauth2/token", data=corpo, method="POST",
                                 headers={"Authorization": "Basic " + basico,
                                          "Content-Type": "application/x-www-form-urlencoded"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())["access_token"]


def baixar_um(tok, ns, caminho):
    arg = json.dumps({"path": "ns:%s/%s" % (ns, caminho)}, ensure_ascii=True)
    req = urllib.request.Request("https://content.dropboxapi.com/2/files/download", data=None, method="POST",
                                 headers={"Authorization": "Bearer " + tok, "Dropbox-API-Arg": arg})
    with urllib.request.urlopen(req, timeout=240) as r:
        return r.read()


_CACHE_DIR = {}


def listar_pasta(tok, ns, pasta):
    """Arquivos de uma pasta do Dropbox: lista de (nome, server_modified ISO)."""
    chave = (ns, pasta)
    if chave in _CACHE_DIR:
        return _CACHE_DIR[chave]
    itens = []
    url = "https://api.dropboxapi.com/2/files/list_folder"
    corpo = {"path": "ns:%s/%s" % (ns, pasta), "recursive": False, "limit": 1000}
    while True:
        req = urllib.request.Request(url, data=json.dumps(corpo).encode(), method="POST",
                                     headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as r:
            res = json.loads(r.read().decode())
        itens += [(e["name"], e.get("server_modified", "")) for e in res.get("entries", []) if e.get(".tag") == "file"]
        if not res.get("has_more"):
            break
        url = "https://api.dropboxapi.com/2/files/list_folder/continue"
        corpo = {"cursor": res["cursor"]}
    _CACHE_DIR[chave] = itens
    return itens


def escolher_remoto(tok, ns, remoto):
    """Regra (Robson, 19/11/2026): havendo copia em conflito do Dropbox, vale a de horario mais recente
    (original ou copia). Retorna (caminho_a_baixar, quantas_copias_em_conflito)."""
    pasta, _, nome = remoto.rpartition("/")
    base, ponto, ext = nome.rpartition(".")
    if not ponto:
        return remoto, 0
    try:
        itens = listar_pasta(tok, ns, pasta)
    except Exception:  # noqa: BLE001
        return remoto, 0
    cands = []
    copias = 0
    for n, mod in itens:
        if n == nome:
            cands.append((mod, n))
        elif n.startswith(base + " (") and n.endswith("." + ext) and ("conflito" in n.lower() or "conflicted" in n.lower()):
            cands.append((mod, n))
            copias += 1
    if not copias:
        return remoto, 0
    cands.sort()
    escolhido = cands[-1][1]
    return ((pasta + "/" + escolhido) if pasta else escolhido), copias


# ---------------------------------------------------------------- checklists de veiculo (15/12/2026)
CKL_NS = "2024164339"
CKL_PAI = "13 - LOGISTICA/CONTROLE DE VEÍCULOS/Zz-PRINCIPAIS/CHECKLIST+TELEMETRIA PDF"
CKL_DIR = CKL_PAI + "/CHECKLIST"
CKL_LISTAGEM = SITE + "/_scripts/_checklists_listagem.json"
CKL_DIAS_ATRAS = 21   # solto mais velho que isso fica onde esta (so avisa)
CKL_ANO = 2026        # pastas "CHECKLIST W<n>" nao levam o ano: semana de outro ano ISO fica solta (avisa)
RE_CKL = re.compile(r"^CHECKLIST_VE[IÍ]CULO_.+?_(\d{2})_(\d{2})_(20\d{2})_.+\.pdf$", re.I)


def _api(tok, rota, corpo):
    req = urllib.request.Request("https://api.dropboxapi.com/2/" + rota, data=json.dumps(corpo).encode(),
                                 method="POST",
                                 headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())


def _erro_api(e):
    try:
        return e.read().decode("utf-8", "replace")[:200]
    except Exception:  # noqa: BLE001
        return ""


def _listar_tudo(tok, ns, pasta):
    """Entradas (arquivos e pastas) diretas de uma pasta: lista de dicts da API."""
    res = _api(tok, "files/list_folder", {"path": "ns:%s/%s" % (ns, pasta), "recursive": False, "limit": 1000})
    out = list(res.get("entries", []))
    while res.get("has_more"):
        res = _api(tok, "files/list_folder/continue", {"cursor": res["cursor"]})
        out += res.get("entries", [])
    return out


def semana_checklist(d, com_ano=False):
    """Regra do Robson: sexta a terca = semana ISO da segunda dessa janela; quarta/quinta = None."""
    wd = d.weekday()   # seg=0 ... dom=6
    if wd in (2, 3):
        return None
    seg = d + datetime.timedelta(days={4: 3, 5: 2, 6: 1, 0: 0, 1: -1}[wd])
    iso = seg.isocalendar()
    return (iso[0], iso[1]) if com_ano else iso[1]


def planejar_checklists(nomes_soltos, existentes, hoje):
    """Puro (testavel): decide o destino de cada PDF solto.
    nomes_soltos: nomes dos arquivos soltos na pasta-mae; existentes: {"CHECKLIST W51": set(nomes)}.
    Retorna (mover=[(nome, pasta_semana)], ficam=[(nome, motivo)])."""
    mover, ficam = [], []
    for nome in sorted(nomes_soltos):
        n = unicodedata.normalize("NFC", nome)
        m = RE_CKL.match(n)
        if not m:
            if n.upper().startswith("CHECKLIST_VE") and n.lower().endswith(".pdf"):
                ficam.append((nome, "sem data no nome"))
            continue
        try:
            d = datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
        except ValueError:
            ficam.append((nome, "data invalida no nome"))
            continue
        if d > hoje + datetime.timedelta(days=1):
            ficam.append((nome, "data no futuro (%s)" % d.strftime("%d/%m/%Y")))
            continue
        if (hoje - d).days > CKL_DIAS_ATRAS:
            ficam.append((nome, "mais de %d dias (%s)" % (CKL_DIAS_ATRAS, d.strftime("%d/%m/%Y"))))
            continue
        aw = semana_checklist(d, com_ano=True)
        if aw is None:
            ficam.append((nome, "enviado na quarta/quinta (%s): decidir a semana manualmente" % d.strftime("%d/%m")))
            continue
        if aw[0] != CKL_ANO:
            ficam.append((nome, "semana W%d de %d: as pastas nao levam o ano, criar/ajustar a pasta a mao "
                                "(e atualizar CKL_ANO)" % (aw[1], aw[0])))
            continue
        w = aw[1]
        destino = "CHECKLIST W%d" % w
        if nome in existentes.get(destino, set()):
            ficam.append((nome, "ja existe um arquivo com esse nome em %s" % destino))
            continue
        mover.append((nome, destino))
    return mover, ficam


def token_escrita():
    """Token de escrita (DROPBOX_WRITE_REFRESH_TOKEN). None se o segredo nao veio ou nao renovou."""
    if not os.environ.get("DROPBOX_WRITE_REFRESH_TOKEN"):
        log("[aviso] checklists: DROPBOX_WRITE_REFRESH_TOKEN nao configurado -- nada sera movido")
        return None
    try:
        return token("DROPBOX_WRITE_REFRESH_TOKEN")
    except Exception as e:  # noqa: BLE001
        log("[aviso] checklists: token de escrita nao renovou (%s) -- nada sera movido" % type(e).__name__)
        return None


def checar_escrita(tok_w):
    """Checagem que NAO altera nada: pedir para criar a pasta CHECKLIST, que ja existe.
    Com permissao de escrita o Dropbox responde conflito; sem permissao, missing_scope."""
    try:
        _api(tok_w, "files/create_folder_v2", {"path": "ns:%s/%s" % (CKL_NS, CKL_DIR), "autorename": False})
        log("[aviso] checklists: a pasta CHECKLIST nao existia e foi criada (inesperado)")
        return True
    except urllib.error.HTTPError as e:
        corpo = _erro_api(e)
        if "conflict" in corpo:
            log("OK checklists: token de escrita com permissao (checagem sem alterar nada)")
            return True
        log("[aviso] checklists: token de escrita SEM permissao (HTTP %s %s)" % (e.code, corpo))
        return False


def organizar_checklists(tok, aplicar, hoje=None, tok_escrita=None):
    """tok = leitura (listar); tok_escrita = escrita (criar pasta/mover). Na simulacao so checa a escrita."""
    hoje = hoje or datetime.date.today()
    soltos = [e["name"] for e in _listar_tudo(tok, CKL_NS, CKL_PAI) if e.get(".tag") == "file"]
    existentes = {}
    for e in _listar_tudo(tok, CKL_NS, CKL_DIR):
        if e.get(".tag") == "folder" and re.match(r"^CHECKLIST W\d+$", e["name"], re.I):
            existentes[e["name"].upper()] = None   # so lista sob demanda
    mover, ficam = planejar_checklists(soltos, {}, hoje)
    for destino in sorted({d for _, d in mover}):
        if destino.upper() in existentes:
            existentes[destino] = {x["name"] for x in _listar_tudo(tok, CKL_NS, CKL_DIR + "/" + destino)
                                   if x.get(".tag") == "file"}
    mover, ficam = planejar_checklists(soltos, {k: v for k, v in existentes.items() if v}, hoje)
    for nome, motivo in ficam:
        log("[checklists] fica solto: %s -- %s" % (nome, motivo))
    if not aplicar:
        for nome, destino in mover:
            log("[checklists] (simulacao) moveria %s -> %s" % (nome, destino))
        tw = tok_escrita() if callable(tok_escrita) else tok_escrita
        if tw:
            checar_escrita(tw)
        return 0
    if not mover:
        log("OK checklists separados por semana: nada a mover, %d solto(s)" % len(ficam))
        return 0
    tw = tok_escrita() if callable(tok_escrita) else tok_escrita
    if not tw:
        return 0
    criadas, movidos = set(), 0
    for nome, destino in mover:
        if destino.upper() not in existentes and destino not in criadas:
            try:
                _api(tw, "files/create_folder_v2", {"path": "ns:%s/%s/%s" % (CKL_NS, CKL_DIR, destino),
                                                     "autorename": False})
                log("[checklists] pasta criada: %s" % destino)
            except urllib.error.HTTPError as e:
                corpo = _erro_api(e)
                if "conflict" not in corpo:
                    log("[aviso] checklists: nao consegui criar %s (HTTP %s %s) -- nada movido" % (destino, e.code, corpo))
                    return 0
            criadas.add(destino)
        try:
            _api(tw, "files/move_v2", {"from_path": "ns:%s/%s/%s" % (CKL_NS, CKL_PAI, nome),
                                        "to_path": "ns:%s/%s/%s/%s" % (CKL_NS, CKL_DIR, destino, nome),
                                        "autorename": False, "allow_ownership_transfer": False})
            movidos += 1
            log("[checklists] movido: %s -> %s" % (nome, destino))
        except urllib.error.HTTPError as e:
            corpo = _erro_api(e)
            log("[aviso] checklists: nao movi %s (HTTP %s %s)" % (nome, e.code, corpo))
            if e.code in (401, 403) or "missing_scope" in corpo:
                log("[aviso] checklists: sem permissao de mover no Dropbox -- parei; nada mais sera movido")
                return movidos
    log("OK checklists separados por semana: %d movido(s), %d solto(s)" % (movidos, len(ficam)))
    return movidos


def listar_checklists(tok, ws):
    """Grava a listagem (nome/pasta/tamanho) que o gerar_checklists_busca.py usa na nuvem."""
    itens = []
    for e in _listar_tudo(tok, CKL_NS, CKL_DIR):
        if e.get(".tag") == "file":
            itens.append({"pasta": "", "nome": e["name"], "tam": e.get("size", 0)})
        elif e.get(".tag") == "folder" and re.match(r"^CHECKLIST W\d+$", e["name"], re.I):
            for x in _listar_tudo(tok, CKL_NS, CKL_DIR + "/" + e["name"]):
                if x.get(".tag") == "file":
                    itens.append({"pasta": e["name"], "nome": x["name"], "tam": x.get("size", 0)})
    for e in _listar_tudo(tok, CKL_NS, CKL_PAI):
        if e.get(".tag") == "file":
            itens.append({"pasta": "..", "nome": e["name"], "tam": e.get("size", 0)})
    destino = os.path.join(ws, CKL_LISTAGEM)
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    with open(destino, "w", encoding="utf-8") as f:
        json.dump({"gerado": datetime.datetime.now().isoformat(timespec="seconds"), "itens": itens}, f,
                  ensure_ascii=False)
    log("OK listagem dos checklists (%d arquivos)" % len(itens))


def cmd_baixar(ws):
    tok = token()
    site_ws = os.path.join(ws, SITE)
    if os.path.isdir(ws):
        shutil.rmtree(ws)
    os.makedirs(site_ws)
    # modelos HTML atuais (os que o site publica)
    for nome in os.listdir("www"):
        origem = os.path.join("www", nome)
        if os.path.isfile(origem):
            shutil.copyfile(origem, os.path.join(site_ws, nome))
    falhou = 0
    for ns, remoto, local, obrig in ITENS:
        destino = os.path.join(ws, local)
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        rotulo = os.path.basename(local)
        remoto_usar, copias = escolher_remoto(tok, ns, remoto)
        if copias:
            log("[conflito] %s: %d copia(s) em conflito; usando %s" % (
                rotulo, copias, "a copia em conflito mais recente" if remoto_usar != remoto else "o original (mais recente)"))
        try:
            dados = baixar_um(tok, ns, remoto_usar)
        except urllib.error.HTTPError as e:
            msg = "HTTP %s" % e.code
            if obrig:
                log("[ERRO] %s: %s (namespace %s)" % (rotulo, msg, ns))
                falhou += 1
            else:
                log("[opcional ausente] %s: %s" % (rotulo, msg))
            continue
        except Exception as e:  # noqa: BLE001
            log("[ERRO] %s: %s" % (rotulo, type(e).__name__))
            falhou += 1
            continue
        if local.lower().endswith(".xlsx") and dados[:2] != b"PK":
            log("[ERRO] %s: nao parece um .xlsx valido" % rotulo)
            falhou += 1
            continue
        with open(destino, "wb") as f:
            f.write(dados)
        log("OK %s (%d KB)" % (rotulo, len(dados) // 1024))
    # 04/12/2026: assinaturas de requisicao validadas no portal. O gerador so precisa dos NOMES dos
    # arquivos (VALIDADAS_PORTAL no gerar_dashboards.py), entao a arvore recebe arquivos vazios com
    # os mesmos nomes. Se a lista falhar, os outros dashboards seguem normalmente, mas o de Envios
    # NAO volta para o site (marca SEM_ASSINATURAS): sem a lista ele voltaria a mostrar como
    # "Aguardando Assinatura" entregas ja validadas.
    ass_remoto = "01 - ALMOXARIFADO/05 - BD/ASSINATURAS REQUISICOES"
    ass_local = os.path.join(ws, "3 - SUPRIMENTOS", ass_remoto)
    try:
        qtd = 0
        for sub, prefixo in (("", "assinado_"), ("/VALIDADAS LOGISTICA", "validado_")):
            pasta = os.path.join(ass_local, sub.lstrip("/")) if sub else ass_local
            os.makedirs(pasta, exist_ok=True)
            for nome, _mod in listar_pasta(tok, "12772033633", ass_remoto + sub):
                if nome.lower().startswith(prefixo):
                    open(os.path.join(pasta, nome), "wb").close()
                    qtd += prefixo == "validado_"
        log("OK assinaturas validadas no portal (%d)" % qtd)
    except Exception as e:  # noqa: BLE001
        log("[aviso] assinaturas validadas no portal: %s -- o dashboard de Envios nao sera publicado nesta rodada"
            % type(e).__name__)
        shutil.rmtree(ass_local, ignore_errors=True)
        open(os.path.join(ws, SEM_ASSINATURAS), "w").close()
    # 15/12/2026: checklists de veiculo -- separa por semana e lista para a busca. Falha aqui nunca
    # derruba a rodada: sem a listagem a busca fica como esta publicada.
    try:
        organizar_checklists(tok, os.environ.get("ORGANIZAR_CHECKLISTS") == "1", tok_escrita=token_escrita)
    except Exception as e:  # noqa: BLE001
        log("[aviso] checklists: separacao por semana nao rodou (%s)" % type(e).__name__)
    try:
        listar_checklists(tok, ws)
    except Exception as e:  # noqa: BLE001
        log("[aviso] checklists: listagem nao gravada (%s) -- busca mantida como esta" % type(e).__name__)
    if falhou:
        log("[FALHA] %d arquivo(s) obrigatorio(s) nao baixado(s); nao vou gerar." % falhou)
        return 1
    return 0


def cmd_voltar(ws):
    site_ws = os.path.join(ws, SITE)
    mudou = []
    excluir = set(EXCLUIR)
    if os.path.exists(os.path.join(ws, SEM_ASSINATURAS)):
        excluir.add(ENVIOS_HTML)
        log("Envios nao publicado nesta rodada (lista de assinaturas do portal indisponivel).")
    for nome in sorted(os.listdir(site_ws)):
        origem = os.path.join(site_ws, nome)
        if not os.path.isfile(origem) or nome in excluir:
            continue
        if not (nome == "index.html" or nome.startswith("dashboard-") or nome.endswith(".json")):
            continue
        if not (nome.endswith(".html") or nome.endswith(".json")):
            continue
        alvo = os.path.join("www", nome)
        novo = open(origem, "rb").read()
        velho = open(alvo, "rb").read() if os.path.isfile(alvo) else None
        if novo != velho:
            shutil.copyfile(origem, alvo)
            mudou.append(nome)
            log("MUDOU %s (%s)" % (nome, "novo" if velho is None else "%d -> %d bytes" % (len(velho), len(novo))))
    with open("changed.txt", "w", encoding="utf-8") as f:
        f.write("\n".join(mudou))
    saida = os.environ.get("GITHUB_OUTPUT")
    if saida:
        with open(saida, "a", encoding="utf-8") as f:
            f.write("changed=%s\n" % ("true" if mudou else "false"))
    if not mudou:
        log("Nenhum dashboard mudou em relacao ao publicado.")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("baixar", "voltar"):
        log("uso: stage_dropbox.py baixar|voltar <WS>")
        sys.exit(2)
    sys.exit(cmd_baixar(sys.argv[2]) if sys.argv[1] == "baixar" else cmd_voltar(sys.argv[2]))
