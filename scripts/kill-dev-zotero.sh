#!/usr/bin/env bash
# Stops only the Zotero instances started for plugin development (Linux).
# Counterpart of scripts/kill-dev-zotero.ps1.
#
# zotero-plugin-scaffold's default on Linux is `pkill -9 zotero`, which would
# also force-close your everyday Zotero (and its open database).
# Dev/test instances are recognised by the profile path on their command line:
# it must contain /zotero-dev/ or /.scaffold/.
set -u

dev_markers=('/zotero-dev/' '/.scaffold/')

is_dev_zotero() {
  local pid=$1 cmd exe arg1
  [ -r "/proc/$pid/cmdline" ] || return 1
  cmd=$(tr '\0' ' ' <"/proc/$pid/cmdline")
  exe=$(basename -- "$(tr '\0' '\n' <"/proc/$pid/cmdline" | sed -n 1p)")
  arg1=$(basename -- "$(tr '\0' '\n' <"/proc/$pid/cmdline" | sed -n 2p)")
  case "$exe" in
    zotero | zotero-bin) ;;
    bash | sh) [ "$arg1" = zotero ] || return 1 ;; # the `zotero` launcher script
    *) return 1 ;;
  esac
  local m
  for m in "${dev_markers[@]}"; do
    case "$cmd" in *"$m"*) return 0 ;; esac
  done
  return 1
}

descendants() {
  local child
  for child in $(pgrep -P "$1"); do
    descendants "$child"
    echo "$child"
  done
}

for pid in $(pgrep -f zotero); do
  [ "$pid" = "$$" ] && continue
  is_dev_zotero "$pid" || continue
  echo "Stopping dev Zotero (PID $pid)"
  for child in $(descendants "$pid"); do kill -9 "$child" 2>/dev/null; done
  kill -9 "$pid" 2>/dev/null
done
exit 0
