#!/bin/bash
# First installation, from a private staging directory with a verified backup.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
[[ $EUID == 0 ]] || { echo 'Run via sudo.' >&2; exit 1; }
sha256sum -c SHA256SUMS
app=/opt/shangan-life
state=/var/lib/shangan-life
unit=/etc/systemd/system/shangan-life.service
for path in "$app" "$state" "$unit" /etc/shangan-life.env; do
    if [[ -e "$path" || -L "$path" ]]; then
        echo "Existing installation or configuration: $path. Stopping without overwriting." >&2
        exit 1
    fi
done
if getent passwd shangan-life >/dev/null || getent group shangan-life >/dev/null; then
    echo 'Existing service account. Check before continuing.' >&2
    exit 1
fi
[[ -d /run/systemd/system ]] || { echo 'systemd is required.'; exit 1; }
source /etc/os-release
echo "OS: $PRETTY_NAME"
java_major() {
    if [[ -x /usr/bin/java ]]; then
        /usr/bin/java -version 2>&1 | awk -F '"' '/version "/ {split($2,v,"."); print v[1]; exit}'
    else
        echo 0
    fi
}
if (( $(java_major) < 17 )) || ! command -v ss >/dev/null || ! command -v curl >/dev/null; then
    [[ "$ID" == ubuntu || "$ID" == debian ]] || { echo 'Requires Java 17+, curl and ss.'; exit 1; }
    export DEBIAN_FRONTEND=noninteractive
    apt-get -o Acquire::Retries=2 update -qq
    packages=()
    command -v ss >/dev/null || packages+=(iproute2)
    command -v curl >/dev/null || packages+=(curl)
    if (( $(java_major) < 17 )); then
        if apt-cache show openjdk-17-jre-headless 2>/dev/null | grep '^Version:' >/dev/null; then
            packages+=(openjdk-17-jre-headless)
        else
            packages+=(openjdk-21-jre-headless)
        fi
    fi
    apt-get -y --no-install-recommends install "${packages[@]}"
fi
(( $(java_major) >= 17 )) || { echo 'Java 17+ is required.'; exit 1; }
if [[ -n "$(ss -ltnH 'sport = :18080')" ]]; then
    echo 'Port 18080 is occupied.' >&2
    exit 1
fi
/usr/bin/java -version
useradd --system --user-group --no-create-home --home-dir "$state" --shell /usr/sbin/nologin shangan-life
install -d -m 0755 "$app"
install -o root -g root -m 0644 life.jar "$app/life.jar"
install -d -m 0700 -o shangan-life -g shangan-life "$state" "$state/data"
install -o shangan-life -g shangan-life -m 0600 life.mv.db "$state/data/life.mv.db"
cmp life.mv.db "$state/data/life.mv.db"
install -o root -g root -m 0644 shangan-life.service "$unit"
systemctl daemon-reload
systemctl start shangan-life.service
url=http://127.0.0.1:18080
for attempt in {1..60}; do
    if curl -fs --max-time 3 "$url/" >/dev/null &&
       [[ $(curl -s --max-time 3 -o /dev/null -w '%{http_code}' "$url/api/plan") == 401 ]] &&
       [[ $(curl -s --max-time 3 -o /dev/null -w '%{http_code}' "$url/api/recruitment") == 401 ]]; then
        systemctl enable shangan-life.service
        ss -ltnH 'sport = :18080'
        systemctl is-active shangan-life.service
        echo 'SHANGAN_READY'
        exit 0
    fi
    sleep 1
done
echo 'Startup failed. Check journalctl -u shangan-life.service.' >&2
exit 1
