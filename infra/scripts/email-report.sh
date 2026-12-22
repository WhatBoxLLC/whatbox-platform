#!/usr/bin/env bash
# Are sign-in codes arriving? Read-only, and prints counts only: workflow logs can be read by anyone who
# can see the repository, so no address (not even a masked one) and no small mail domain is ever shown.
#
#   infra/scripts/email-report.sh <resource-group> <env> [days]
#
# prod: Azure's own delivery counts per sending domain (Communication Services metrics, kept 93 days).
# dev:  the API logs. Prod's apps run in dev's Container Apps environment for now, so its log lines are in
#       dev's workspace, which only the dev deploy identity can read.
set -euo pipefail
RG="${1:?resource group}"; ENV="${2:?env}"; DAYS="${3:-14}"
[[ "$DAYS" =~ ^[0-9]+$ ]] || { echo "days must be a number"; exit 2; }
PREFIX="${PREFIX:-whatbox}"

ACS=$(az communication list -g "$RG" --query "[0].name" -o tsv 2>/dev/null)
acsid=$(az communication show -n "$ACS" -g "$RG" --query id -o tsv 2>/dev/null)
echo "## Provider and log settings"
for p in Microsoft.Insights Microsoft.EventGrid; do echo "$p: $(az provider show -n $p --query registrationState -o tsv 2>&1 | tail -1)"; done
echo "Email log setting: $(az monitor diagnostic-settings list --resource "$acsid" --query "[].name" -o tsv 2>&1 | tail -1)"
echo "Linked senders:"; az communication show -n "$ACS" -g "$RG" --query "linkedDomains || properties.linkedDomains" -o tsv 2>/dev/null | sed 's|.*/|  |'

echo; echo "## Delivery results by sending domain, last $DAYS days"
start=$(date -u -d "$DAYS days ago" +%Y-%m-%dT%H:%M:%SZ)
end=$(date -u +%Y-%m-%dT%H:%M:%SZ)
metric() { # dimensions...
  local f="" d; for d in "$@"; do f+="${f:+ and }$d eq '*'"; done
  az monitor metrics list --resource "$acsid" --metric DeliveryStatusUpdate --start-time "$start" --end-time "$end" --interval P1D \
    --aggregation Count --filter "$f" --top 500 -o json 2>&1 || true
}
show() { jq -r '.value[]?.timeseries[]? | [([.data[].count // 0] | add), (.metadatavalues | sort_by(.name.value) | map("\(.name.value)=\(.value)") | join("  "))] | select(.[0] > 0) | @tsv' 2>/dev/null | sort -rn; }
out=$(metric SenderDomain MessageStatus); r=$(show <<<"$out"); [ -n "$r" ] && echo "$r" || head -c 600 <<<"$out"
echo; echo "## Reasons (mail server answers), last $DAYS days"
out=$(metric SenderDomain MessageStatus SmtpStatusCode EnhancedSmtpStatusCode); r=$(show <<<"$out"); [ -n "$r" ] && echo "$r" || head -c 600 <<<"$out"

echo; echo "## API log: codes handed to Azure"
wscid=$(az monitor log-analytics workspace show -g "$RG" -n "$PREFIX-$ENV-logs" --query customerId -o tsv)
az extension add --name log-analytics --allow-preview true --only-show-errors 2>/dev/null || true
q() { az monitor log-analytics query -w "$wscid" -o json --analytics-query "$1" 2>&1 | grep -v '^WARNING' > /tmp/q.json || true
  jq -r '.[] | del(.TableName) | to_entries | map("\(.key)=\(.value)") | join("  ")' /tmp/q.json 2>/dev/null || head -c 400 /tmp/q.json; }
base="ContainerAppConsoleLogs_CL
  | where TimeGenerated > ago(${DAYS}d) and ContainerAppName_s endswith '-api' and Log_s has '[notify]'
  | extend p = extract_all(@'\[notify\] (\S+) email (\S+)@(\S+) from @(\S+) (accepted|FAILED)', Log_s)[0]
  | where isnotempty(p)
  | extend app=ContainerAppName_s, site=tostring(p[0]), who=strcat(p[1],'@',p[2]), host=tolower(tostring(p[2])), sender=tostring(p[3]), result=tostring(p[4])
  | extend provider=case(host in ('gmail.com','googlemail.com'),'gmail', host in ('yahoo.com','ymail.com','rocketmail.com','aol.com'),'yahoo/aol', host in ('outlook.com','hotmail.com','live.com','msn.com'),'microsoft', host in ('icloud.com','me.com','mac.com'),'icloud','other')"
echo "### By site, sender and result"
q "$base | summarize codes=count(), from_=min(TimeGenerated), to_=max(TimeGenerated) by app, site, sender, result | order by app, codes desc"
echo "### By site and mail provider"
q "$base | where app has 'prod' | summarize codes=count() by site, provider | order by site asc, codes desc"
echo "### Busiest hours (each sender may send about 100 an hour until Azure raises it)"
q "$base | where app has 'prod' | summarize codes=count() by sender, hour=bin(TimeGenerated, 1h) | order by codes desc | take 5"
echo "### Failed sends, by reason (addresses removed)"
q "$base | where result == 'FAILED' | extend why=substring(replace_regex(extract('FAILED (.*)', 1, Log_s), @'\S+@\S+', '(address)'), 0, 200)
  | summarize n=count(), latest=max(TimeGenerated) by app, site, why | order by n desc | take 30"
