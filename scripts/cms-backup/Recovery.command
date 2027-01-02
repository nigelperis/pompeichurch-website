#!/bin/bash
set -eu
umask 077
cd "$HOME/Library/Application Support/Pompei Church/CMS Preview"
source bin/environment
echo "Pompei Church • CMS preview"
echo "Restore creates a new private folder. No site or database is overwritten."
echo "1. Back up now    2. Test a backup    3. Restore a copy"
echo "4. Test from Drive    5. Restore a copy from Drive"
read -r -p "Choose 1–5: " choice
case "$choice" in
  1) exec bin/daily ;;
  2) action=test; list=list ;;
  3) action=restore; list=list ;;
  4) action=cloud-test; list=cloud-list ;;
  5) action=cloud-restore; list=cloud-list ;;
  *) exit 1 ;;
esac
dates=$(node bin/vault.mjs "$list" |sort -r)
[ -n "$dates" ] || { echo "No snapshots found"; exit 1; }
echo "Choose a snapshot (UTC)"
select date in $dates; do [ -n "$date" ] && break; done
echo "Choose what to recover"
select component in all site db pdfs; do [ -n "$component" ] && break; done
node bin/vault.mjs "$action" "$date" "$component"
