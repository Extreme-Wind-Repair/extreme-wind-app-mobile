# -*- coding: utf-8 -*-
"""
master_vagas.py -- ETAPA 1 (somente leitura): inspeciona a MASTER do mes e a VAGAS MESTRE no Dropbox
para descobrir em quais colunas entram telefone e endereco. NAO grava nada.
O log do repositorio e PUBLICO: so imprime nomes de abas e rotulos de colunas que casam com palavras-chave; nunca linhas de pessoas.
Variaveis: DROPBOX_APP_KEY/SECRET/REFRESH_TOKEN (leitura).
"""
import io, re, sys, zipfile
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from sync_diario_bordo import token, _post, _strings, _celulas, _norm, log
import json

NS = "2024164339"
ARQUIVOS = [
    ("MASTER", "2 - RH & DP/2 - MASTER/2026/12 - MASTER DEZEMBRO.xlsx"),
    ("VAGAS", "2 - RH & DP/8 - VAGAS/VAGAS MESTRE.xlsx"),
]
CHAVES = ("TEL", "CONTATO", "CELULAR", "WHATS", "ENDER", "BAIRRO", "CEP", "CIDADE", "MUNIC", "LOGRAD", "RESIDEN", "UF", "MATRIC", "NOME")

def baixar(tok, caminho):
    arg = json.dumps({"path": "ns:%s/%s" % (NS, caminho)}, ensure_ascii=True)
    dados, h = _post("https://content.dropboxapi.com/2/files/download", {"Authorization": "Bearer " + tok, "Dropbox-API-Arg": arg}, None, 180)
    return dados

def abas(z):
    wb = z.read("xl/workbook.xml").decode("utf-8")
    rels = z.read("xl/_rels/workbook.xml.rels").decode("utf-8")
    out = []
    for nm, rid in re.findall(r'<sheet [^>]*?name="([^"]*)"[^>]*?r:id="([^"]*)"', wb):
        m = re.search(r'<Relationship [^>]*?Id="%s"[^>]*?Target="([^"]*)"' % rid, rels) or re.search(r'<Relationship [^>]*?Target="([^"]*)"[^>]*?Id="%s"' % rid, rels)
        out.append((nm, "xl/" + m.group(1).lstrip("/").replace("xl/", "")))
    return out

def main():
    tok = token()
    for rotulo, cam in ARQUIVOS:
        dados = baixar(tok, cam)
        z = zipfile.ZipFile(io.BytesIO(dados))
        T = _strings(z)
        log("[%s] %d bytes" % (rotulo, len(dados)))
        for nm, p in abas(z):
            x = z.read(p).decode("utf-8")
            c = _celulas(x, T)
            linhas = sorted({r for (_, r) in c})
            achados = []
            for (col, r), v in sorted(c.items(), key=lambda k: (k[0][1], len(k[0][0]), k[0][0])):
                if r <= 12 and isinstance(v, str) and len(v) <= 40 and any(k in _norm(v) for k in CHAVES):
                    achados.append("%s%d=%s" % (col, r, v.strip()))
            log("[%s] aba '%s': %d linhas usadas; rotulos nas 12 primeiras linhas: %s" % (rotulo, nm, len(linhas), "; ".join(achados[:40]) or "-"))
    return 0

if __name__ == "__main__":
    sys.exit(main())
