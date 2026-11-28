#!/usr/bin/env bash
# Instala ou atualiza o mod herdr-ai-office no Herdr app deste computador.
#
#   ./install.sh            copia o mod deste repositório para a pasta de mods do Herdr
#   ./install.sh --update   antes, baixa a última versão (git pull)
#   ./install.sh --remove   tira o mod do Herdr
#
# Rode no computador onde a janela do Herdr abre. Não precisa reiniciar o Herdr.
set -euo pipefail

NAME="herdr-ai-office"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$REPO/mods/$NAME"
# A mesma regra do Herdr: HERDR_APP_HOME, senão XDG_CONFIG_HOME/herdr-app, senão ~/.config/herdr-app.
APP_HOME="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}"
DEST="$APP_HOME/mods/$NAME"

case "${1:-}" in
  "") ;;
  --update)
    echo "Baixando a última versão..."
    git -C "$REPO" pull --ff-only
    ;;
  --remove)
    if [ -d "$DEST" ]; then rm -r "$DEST"; echo "Removido: $DEST"; else echo "O mod não está instalado em $DEST"; fi
    exit 0
    ;;
  -h|--help) sed -n '2,8p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) echo "Opção desconhecida: $1 (use --update, --remove ou --help)" >&2; exit 2 ;;
esac

if [ ! -f "$SRC/main.js" ]; then echo "Não achei o mod em $SRC" >&2; exit 1; fi
if [ ! -d "$APP_HOME" ]; then
  echo "Não achei a pasta do Herdr app em $APP_HOME." >&2
  echo "Abra o Herdr uma vez neste computador, ou aponte HERDR_APP_HOME para a pasta dele." >&2
  exit 1
fi

# Copia para uma pasta ao lado e troca de uma vez: o Herdr nunca lê o mod pela metade, e arquivo que saiu do
# repositório não sobra na instalação.
mkdir -p "$APP_HOME/mods"
TMP="$APP_HOME/mods/.$NAME.tmp.$$"
trap 'rm -rf "$TMP"' EXIT
cp -R "$SRC" "$TMP"
if [ -d "$DEST" ]; then rm -r "$DEST"; WHAT="Atualizado"; else WHAT="Instalado"; fi
mv "$TMP" "$DEST"
echo "$WHAT: $DEST"

if command -v herdr-app >/dev/null 2>&1; then
  if herdr-app check "$DEST"; then echo "O Herdr carregou o mod sem erro."; else echo "O 'herdr-app check' apontou erro (acima)." >&2; exit 1; fi
else
  echo "Não achei o comando 'herdr-app' para conferir o mod; ele deve aparecer no Herdr mesmo assim."
fi
echo "Para abrir: paleta de comandos (Cmd+Shift+P no Mac) > \"Escritório virtual\"."
