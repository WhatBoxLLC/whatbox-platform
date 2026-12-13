// One store app per site, all built from this code. Pick one with APP_SITE (eas.json sets it per profile).
// Adult sites are web-only and never get an app: explicit photos stay on the website.
// Each site's icons live in store/<slug>/ (regenerate with: python3 store/make-icons.py).
module.exports = {
  afterh: {
    name: 'AfterH',
    bundleId: 'com.whatbox.afterh',
    ground: '#F6F3EE', accent: '#22655F', second: '#D98A5F',
    iconBackground: '#FFFFFF', // behind afterh/mark.png (A + H in the circle, Dec 12 2026)
  },
  hfriends: {
    name: 'HFriends',
    bundleId: 'com.whatbox.hfriends',
    ground: '#F2F6FA', accent: '#2F5D8A', second: '#E0B23C',
    iconBackground: '#FFFFFF', // behind hfriends/mark.png (H in a blue and gold ring, Dec 13 2026)
  },
  datealittle: {
    name: 'DateALittle',
    bundleId: 'com.whatbox.datealittle',
    ground: '#FBF5F8', accent: '#7A4E8C', second: '#3E9C8C',
    iconBackground: '#FFFFFF', // behind datealittle/mark.png (heart in a D, Dec 13 2026)
  },
  player2dating: {
    name: 'Player2Dating',
    bundleId: 'com.whatbox.player2dating',
    ground: '#F5F4FB', accent: '#5B3FD9', second: '#12A99B',
  },
};
