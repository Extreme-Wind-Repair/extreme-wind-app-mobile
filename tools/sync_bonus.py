#!/usr/bin/env python3
"""Atualiza o bloco BONUS_SEMANAL de www/dashboard-reuniao-diaria.html a partir do Apps Script
"Bonus Reuniao Diaria (GitHub)" (web app que le a planilha Google "Bonus", somente leitura, e devolve o JSON pronto, sem CPF).
Regra: Robson, 06/10/2026 (5 ultimas semanas; a semana nova so entra na 1a quinta apos o fim dela - calculado no Apps Script).
Env: BONUS_URL (URL do web app com a chave), DRY_RUN=true|false. Saida: changed=true|false em $GITHUB_OUTPUT."""
import os, re, sys, json, urllib.request

HTML = "www/dashboard-reuniao-diaria.html"
url = os.environ.get("BONUS_URL", "").strip()
dry = os.environ.get("DRY_RUN", "false").lower() == "true"

def saida(ch):
    p = os.environ.get("GITHUB_OUTPUT")
    if p:
        with open(p, "a") as f:
            f.write("changed=%s\n" % ("true" if ch else "false"))

def erro(msg):
    print("[ERRO] " + msg); saida(False); sys.exit(1)

if not url:
    print("BONUS_URL ainda nao configurado (segredo do GitHub) - nada a fazer."); saida(False); sys.exit(0)
try:
    req = urllib.request.Request(url, headers={"User-Agent": "extreme-wind-sync-bonus"})
    txt = urllib.request.urlopen(req, timeout=90).read().decode("utf-8")
    dados = json.loads(txt)
except Exception as e:
    erro("falha ao ler o Apps Script: %s" % type(e).__name__)
if "erro" in dados:
    erro("Apps Script respondeu: %s" % dados["erro"])
sem, pes = dados.get("semanas"), dados.get("pessoas")
if not isinstance(sem, list) or not sem or not isinstance(pes, dict) or not pes or not dados.get("atualizado"):
    erro("resposta fora do formato esperado")
for s in sem:
    if not all(k in s for k in ("s", "p", "parcial")):
        erro("semana fora do formato")
js = json.dumps(dados, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
if re.search(r"\d{3}\.\d{3}\.\d{3}-\d{2}|\b\d{11}\b", js):
    erro("possivel CPF no bloco - nada foi gravado")

h = open(HTML, encoding="utf-8").read()
pat = re.compile(r"(/\* BONUS_SEMANAL:INICIO[^\n]*\*/\n)(.*?)(\n\s*/\* BONUS_SEMANAL:FIM \*/)", re.S)
if not pat.search(h):
    erro("marcadores BONUS_SEMANAL nao encontrados no HTML")
novo = pat.sub(lambda m: m.group(1) + "  const BONUS_SEMANAL = " + js + ";" + m.group(3), h, count=1)
if novo == h:
    print("Bonus sem mudanca."); saida(False); sys.exit(0)
print("BONUS_SEMANAL atualizado: %d pessoas, semanas %s, atualizado %s" % (len(pes), ",".join(s["s"] for s in sem), dados["atualizado"]))
if dry:
    print("DRY_RUN: nada gravado."); saida(False); sys.exit(0)
open(HTML, "w", encoding="utf-8").write(novo)
saida(True)
