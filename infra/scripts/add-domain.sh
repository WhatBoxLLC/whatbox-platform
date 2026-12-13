#!/usr/bin/env bash
# A site's custom domains on Azure Container Apps. Three steps, so everything except the DNS
# switch can be done ahead of go-live:
#
#   infra/scripts/add-domain.sh records <resource-group> <env> afterh.com
#       Prints the DNS records. The asuid TXT records only prove ownership: adding them changes
#       nothing about where the domain points, so they can go in at the current DNS host today.
#
#   infra/scripts/add-domain.sh add <resource-group> <env> afterh.com
#       Adds afterh.com and www.afterh.com to the public site app and app.afterh.com to the member
#       app, with no certificate yet. Live traffic is untouched: nothing reaches Azure until DNS does.
#
#   infra/scripts/add-domain.sh bind <resource-group> <env> afterh.com
#       Go-live day, after the A and CNAME records point at Azure: issues the free managed
#       certificates (a few minutes each) and switches each hostname to HTTPS.
#
#   infra/scripts/add-domain.sh remove <resource-group> <env> afterh.com
#       Takes the names off this environment's apps (for moving a domain from dev to prod).
#
# A domain with more than one dot (next.afterh.com) is treated as a subdomain: the public site on
# next.afterh.com (CNAME) and the member app on app.next.afterh.com, no www. Useful for trying the
# real sites on a new name before go-live.
#
# "admin:admin.whatboxdating.com" is the WhatBox admin address: just that one name, on the member
# app (CNAME). It is NOT a site domain, so don't list it on any site. After `bind`, run the Deploy
# workflow: it sees the bound admin address, serves the admin there and turns off /admin on site domains.
#
# Also list every domain on the site in Platform Admin (Sites > Domains), or the apps won't know
# which site a domain belongs to.
set -euo pipefail
STEP="${1:?step: records, add, bind or remove}"; RG="${2:?resource group}"; ENV="${3:?env}"
DOMAIN="${4:?domain}"; DOMAIN="${DOMAIN,,}"
# "web:<domain>" puts only the public site names on (no app.<domain>), e.g. a domain that just redirects.
web_only=false; [[ "$DOMAIN" == web:* ]] && { web_only=true; DOMAIN="${DOMAIN#web:}"; }
admin=false; [[ "$DOMAIN" == admin:* ]] && { admin=true; DOMAIN="${DOMAIN#admin:}"; }
DOMAIN="${DOMAIN#www.}"
PREFIX="${PREFIX:-whatbox}"
WEB="$PREFIX-$ENV-web"; APP="$PREFIX-$ENV-app"
# The apps' Container Apps environment: its own, or another one given by resource id in CAE_ID
# (prod runs in dev's environment while the subscription allows only one).
if [ -n "${CAE_ID:-}" ]; then CAE="$CAE_ID"; envshow() { az containerapp env show --ids "$CAE_ID" "$@"; }
else CAE="$PREFIX-$ENV-env"; envshow() { az containerapp env show -g "$RG" -n "$CAE" "$@"; }; fi

sub=false; [ "$(tr -cd . <<<"$DOMAIN" | wc -c)" -ge 2 ] && sub=true
# name|container app|validation
hosts=()
if $admin; then hosts+=("$DOMAIN|$APP|CNAME")
elif $sub; then hosts+=("$DOMAIN|$WEB|CNAME"); else hosts+=("$DOMAIN|$WEB|HTTP" "www.$DOMAIN|$WEB|CNAME"); fi
$web_only || $admin || hosts+=("app.$DOMAIN|$APP|CNAME")

fqdn() { az containerapp show -g "$RG" -n "$1" --query properties.configuration.ingress.fqdn -o tsv; }
bound() { az containerapp hostname list -g "$RG" -n "$2" --query "[?name=='$1'].bindingType | [0]" -o tsv 2>/dev/null || true; }

case "$STEP" in
records)
  id=$(az containerapp show -g "$RG" -n "$WEB" --query properties.customDomainVerificationId -o tsv)
  ip=$(envshow --query properties.staticIp -o tsv)
  webf=$(fqdn "$WEB"); appf=$(fqdn "$APP")
  echo "Add now (ownership only, changes nothing for visitors):"
  for h in "${hosts[@]}"; do n="${h%%|*}"; echo "  TXT    asuid.$n    $id"; done
  if $admin; then echo "Add this one too (a new name, so it can go in now):"
  else echo "Add on go-live day (this is the switch; lower the TTL to 300 a day before):"; fi
  for h in "${hosts[@]}"; do
    IFS='|' read -r n a v <<<"$h"; target=$([ "$a" = "$WEB" ] && echo "$webf" || echo "$appf")
    if [ "$v" = HTTP ]; then echo "  A      $n    $ip"; else echo "  CNAME  $n    $target"; fi
  done
  ;;
add)
  for h in "${hosts[@]}"; do
    IFS='|' read -r n a v <<<"$h"
    if [ -n "$(bound "$n" "$a")" ]; then echo "already added: $n -> $a"; continue; fi
    az containerapp hostname add -g "$RG" -n "$a" --hostname "$n" --output none
    echo "added $n -> $a (no certificate until go-live)"
  done
  ;;
bind)
  for h in "${hosts[@]}"; do
    IFS='|' read -r n a v <<<"$h"
    if [ "$(bound "$n" "$a")" = SniEnabled ]; then echo "already live: $n"; continue; fi
    az containerapp hostname bind -g "$RG" -n "$a" --hostname "$n" --environment "$CAE" --validation-method "$v" --output none
    echo "bound $n -> $a with a managed certificate"
  done
  if $admin; then echo "Next: run the Deploy workflow for $ENV. It serves the admin at https://$DOMAIN/admin and turns off /admin on site domains."; fi
  ;;
remove)
  for h in "${hosts[@]}"; do
    IFS='|' read -r n a v <<<"$h"
    if [ -z "$(bound "$n" "$a")" ]; then echo "not on $a: $n"; continue; fi
    az containerapp hostname delete -g "$RG" -n "$a" --hostname "$n" --yes --output none
    echo "removed $n from $a"
  done
  ;;
*) echo "unknown step $STEP (use records, add, bind or remove)" >&2; exit 2 ;;
esac
