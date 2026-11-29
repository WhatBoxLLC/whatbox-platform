#!/usr/bin/env bash
# Sign-in code email: each site sends from its own verified domain (DoNotReply@mail.afterh.com)
# instead of Azure's shared AzureManagedDomain sender, which mail providers often filter and which
# Azure caps at a handful of emails an hour.
#
# The sender is a subdomain (mail.<site>), so none of the records touch the site's existing mail,
# SPF or MX records at the root of the domain.
#
#   infra/scripts/email-domain.sh check   <resource-group> <env>
#       Recent send errors from the API and delivery results from Communication Services.
#       Also turns on Communication Services' email logs (once), so delivery can be checked.
#   infra/scripts/email-domain.sh records <resource-group> <env> afterh.com [...]
#       Creates mail.<domain> in the email service if missing and prints the DNS records to add.
#   infra/scripts/email-domain.sh verify  <resource-group> <env> afterh.com [...]
#       After the records are in DNS: asks Azure to check them, then shows each record's state.
#   infra/scripts/email-domain.sh link    <resource-group> <env> afterh.com [...]
#       Once a domain is verified: adds DoNotReply, links it to Communication Services, and points
#       the API at it, so that site's codes come from it. Domains not yet verified are skipped.
#       The deploy workflow reads the links and senders back, so a redeploy keeps them.
#   infra/scripts/email-domain.sh events  <resource-group> <env>
#       Sends Azure's delivery report for every email to the API (Event Grid), so hard bounces mark the
#       member's address bad and announcements skip it. Run once per environment, after a deploy that
#       includes the bounce handling. Safe to re-run.
set -euo pipefail
STEP="${1:?step: check, records, verify, link or events}"; RG="${2:?resource group}"; ENV="${3:?env}"; shift 3
PREFIX="${PREFIX:-whatbox}"
SVC="$PREFIX-$ENV-email"; API="$PREFIX-$ENV-api"
ACS=$(az communication list -g "$RG" --query "[0].name" -o tsv)
sub() { local d="${1,,}"; d="${d#www.}"; echo "mail.$d"; }
dom() { az communication email domain "$@" --email-service-name "$SVC" -g "$RG"; }

case "$STEP" in
check)
  echo "## Email domains in $SVC"
  az communication email domain list --email-service-name "$SVC" -g "$RG" \
    --query "[].{domain:name, management:domainManagement, sender:mailFromSenderDomain}" -o table
  echo
  echo "## Linked to $ACS"
  az communication show -n "$ACS" -g "$RG" --query "linkedDomains || properties.linkedDomains" -o tsv | sed 's|.*/||'
  echo
  echo "## API sender setting"
  az containerapp show -n "$API" -g "$RG" --query "properties.template.containers[0].env[?name=='ACS_EMAIL_FROM_JSON'].value | [0]" -o tsv
  echo
  echo "## API log: email lines, last 24 hours (addresses are masked in the log)"
  cae=$(az containerapp show -n "$API" -g "$RG" --query properties.managedEnvironmentId -o tsv)
  ws=$(az containerapp env show --ids "$cae" --query properties.appLogsConfiguration.logAnalyticsConfiguration.customerId -o tsv)
  az monitor log-analytics query -w "$ws" -o tsv --analytics-query "
    ContainerAppConsoleLogs_CL
    | where TimeGenerated > ago(24h) and ContainerAppName_s == '$API'
    | where Log_s has_any ('notify', 'email', 'Email', 'ACS', 'sender', 'Throttl', '429', 'TooManyRequests', 'Error')
    | project TimeGenerated, Log_s | order by TimeGenerated desc | take 60" 2>&1 | cut -c1-400 || echo "(could not read the API log)"
  echo "### Live API log (last 300 lines, email-related)"
  az containerapp logs show -n "$API" -g "$RG" --type console --tail 300 --format text 2>&1 \
    | grep -iE 'notify|email|acs|sender|throttl|429|toomany|error' | tail -60 | cut -c1-400 || echo "(nothing matched)"
  echo
  echo "## Communication Services email logs"
  acsid=$(az communication show -n "$ACS" -g "$RG" --query id -o tsv)
  wsid=$(az monitor log-analytics workspace show -g "$RG" -n "$PREFIX-$ENV-logs" --query id -o tsv)
  if ! az provider show -n Microsoft.Insights --query registrationState -o tsv 2>/dev/null | grep -q Registered; then
    az provider register -n Microsoft.Insights -o none 2>&1 || echo "Couldn't register Microsoft.Insights (needs subscription Owner/Contributor)."
    echo "Microsoft.Insights is being registered for this subscription; run email-check again in a few minutes for delivery logs."
  elif ! existing=$(az monitor diagnostic-settings list --resource "$acsid" --query "[?name=='email-logs'].name" -o tsv 2>&1); then
    echo "Couldn't read the email log settings yet: $existing"
  elif [ -z "$existing" ]; then
    az monitor diagnostic-settings create --resource "$acsid" -n email-logs --workspace "$wsid" -o none --logs '[
      {"category":"EmailSendMailOperational","enabled":true},
      {"category":"EmailStatusUpdateOperational","enabled":true}]' || true
    echo "Turned on just now. Delivery results appear for emails sent from now on (allow 10 minutes)."
  else
    wscid=$(az monitor log-analytics workspace show -g "$RG" -n "$PREFIX-$ENV-logs" --query customerId -o tsv)
    echo "### Delivery results by sender, last 24 hours"
    az monitor log-analytics query -w "$wscid" -o table --analytics-query "
      ACSEmailStatusUpdateOperational
      | where TimeGenerated > ago(24h) and isnotempty(DeliveryStatus)
      | summarize emails=count(), last=max(TimeGenerated) by SenderDomain, DeliveryStatus, SmtpStatusCode, EnhancedSmtpStatusCode, RecipientMailServerHostName
      | order by last desc" 2>&1 || true
    echo "### Throttled or failed sends, last 24 hours"
    az monitor log-analytics query -w "$wscid" -o table --analytics-query "
      ACSEmailSendMailOperational
      | where TimeGenerated > ago(24h)
      | summarize sends=count(), last=max(TimeGenerated) by ResultType, ResultSignature
      | order by last desc" 2>&1 || true
  fi
  ;;
records)
  for d in "$@"; do
    m=$(sub "$d")
    if [ -z "$(dom list --query "[?name=='$m'].name" -o tsv)" ]; then
      dom create --domain-name "$m" --location global --domain-management CustomerManaged --user-engmnt-tracking Disabled -o none
    fi
    echo "## $m  (add these at the DNS host for ${m#mail.})"
    # Names exactly as Azure gives them (Azure shows them relative to the domain being verified).
    dom show --domain-name "$m" -o json --query verificationRecords | jq -r '
      to_entries[] | "  \(.key)\t\(.value.type)\tname=\(.value.name)\tvalue=\(.value.value)\tttl=\(.value.ttl // 3600)"'
    echo
  done
  ;;
verify)
  for d in "$@"; do
    m=$(sub "$d")
    for t in Domain SPF DKIM DKIM2; do
      dom initiate-verification --domain-name "$m" --verification-type "$t" -o none 2>/dev/null || true
    done
  done
  sleep 60
  for d in "$@"; do
    m=$(sub "$d")
    echo "## $m"
    dom show --domain-name "$m" --query "verificationStates.{Domain:Domain.status, SPF:SPF.status, DKIM:DKIM.status, DKIM2:DKIM2.status}" -o table
  done
  ;;
link)
  linked=$(az communication show -n "$ACS" -g "$RG" --query "linkedDomains || properties.linkedDomains" -o tsv)
  from=$(az containerapp show -n "$API" -g "$RG" --query "properties.template.containers[0].env[?name=='ACS_EMAIL_FROM_JSON'].value | [0]" -o tsv)
  [ -n "$from" ] || from='{}'
  for d in "$@"; do
    m=$(sub "$d"); root="${m#mail.}"
    states() { dom show --domain-name "$m" --query "[verificationStates.Domain.status, verificationStates.SPF.status, verificationStates.DKIM.status, verificationStates.DKIM2.status]" -o tsv | tr '\n\t' '  '; }
    st=$(states)
    if [ "$(tr -s ' ' '\n' <<<"$st" | grep -cx Verified)" != 4 ]; then
      # Not all verified yet: ask Azure to check the records that aren't (each check waits for its result).
      i=0
      for t in Domain SPF DKIM DKIM2; do
        i=$((i+1)); [ "$(cut -d' ' -f$i <<<"$st")" = Verified ] && continue
        dom initiate-verification --domain-name "$m" --verification-type "$t" -o none 2>&1 | grep -v WARNING || true
      done
      st=$(states)
    fi
    if [ "$(tr -s ' ' '\n' <<<"$st" | grep -cx Verified)" != 4 ]; then echo "$m not verified yet ($st), skipped"; continue; fi
    if [ -z "$(az communication email domain sender-username list --email-service-name "$SVC" -g "$RG" --domain-name "$m" --query "[?name=='donotreply'||name=='DoNotReply'].name" -o tsv)" ]; then
      az communication email domain sender-username create --email-service-name "$SVC" -g "$RG" --domain-name "$m" \
        --sender-username DoNotReply --username DoNotReply -o none
    fi
    id=$(dom show --domain-name "$m" --query id -o tsv)
    grep -qiF "$id" <<<"$linked" || linked="$linked"$'\n'"$id"
    # Keyed by domain, and by the site id (site_<name>) for API builds that look senders up by id.
    from=$(jq -c --arg k "$root" --arg id "site_${root%%.*}" --arg v "DoNotReply@$m" '.[$k] = $v | .[$id] = $v' <<<"$from")
    echo "$m verified: codes for $root now come from DoNotReply@$m"
  done
  # Admin codes go to WhatBox staff: send them from the first verified site domain unless set.
  from=$(jq -c 'if has("admin") then . else (to_entries | map(select(.key != "*" and .key != "admin" and (.key | startswith("site_") | not))) | .[0].value // empty) as $a | if $a then .admin = $a else . end end' <<<"$from")
  ids=$(grep -v '^$' <<<"$linked" | sort -u | tr '\n' ' ')
  # shellcheck disable=SC2086
  az communication update -n "$ACS" -g "$RG" --linked-domains $ids -o none
  az containerapp update -n "$API" -g "$RG" --set-env-vars "ACS_EMAIL_FROM_JSON=$from" -o none
  echo "API senders: $from"
  ;;
events)
  if ! az provider show -n Microsoft.EventGrid --query registrationState -o tsv 2>/dev/null | grep -q Registered; then
    az provider register -n Microsoft.EventGrid --wait -o none
  fi
  acs_id=$(az communication show -n "$ACS" -g "$RG" --query id -o tsv)
  fqdn=$(az containerapp show -n "$API" -g "$RG" --query properties.configuration.ingress.fqdn -o tsv)
  kv=$(az keyvault list -g "$RG" --query "[0].name" -o tsv)
  key=$(az keyvault secret show --vault-name "$kv" -n mail-events-key --query value -o tsv)
  [ -n "$key" ] || { echo "No mail-events-key in $kv yet: deploy this environment first."; exit 1; }
  # The API answers Event Grid's validation handshake only once it runs a build with bounce handling.
  code=$(curl -s -o /dev/null -w '%{http_code}' -X POST "https://$fqdn/v1/hooks/email-events?key=$key" -H 'Content-Type: application/json' -d '[]')
  [ "$code" = 200 ] || { echo "The API at $fqdn doesn't take delivery reports yet (HTTP $code). Deploy the latest main first."; exit 1; }
  topic="$PREFIX-$ENV-acs-events"
  az eventgrid system-topic show -n "$topic" -g "$RG" -o none 2>/dev/null || \
    az eventgrid system-topic create -n "$topic" -g "$RG" --location global --topic-type Microsoft.Communication.CommunicationServices --source "$acs_id" -o none
  az eventgrid system-topic event-subscription delete -n email-delivery --system-topic-name "$topic" -g "$RG" --yes -o none 2>/dev/null || true
  az eventgrid system-topic event-subscription create -n email-delivery --system-topic-name "$topic" -g "$RG" \
    --endpoint "https://$fqdn/v1/hooks/email-events?key=$key" --endpoint-type webhook \
    --included-event-types Microsoft.Communication.EmailDeliveryReportReceived \
    --max-delivery-attempts 30 --event-ttl 1440 -o none
  echo "Delivery reports from $ACS now go to https://$fqdn/v1/hooks/email-events (key hidden)."
  ;;
*) echo "unknown step: $STEP"; exit 2 ;;
esac
