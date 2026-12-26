#!/bin/sh
# Oyunu derler ve bu kullanıcının uygulama menüsüne kurar.
# Gerekenler: npm, python3, PySide6 ve QtWebEngine.
set -e
cd "$(dirname "$0")/.."
data="${XDG_DATA_HOME:-$HOME/.local/share}"
app="$data/satranc/app"

[ -d node_modules ] || npm ci
npm run build

mkdir -p "$app" "$HOME/.local/bin" "$data/applications" "$data/icons/hicolor/256x256/apps"
rm -rf "$app/www"
cp -r dist "$app/www"
cp desktop/satranc.py desktop/lan.py "$app/"
cp desktop/satranc.png "$data/icons/hicolor/256x256/apps/"

cat > "$HOME/.local/bin/satranc" <<EOF
#!/bin/sh
exec /usr/bin/python3 "$app/satranc.py" "\$@"
EOF
chmod +x "$HOME/.local/bin/satranc"

cat > "$data/applications/satranc.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Satranç
GenericName=Chess
Comment=Satranç oyunu
Exec="$HOME/.local/bin/satranc"
Icon=satranc
Terminal=false
StartupWMClass=satranc
Categories=Game;BoardGame;
EOF
echo "Kuruldu: $HOME/.local/bin/satranc"
