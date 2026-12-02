# Site domains: set up ahead, switch on go-live day

Sites: afterh.com, hfriends.com, datealittle.com. Each one uses three names on Azure:

| Name | Serves | Go-live record |
|---|---|---|
| `afterh.com` | Public site (`whatbox-<env>-web`) | A → the environment's IP |
| `www.afterh.com` | Public site | CNAME → `whatbox-<env>-web.<env domain>` |
| `app.afterh.com` | Member app and admin (`whatbox-<env>-app`) | CNAME → `whatbox-<env>-app.<env domain>` |

All steps run from GitHub → Actions → **Custom domains** → Run workflow (pick environment and step).
`infra/scripts/add-domain.sh` does the same from Cloud Shell.

## Ahead of go-live (no effect on the live sites)

1. **records**: prints every record for each domain.
2. At the current DNS host, add only the **TXT** records it lists:
   `asuid`, `asuid.www` and `asuid.app` for each domain. They prove ownership and change nothing
   about where the domain points. Leave the A, CNAME and MX records alone.
3. **add**: adds the names to the apps with no certificate. Azure holds them ready; nobody reaches
   Azure on those names until DNS points there.
4. In Platform Admin → Sites, check each site lists its domain (for example `afterh.com`). The apps
   use that list to pick the site and to allow `https://app.afterh.com` to call the API.
5. Optional: try a site on a real name before go-live with a new subdomain, for example
   `next.afterh.com` and `app.next.afterh.com`. Add those two CNAMEs and their `asuid.` TXT records
   (new names, so nothing live changes), add `next.afterh.com` to the site's domains in Platform
   Admin, then run **add** and **bind** with `next.afterh.com`.

Redeploys keep every added domain and certificate (the deploy workflow reads them back first).

## Moving DNS to GoDaddy

When the nameservers move from SmarterASP to GoDaddy, copy every record across, including the
`asuid` TXT records and the mail (MX, SPF, DKIM) records, so nothing is lost in the move.

## Go-live day

1. A day before: lower the TTL on the existing A and CNAME records to 300 seconds.
2. Final data import and checks on the Azure side.
3. Change the records to the go-live values from step 1 above (A for the bare domain, CNAME for
   `www` and `app`). This is the switch.
4. Run **bind** for the domain. It issues the free managed certificates (a few minutes per name).
   Until a name's certificate is issued, HTTPS on that name shows a certificate warning, so run
   bind right after the records change, and switch one site at a time.
5. Run **status**: every name should show `SniEnabled`.
6. Check `https://afterh.com`, `https://www.afterh.com` and `https://app.afterh.com` sign-in.
7. Rollback: put the old A/CNAME values back. The old hosting keeps working until it's cancelled.

## Go-live runs on prod (decided 2026-11-28)

1. Cloud Shell: `infra/scripts/setup-azure.sh prod`, then add the printed values to the GitHub
   `prod` environment (same as dev).
2. Actions → Deploy to Azure → environment `prod`, with your email in the admin box. The first
   prod deploy also creates AfterH, HFriends and DateALittle (no members) and makes you Platform Admin.
3. Import the real data into prod.
4. Custom domains → **records** on prod. If the TXT value differs from dev's, add those TXT records too.
5. Custom domains → **remove** on dev, then **add** on prod.
6. Go-live day steps above, using prod's A/CNAME values from step 4.

### For now: prod runs in dev's Container Apps environment

The subscription currently allows only one Container Apps environment, so prod's three apps run in
`whatbox-dev-env` (prod still has its own database, Key Vault, storage, registry and identity). The
prod deploy identity has Contributor on that one environment only. When Azure raises the limit,
set the GitHub `prod` variable `AZURE_SHARED_ENVIRONMENT_ID` to `none`, run **Custom domains → remove**
on prod, redeploy prod (it creates `whatbox-prod-env`), then **add** and **bind** on prod again and
update the A/CNAME records to prod's new values from **records**.

## The admin address: admin.whatboxdating.com (2026-12-02)

Owner and Platform Admin live on WhatBox's own address instead of `app.<site>/admin`, so member
site domains never show or hint at the admin. One admin serves every site; owners still see only
their own sites. `admin.whatboxdating.com` is not a site domain: don't list it on any site.

1. Custom domains → **records**, domains `admin:admin.whatboxdating.com`. Add both records at
   whatboxdating.com's DNS host now (it's a new name, so nothing changes for anyone):
   - TXT `asuid.admin` = the verification value
   - CNAME `admin` → the member app's Azure address (`whatbox-<env>-app.<…>.azurecontainerapps.io`)
2. Custom domains → **add**, then **bind**, with `admin:admin.whatboxdating.com`.
3. Deploy to Azure. The deploy sees the bound admin address and then:
   - serves the admin at `https://admin.whatboxdating.com` (every other page there goes to `/admin`,
     and it's marked noindex);
   - lets the API accept calls from it;
   - answers `/admin` on member site domains (`app.afterh.com/admin`) with a plain "Page not found".
4. Until step 3 the admin stays at `app.<site>/admin`, so there's no gap. The app's default Azure
   address (`whatbox-<env>-app.<…>.azurecontainerapps.io/admin`) always keeps working as a fallback.
5. To keep `/admin` on site domains too, set the GitHub variable `KEEP_SITE_ADMIN=true` and redeploy.

Admins sign in once on the new address (sign-in is by emailed code, stored per address).
