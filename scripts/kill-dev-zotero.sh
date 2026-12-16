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
  local -a argv
  # The process may exit while we look at it
  mapfile -d '' -t argv 2>/dev/null <"/proc/$pid/cmdline" || return 1
  [ "${#argv[@]}" -gt 0 ] || return 1
  cmd="${argv[*]}"
  exe=$(basename -- "${argv[0]}")
  arg1=$(basename -- "${argv[1]:-.}")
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
