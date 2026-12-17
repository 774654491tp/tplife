#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
sha256sum -c SHA256SUMS
app=/opt/shangan-life/life.jar
db=/var/lib/shangan-life/data/life.mv.db
seed=/var/lib/shangan-life/data/admin.initial.hash
unit=shangan-life.service
base=http://127.0.0.1:18080
[[ $EUID == 0 && -f "$app" && -f "$db" && ! -e "$seed" ]]
systemctl is-active --quiet "$unit"
# This is a one-time upgrade from the single-user release.
[[ $(curl --max-time 10 -s -o /dev/null -w '%{http_code}' "$base/api/plan") == 200 ]]
backup=$(mktemp -d /root/shangan-before-accounts.XXXXXXXX)
echo "BACKUP $backup"
cp -p "$app" "$backup/life.jar"
install -m 0644 life.jar "$app.next"
systemctl stop "$unit"
ready=0
restore(){
    trap - EXIT
    echo 'Rolling back'
    systemctl stop "$unit"
    if (( ready )); then
        cp -p "$backup/life.mv.db" "$db"
        cp -p "$backup/life.jar" "$app"
    fi
    if [[ -f "$seed" ]]; then unlink "$seed"; fi
    systemctl start "$unit"
    echo 'ROLLED_BACK'
    exit 1
}
trap restore EXIT
cp -p "$db" "$backup/life.mv.db"
cmp "$db" "$backup/life.mv.db"
ready=1
install -o shangan-life -g shangan-life -m 0600 admin.initial.hash "$seed"
mv "$app.next" "$app"
systemctl start "$unit"
for attempt in {1..60}; do
    if curl -fs --max-time 3 "$base/" >/dev/null 2>&1 &&
       [[ $(curl -s -o /dev/null -w '%{http_code}' "$base/api/auth/me") == 401 ]] &&
       [[ $(curl -s -o /dev/null -w '%{http_code}' "$base/api/plan") == 401 ]] &&
       [[ $(curl -s -o /dev/null -w '%{http_code}' "$base/api/recruitment") == 401 ]]; then
        systemctl is-active --quiet "$unit"
        unlink "$seed"
        trap - EXIT
        echo 'ACCOUNT_SERVICE_READY'
        exit 0
    fi
    sleep 1
done
exit 1
