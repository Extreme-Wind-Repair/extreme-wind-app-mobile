#!/usr/bin/env python3
"""Gera o bloco BANCO_HORAS da Reuniao Diaria: saldo do banco de horas (Solides Ponto, /hoursBalance,
saldo total) SO das matriculas que estao no quadro BDH (objeto BDH_VAGAS_MESTRE do proprio HTML).
SOMENTE LEITURA no Solides. Nao leva CPF nem e-mail. Rodar DEPOIS de atualizar BDH_VAGAS_MESTRE.

Uso: gerar_banco_horas_reuniao.py --html <clone>/www/dashboard-reuniao-diaria.html
Chave: variavel de ambiente SOLIDES_TOKEN ou C:\\Users\\Windows\\.solides_token\\token_solides.txt
(nunca imprimir a chave). Sem --html: imprime o JSON.
Criado em 14/12/2026."""
import argparse, datetime, json, os, re, sys, urllib.request

ap = argparse.ArgumentParser(); ap.add_argument("--html"); a = ap.parse_args()

tok = os.environ.get("SOLIDES_TOKEN", "").strip()
if not tok:
    arq = os.path.join(os.path.expanduser("~"), ".solides_token", "token_solides.txt")
    try: tok = open(arq, encoding="utf-8").read().strip()
    except Exception: print("[ERRO] chave do Solides nao encontrada"); sys.exit(3)

h = open(a.html, encoding="utf-8", newline="").read() if a.html else ""
mats = None
if h:
    m = re.search(r"const BDH_VAGAS_MESTRE = \{(.*?)\n\s*\};", h, re.S)
    if not m: print("[ERRO] BDH_VAGAS_MESTRE nao encontrado no HTML"); sys.exit(2)
    mats = set(re.findall(r"^\s*'(\w+)'\s*:", m.group(1), re.M))

req = urllib.request.Request("https://apis.tangerino.com.br/punch/hoursBalance", headers={"Authorization": tok})
try:
    dados = json.load(urllib.request.urlopen(req, timeout=60))
except Exception as e:
    print("[ERRO] Solides /hoursBalance: %s" % type(e).__name__); sys.exit(4)

saldo = {}
for x in dados:
    mat = str(x.get("externalId") or "").strip()
    if not mat or (mats is not None and mat not in mats): continue
    try: saldo[mat] = int(x.get("hoursBalanceInMinutes") or 0)
    except Exception: pass

agora = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3)))  # horario de Brasilia
out = {"atualizado": agora.strftime("%d/%m/%Y %H:%M"), "saldo": saldo}
js = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
if not a.html: print(js); sys.exit(0)

pat = re.compile(r"(/\* BANCO_HORAS:INICIO[^\r\n]*\*/\r?\n)(.*?)(\r?\n\s*/\* BANCO_HORAS:FIM \*/)", re.S)
mm = pat.search(h)
if not mm: print("[ERRO] marcadores BANCO_HORAS nao encontrados"); sys.exit(2)

def sinaliza(mudou):  # GitHub Actions: steps.<id>.outputs.changed
    go = os.environ.get("GITHUB_OUTPUT")
    if go:
        with open(go, "a", encoding="utf-8") as f: f.write("changed=%s\n" % ("true" if mudou else "false"))

# so grava quando o SALDO muda (a data sozinha nao gera commit a cada 30 min)
try: antes = json.loads(re.search(r"const BANCO_HORAS = (\{.*?\});", mm.group(2), re.S).group(1)).get("saldo")
except Exception: antes = None
if antes == saldo:
    print("BANCO_HORAS sem mudanca (%d tecnicos)" % len(saldo)); sinaliza(False); sys.exit(0)
if os.environ.get("DRY_RUN", "").lower() == "true":
    print("[DRY_RUN] BANCO_HORAS mudaria: %s -> %s" % (antes, saldo)); sinaliza(False); sys.exit(0)
novo = pat.sub(lambda m: m.group(1) + "  const BANCO_HORAS = " + js + ";" + m.group(3), h, count=1)
open(a.html, "w", encoding="utf-8", newline="").write(novo)
faltam = sorted((mats or set()) - set(saldo))
print("BANCO_HORAS atualizado: %d de %d tecnicos do BDH com saldo no Solides%s"
      % (len(saldo), len(mats or []), (" (sem cadastro no Solides: " + ", ".join(faltam) + ")") if faltam else ""))
sinaliza(True)
