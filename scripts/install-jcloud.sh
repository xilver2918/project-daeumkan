#!/usr/bin/env bash
set -euo pipefail

stage=$1
http_port=$2
case "$stage" in /tmp/daeumkan-*) ;; *) printf 'Invalid staging path\n' >&2; exit 1 ;; esac
[[ "$http_port" =~ ^[0-9]+$ ]] && (( http_port > 0 && http_port < 65536 ))
test -f "$stage/dist/index.html"
sudo -n true

config=/etc/nginx/sites-available/daeumkan
webroot=/var/www/daeumkan
new_nginx=0
if command -v nginx >/dev/null; then
    if test -f "$config"; then
        grep -q '^# Managed by project-daeumkan deployment\.$' "$config" || {
            printf 'An existing daeumkan config is not managed by this project. Stopped.\n' >&2; exit 2;
        }
    elif test -d /etc/nginx/sites-enabled && test -n "$(find /etc/nginx/sites-enabled -mindepth 1 -maxdepth 1 -print -quit)"; then
        printf 'Existing Nginx sites found. No server settings were changed.\n' >&2
        sudo nginx -T 2>&1
        exit 2
    fi
else
    if test -n "$(ss -H -ltn "sport = :$http_port")"; then
        printf 'HTTP port is already occupied. No service was changed.\n' >&2; exit 2
    fi
    new_nginx=1
fi
if test -e "$webroot" && ! test -f "$config"; then
    printf 'Existing webroot found without this project config. Stopped.\n' >&2; exit 2
fi

if (( new_nginx )); then
    sudo apt-get update
    sudo env DEBIAN_FRONTEND=noninteractive apt-get install -y nginx curl
fi
sudo install -d -m 755 "$webroot"
sudo cp -R "$stage/dist/." "$webroot/"
sed "s/listen 80 default_server;/listen $http_port default_server;/" "$stage/deploy/nginx-daeumkan.conf" > "$stage/daeumkan.conf"
sudo install -m 644 "$stage/daeumkan.conf" "$config"
if (( new_nginx )) && test -L /etc/nginx/sites-enabled/default; then
    sudo unlink /etc/nginx/sites-enabled/default
fi
sudo ln -sfn "$config" /etc/nginx/sites-enabled/daeumkan
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx

printf '\nDeployed revision: '
cat "$stage/dist/deploy-revision.txt"
printf '\nLocal HTTP response:\n'
curl --fail --silent --show-error --head "http://127.0.0.1:$http_port/"
missing_status=$(curl --silent --output /dev/null --write-out '%{http_code}' "http://127.0.0.1:$http_port/assets/__missing_asset__.js")
test "$missing_status" = 404
printf 'Missing asset response: %s\n' "$missing_status"
printf '\nListening sockets:\n'
ss -ltn
printf '\nFirewall status (no firewall rules changed):\n'
if command -v ufw >/dev/null; then sudo ufw status; fi
