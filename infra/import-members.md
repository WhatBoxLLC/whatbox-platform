# Importing members from the old sites

Brings members, photos and history from the old sites into the new platform, one site at a time.
Each site's data goes only into that site's own database, encrypted with that site's own key, and
its photos only into that site's own photo container. A bundle made for one site is refused by any other.

| New site | Old systems | Members (Nov 28 backups) |
|---|---|---|
| AfterH | current SkaDate site (MySQL dump) **and** the older AspNetDating site (SQL Server .bak) | 43 + 214, 2 in both |
| HFriends | AspNetDating (.bak) | 3,291 |
| DateALittle | AspNetDating (.bak) | 1,647 |

Counts are after leaving out deleted accounts and couple profiles (see "Left behind").

## How it works

1. **Extract** (GitHub runner): the backup is restored inside a throwaway runner, and the extractor
   writes a *bundle*: members, photos (re-encoded, all metadata stripped) and relations.
   Passwords, real names, IP addresses and billing details are never read into the bundle.
2. **Load** (Azure job `whatbox-<env>-import`): reads the bundles from the private `imports`
   container and writes the site's database and photos. The bundles are deleted afterwards.

Both steps print counts only. No member names, emails or messages appear in logs.

### Signing in after the import

The new platform has no passwords: members sign in with a code sent to their email. An imported
member just types the email they used on the old site and gets a code; they land in their old
profile with their photos, favorites and messages. Nobody needs a password reset, and the old
password hashes (unsalted SHA-1 on the old sites, SkaDate's on the current one) are not carried over.
Email delivery has to work in the target environment for this (see the WhatBox sending domain).

### AfterH: one person in both systems

Matched by email (case and spaces ignored). They become one member:
the SkaDate (newer) answers win, the older site fills anything SkaDate didn't have,
"joined" is the earliest date and "last active" the latest. Photos from both are combined
(same image once) up to the limits. Likes, messages, favorites and blocks from both are kept.

### Running again

Safe to repeat: member ids come from a keyed hash of the email, so a second run updates the same
members instead of adding copies. Two cases are protected:

- Someone who **joined the new site** before the import with the same email keeps their new
  profile untouched; their old messages, likes and favorites are attached to it.
- An imported member who has **signed in since the last run** keeps whatever they changed.

`remove` takes every imported member off a site again. Demo data and real sign-ups stay.
Note that the dev "Load demo data" deploy option wipes all member data on dev, imports included.

## What maps to what

| Old site | New platform |
|---|---|
| Username | Display name (real names are not carried over). SkaDate made up names like "h6jm" at signup; those are not shown, and the member picks a name at first sign-in (a name they chose on the older site wins) |
| Email | Sign-in email (stored only as a keyed hash plus site-key encryption) |
| Gender / looking for | Gender / looking for. Couples: not supported yet, left behind |
| Birth date | Birth year (missing or under 18: asked at first sign-in) |
| Country, state, city, ZIP, coordinates | The town (city-level coordinates only, never an address) |
| "Tell us about you" + "Who I'd like to meet" (SkaDate: About me + In my own words + About the person I want to meet) | About me (second paragraph "Who I'd like to meet: ...") |
| AfterH STD type | Status: HSV 1 (oral or genital) → HSV-1, HSV 2 → HSV-2, HPV → HPV; SkaDate also "HSV type unknown" → Herpes (type unsure), "Other STD" → Other |
| HFriends Type of disability + Type of disorder | About my disability (broad categories, multi): paraplegic/quadriplegic/hemiplegic/spinal/spina bifida → Wheelchair user; mobility/CP/polio/MD → Uses a mobility aid; amputee → Limb difference or amputee; physically impaired/brittle bone → Other physical disability; hearing → Deaf or hard of hearing; vision → Blind or low vision; speech → Speech or communication; learning → Learning or intellectual disability; Asperger's → Neurodivergent; bipolar/depression/schizophrenia → Mental health; "Other" → Other; other conditions → Chronic illness; "No Disability" → No disability ("None" under Type of disorder means no disorder and is ignored). Ticking "No Disability" with other boxes is kept so the review check flags it. |
| DateALittle Dwarfism type | Stature: "None" → Average height; "Short Stature" → Short stature; any type → Little person. Type of dwarfism: the old type mapped to the new list (rare types → Another type). |
| Looking for (Something serious / Dates / Sex / Friendship / Chat; SkaDate Here for) | Relationship goal: Long-term / Dating / Friendship (the most committed choice wins) |
| Have kids + want kids | Kids |
| Smoking, drinking, height | Smoking, drinking, height (cm) |
| SkaDate "Favorite way to spend time" | Interests (Reading, Live music, Hiking, Fitness, Cooking, Camping, Gaming, Travel, Movies) |
| Primary photo / other photos / private photos | Main / public / private (up to 1 + 6 + 6) |
| Photos approved on the old site | Approved. Unapproved or explicit ones wait in moderation (explicit ones as private, since explicit photos are off on these sites) |
| Interests (winks), favourites, blocks, profile views, private photo access, mailbox messages | Likes, favorites, blocks, views, granted private access, messages |

**Dead signups** (SkaDate): accounts with three or more of: email never verified, gone within an hour of
joining, never sent a message, no photo, not approved, almost no profile answers. The workflow's
`dead_signups` input decides: `flag` (moderation item, the default), `suspend`, or `remove` (left out,
and removed if an earlier run brought them in). Someone who used either old AfterH system is never a dead signup.
AfterH was loaded with `remove` (Jeff, Nov 29).

Every member starts on the Free tier (the paywall is off at launch).
Imported members with contact details in "About me", or flagged on the old site (spam suspected,
not approved, suspended), get a moderation item so the site owner can look.

**Left behind:** deleted accounts, couple profiles, passwords, real names, IP logs, billing and
subscriptions, chat rooms, blogs, photo ratings, polls, ecards, the old Weight / Body type / Eyes /
Hair / Ethnicity / Education / Marital status / Religion / Sexual preference answers (no matching
fields on the new sites yet; they can be added as site fields and the import re-run), and messages
that were never delivered or were deleted by both people.

**SkaDate photos** are files on the old web server (`ow_userfiles`), not in the database dump.
Without them, the 43 SkaDate members come over without photos (those also on the older site still
get their older photos). Zip the `ow_userfiles` folder from the old host's file manager to bring them.

## Running it

1. **Upload the backups** to the environment's storage account, container `imports`
   (Azure Portal > Storage accounts > the WhatBox account > Containers > imports > Upload).
   Use prod for real data; dev only for test runs. Never put backups in git or chat.
2. Make sure the environment has been deployed with this change (it creates the `imports`
   container and the import job), and that the site exists there.
3. Actions > **Import members** > Run workflow:
   - environment: `prod` (or `dev` to try it), site, mode `dry-run` first
   - legacy_backup: the .bak name, e.g. `db_a631ea_afterh_11_28_2026_10.bak`
   - AfterH only: skadate_dump `afterhco_skadate.sql`, and skadate_photos if you have the zip
4. Read the counts in the run summary, then run again with mode `load`.
5. When all three sites are done and checked, delete the backups from the `imports` container.

### Locally

```
# restore the .bak into a local SQL Server and the dump into a local MariaDB (Docker), then:
SOURCE_MSSQL='Server=localhost,1433;Database=legacy;User Id=sa;Password=...;Encrypt=true;TrustServerCertificate=true' \
  npm run import -w @whatbox/api -- extract-legacy --site afterh --out /tmp/b/2-legacy
SOURCE_MYSQL='mysql://root:...@127.0.0.1:3306/skadate' \
  npm run import -w @whatbox/api -- extract-skadate --out /tmp/b/1-skadate [--photos ow_userfiles]
npm run import -w @whatbox/api -- load --site afterh --bundle /tmp/b --dry-run
```

A folder given to `--bundle` can hold several bundles; they load in name order, first one winning.


## Niche review flags (DateALittle, HFriends)

The load also runs the niche checks (packages/core/src/niche.ts) and puts accounts whose answers don't add up, or whose About me has fetish or "third" wording, in Owner Admin → Moderation as "Account review". Counts by reason appear under "niche" in the report. Nothing is suspended automatically. Owner Admin → Moderation → "Check all members" runs the same checks on demand.
