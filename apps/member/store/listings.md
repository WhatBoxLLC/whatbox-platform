# Store listing drafts

Drafts for Jeff to edit. Apple limits: name 30, subtitle 30, keywords 100 characters.
Google limits: title 30, short description 80 characters.

## AfterH

- **Name:** AfterH
- **Subtitle / short description:** Dating with HSV, without the talk
- **Google short description:** Dating for people with HSV-1 or HSV-2. Verified members, private photos.
- **Keywords (Apple):** herpes,hsv,dating,positive,singles,hsv1,hsv2,support,meet,relationships
- **Description:**
  AfterH is a dating app for people living with HSV-1 or HSV-2. Everyone here already knows,
  so you can skip the disclosure worry and get to the good part.

  - Every member confirms their email before they can browse.
  - No public profiles. Members are only visible after you sign in.
  - Private photos you share one person at a time, and can take back.
  - Block and report from any profile. Reports are private.
  - Discreet: a plain app icon with no name or symbols on it.
- **Category:** Lifestyle (Apple) / Dating (Google)

## HFriends

- **Name:** HFriends
- **Subtitle:** Dating for people with disabilities
- **Google short description:** Dating and friendship for people with disabilities. Accessible by design.
- **Keywords:** disability,disabled,dating,friendship,wheelchair,accessible,singles,meet,chronic illness
- **Description:**
  HFriends is dating and friendship for people with disabilities, and the people who see them
  first. Built to work with screen readers and larger text.

  - Verified members only.
  - You choose what to share about your disability, and who sees it.
  - Private photos shared one person at a time.
  - Block and report from any profile.

## DateALittle

- **Name:** DateALittle
- **Subtitle:** Little people dating
- **Google short description:** Dating for little people and the people who love them. Verified members.
- **Keywords:** little people,dwarfism,lpa,dating,short,singles,meet,events,community
- **Description:**
  DateALittle is dating for little people and the people who want to meet them. Big hearts welcome.

  - Verified members only.
  - Community events you can join from the app.
  - Private photos shared one person at a time.
  - Block and report from any profile.

## Answers that are the same for every app

**Age rating.** Apple (questionnaire updated Nov 16 2026, required for every app by Jan 12 2027): answer
Yes to "Dating and Relationships", which makes the app 18+; "Shared Location" No (members see a town,
never a live location); user-generated content Yes; "Unrestricted web access" No; Mature/Suggestive Themes
"Infrequent/Mild" (suggestive public photos are allowed, nudity never reaches the apps). Google: IARC
questionnaire, category Dating, users interact Yes, shares location No (town only). Target audience 18+ only.

**Privacy labels / Data safety.** Collected and linked to the member: email or phone, name, photos,
messages (user content), approximate location (town), and on AfterH/HFriends/DateALittle sensitive info
(health, disability or stature). Used for app functionality and safety only. Not used for tracking or ads,
not sold (the Meta Pixel and Google tags run on the public website only, never in the apps). Encrypted in
transit. Deletion: in the app (Me > Settings > Delete account) and on the web.

**Web links for the store forms** (footer pages on every site, added by the deploy):
- Privacy policy: `https://<domain>/privacy`
- Account deletion (Google Data safety): `https://<domain>/delete-account`. Names the app, works without
  the app, and says what is kept for how long (6 months, then erased).
- Child safety standards (Google Play, required for Dating apps): `https://<domain>/child-safety`.
  Play Console also needs a named child safety point of contact.
- Support URL (Apple): `https://<domain>/faq`, or a support email page once there is one.

**Content and safety (Apple 1.2, Google UGC policy).** Terms members accept at sign-up (linked from the
join form, with a zero-tolerance paragraph), AI and human screening of photos, About me text and group chat,
Report on every profile, photo, message and group chat post, Block on every profile and conversation,
reports reviewed by the site team within 24 hours, and Help and safety in Settings (rules, Contact the
safety team, which opens the site's Report content form).

**Review notes.** Apple and Google need a reviewer login. Create one normal member account per app on prod
(a real mailbox you control, a finished profile with a photo), then add a password in Settings > Sign-in.
Give the reviewer the email + password and say: "Choose Sign in, then Use my password instead." Make sure
the account is never auto-suspended (US sign-ins are fine) and that the site has members to browse.

**Still to decide before the public launch:** a support email per site, designed icons and screenshots.
