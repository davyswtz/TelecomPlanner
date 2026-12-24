#!/usr/bin/env python3
"""Gera as páginas estáticas da demo a partir do app rodando (APP_URL)."""
import os
import re
import shutil
import subprocess
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "demo"
BASE = os.environ.get("APP_URL", "http://127.0.0.1:8000").rstrip("/")

# rota -> arquivo (a tela de login vira a entrada da demo)
PAGES = {
    "login": "index.html",
    **{r: f"{r}.html" for r in (
        "dashboard tarefas agenda rompimento troca-de-poste troca-de-etiqueta "
        "otimizacao-de-rede atendimento correcao-de-sinal manutencao-corretiva "
        "certificacao-postes ordem-de-servico correcao-de-dados usuarios "
        "configuracoes mensagens buscar-caixa"
    ).split()},
}


def rewrite(text: str) -> str:
    """Troca URLs do servidor por caminhos relativos (funciona em subpasta)."""
    text = text.replace(BASE.replace("/", "\\/"), ".").replace(BASE, ".")
    text = re.sub(r"\?v=\d+", "", text)
    text = re.sub(r"(['\"`])/(js|json)/", r"\1./\2/", text)
    for route, file in PAGES.items():
        text = re.sub(rf"(['\"`])/{route}(?=['\"`?#])", rf"\g<1>{file}", text)
    return re.sub(r"href=([\"'])/\1", r"href=\1index.html\1", text)


def login_demo(html: str) -> str:
    """Deixa o login da demo preenchido."""
    for field, value in (("username", "demo"), ("password", "demo123")):
        html = re.sub(rf'(<input\b[^>]*\bid="{field}")', rf'\1 value="{value}"', html, count=1)
    return html


MODULE = re.compile(r'<script type="module"(?: src="([^"]+)")?>(.*?)</script>', re.S)

IMPORT = re.compile(r"^[ \t]*import\b[^;]*;", re.M)


def bundle_modules(html: str, page: str) -> str:
    """Junta os módulos da página num script comum, para abrir sem servidor."""
    modules = MODULE.findall(html)
    if not modules:
        return html

    temp, imports = [], []
    for i, (src, code) in enumerate(modules):
        if not src:
            src = f"./__m{i}.js"
            # await no topo não existe fora de módulo: o corpo vai numa função async.
            top = IMPORT.findall(code)
            body = IMPORT.sub("", code)
            (DEMO / src).write_text("\n".join(top) + "\n(async () => {" + body + "})();\n")
            temp.append(DEMO / src)
        imports.append(f'import "{src}";')
    entry = DEMO / "__entry.js"
    entry.write_text("\n".join(imports))
    temp.append(entry)

    subprocess.run(
        ["npx", "--yes", "esbuild", str(entry), "--bundle", "--format=iife",
         "--log-level=warning", f"--outfile={DEMO}/js/pages/{page}.js"],
        check=True,
    )
    for path in temp:
        path.unlink()

    html = MODULE.sub("", html)
    head, tail = html.rsplit("</body>", 1)
    return f'{head}<script src="./js/pages/{page}.js"></script>\n</body>{tail}'


def main() -> None:
    shutil.rmtree(DEMO / "js", ignore_errors=True)
    shutil.copytree(ROOT / "public" / "js", DEMO / "js")
    for js in (DEMO / "js").rglob("*.js"):
        js.write_text(rewrite(js.read_text()))
    shutil.copy(ROOT / "public" / "favicon.ico", DEMO / "favicon.ico")

    scripts = '<head>\n<script src="demo-data.js"></script>\n<script src="mock-api.js"></script>'
    for route, file in PAGES.items():
        with urllib.request.urlopen(f"{BASE}/{route}") as response:
            html = response.read().decode()
        html = rewrite(html).replace("<head>", scripts, 1)
        if route == "login":
            html = login_demo(html)
        html = bundle_modules(html, Path(file).stem)
        (DEMO / file).write_text(html)
        print("ok", file)
    (DEMO / ".nojekyll").touch()


if __name__ == "__main__":
    main()
