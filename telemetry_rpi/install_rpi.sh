#!/usr/bin/env bash
# Instalador seguro para la estacion de telemetria Allsky + SQM (Cosmos Mataro)
# Probado para Raspbian Buster (armv7l) con Python 3.7 y Cloudflare Tunnel.
set -euo pipefail

TUNNEL_UUID="87699a35-b3aa-438e-af3f-0b7e7f0c0397"
HOSTNAME="telemetria.cosmosmataro.org"
RAW_BASE="https://raw.githubusercontent.com/diegorodriguezperegrin/besselian-explorer/main/telemetry_rpi"
APP_DIR="/home/pi/cosmos-telemetria"
CF_DIR="/etc/cloudflared"
CRED_SRC="/home/pi/${TUNNEL_UUID}.json"
CRED_DST="${CF_DIR}/${TUNNEL_UUID}.json"

if [ "$(id -u)" -ne 0 ]; then
  echo "Ejecuta este script con sudo: sudo bash install_rpi.sh"
  exit 1
fi

echo "=== 1/5 Comprobando credenciales del tunel ==="
mkdir -p "${CF_DIR}"
if [ -f "${CRED_SRC}" ]; then
  cp "${CRED_SRC}" "${CRED_DST}"
  chmod 600 "${CRED_DST}"
  echo "Credenciales copiadas a ${CRED_DST}"
elif [ -f "${CRED_DST}" ]; then
  chmod 600 "${CRED_DST}"
  echo "Credenciales ya presentes en ${CRED_DST}"
else
  echo "ERROR: No se encuentra ${CRED_SRC}"
  echo "Copia primero ${TUNNEL_UUID}.json desde Windows a /home/pi/ (por ejemplo con AnyDesk) y vuelve a ejecutar este script."
  exit 1
fi

echo "=== 2/5 Instalando servidor Python de solo lectura ==="
mkdir -p "${APP_DIR}"
curl -fsSL "${RAW_BASE}/server.py" -o "${APP_DIR}/server.py"
chmod 755 "${APP_DIR}/server.py"
chown -R pi:pi "${APP_DIR}"

echo "=== 3/5 Instalando cloudflared (ARMhf) ==="
if [ ! -x /usr/local/bin/cloudflared ]; then
  ARCH="$(uname -m)"
  if [ "${ARCH}" = "aarch64" ]; then
    CF_BIN="cloudflared-linux-arm64"
  else
    CF_BIN="cloudflared-linux-armhf"
  fi
  echo "Descargando ${CF_BIN}..."
  curl -fsSL "https://github.com/cloudflare/cloudflared/releases/latest/download/${CF_BIN}" -o /usr/local/bin/cloudflared
  chmod 755 /usr/local/bin/cloudflared
fi
/usr/local/bin/cloudflared --version

echo "=== 4/5 Configurando tunel y servicios systemd ==="
cat > "${CF_DIR}/config.yml" <<EOF
tunnel: ${TUNNEL_UUID}
credentials-file: ${CRED_DST}

ingress:
  - hostname: ${HOSTNAME}
    service: http://127.0.0.1:8085
  - service: http_status:404
EOF
chmod 644 "${CF_DIR}/config.yml"

cat > /etc/systemd/system/cosmos-telemetria-api.service <<EOF
[Unit]
Description=Cosmos Mataro Allsky + SQM Read-Only API
After=network.target

[Service]
Type=simple
User=pi
WorkingDirectory=${APP_DIR}
ExecStart=/usr/bin/python3 ${APP_DIR}/server.py
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/systemd/system/cosmos-telemetria-tunnel.service <<EOF
[Unit]
Description=Cloudflare Tunnel for ${HOSTNAME}
After=network-online.target cosmos-telemetria-api.service
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/local/bin/cloudflared tunnel --no-autoupdate --config ${CF_DIR}/config.yml run
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now cosmos-telemetria-api.service
systemctl enable --now cosmos-telemetria-tunnel.service

echo "=== 5/5 Comprobacion local ==="
sleep 2
curl -fsS http://127.0.0.1:8085/health && echo ""
systemctl --no-pager --lines=3 status cosmos-telemetria-api.service cosmos-telemetria-tunnel.service || true
echo ""
echo "Listo! Prueba ahora https://${HOSTNAME}/health desde tu navegador."
