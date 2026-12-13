// Local facts for the HFriends and DateALittle city and state pages. Each fact here is public and checkable, and
// gives a page something genuinely about its place, so the pages are not copies of each other with the name swapped.
// Checked Dec 6, 2026: ADA regions (adata.org/find-your-region), ILRU CIL directory pages (ilru.org/cil-directory/<st>),
// LPA districts (Little People of America "Local Info" list). Paratransit names are each transit agency's own.

/** The ADA National Network's 10 regional centers, by the states each one covers. Free, confidential ADA help. */
export const ADA_REGIONS: { region: number; center: string; states: string[] }[] = [
  { region: 1, center: 'New England ADA Center', states: ['CT', 'ME', 'MA', 'NH', 'RI', 'VT'] },
  { region: 2, center: 'Northeast ADA Center', states: ['NJ', 'NY'] },
  { region: 3, center: 'Mid-Atlantic ADA Center', states: ['DE', 'DC', 'MD', 'PA', 'VA', 'WV'] },
  { region: 4, center: 'Southeast ADA Center', states: ['AL', 'FL', 'GA', 'KY', 'MS', 'NC', 'SC', 'TN'] },
  { region: 5, center: 'Great Lakes ADA Center', states: ['IL', 'IN', 'MI', 'MN', 'OH', 'WI'] },
  { region: 6, center: 'Southwest ADA Center', states: ['AR', 'LA', 'NM', 'OK', 'TX'] },
  { region: 7, center: 'Great Plains ADA Center', states: ['IA', 'KS', 'MO', 'NE'] },
  { region: 8, center: 'Rocky Mountain ADA Center', states: ['CO', 'MT', 'ND', 'SD', 'UT', 'WY'] },
  { region: 9, center: 'Pacific ADA Center', states: ['AZ', 'CA', 'HI', 'NV'] },
  { region: 10, center: 'Northwest ADA Center', states: ['AK', 'ID', 'OR', 'WA'] },
];
export const ADA_FIND_REGION = 'https://adata.org/find-your-region';
export const adaRegionOf = (abbr: string) => ADA_REGIONS.find((r) => r.states.includes(abbr));
/** ILRU's directory of Centers for Independent Living, one page per state. */
export const cilDirectory = (abbr: string) => `https://www.ilru.org/cil-directory/${abbr.toLowerCase()}`;

/** Little People of America's 13 districts (LPA's own list). El Paso, Texas sits in District 10. */
export const LPA_DISTRICTS: { district: number; states: string[] }[] = [
  { district: 1, states: ['CT', 'ME', 'MA', 'NH', 'RI', 'VT'] },
  { district: 2, states: ['NJ', 'NY', 'PA'] },
  { district: 3, states: ['DE', 'DC', 'MD', 'NC', 'SC', 'VA'] },
  { district: 4, states: ['FL'] },
  { district: 5, states: ['IN', 'KY', 'MI', 'OH', 'WV'] },
  { district: 6, states: ['IL', 'WI'] },
  { district: 7, states: ['AR', 'KS', 'MO', 'OK'] },
  { district: 8, states: ['LA', 'TX'] },
  { district: 9, states: ['IA', 'MN', 'NE', 'ND', 'SD'] },
  { district: 10, states: ['AZ', 'CO', 'NM', 'UT', 'WY'] },
  { district: 11, states: ['AK', 'ID', 'MT', 'OR', 'WA'] },
  { district: 12, states: ['CA', 'NV', 'HI'] },
  { district: 13, states: ['AL', 'GA', 'MS', 'TN'] },
];
export const LPA_URL = 'https://www.lpaonline.org';
export const lpaDistrictOf = (abbr: string) => LPA_DISTRICTS.find((d) => d.states.includes(abbr));

/**
 * Per metro: the ADA paratransit service riders apply for, and places with step-free routes that work for most
 * people (big museums, paved waterfront paths, gardens with paved main paths). Keyed by the US_METROS slug.
 */
export const METRO_ACCESS: Record<string, { paratransit: string; spots: string[] }> = {
  'new-york-city': { paratransit: "the MTA's Access-A-Ride", spots: ['the Metropolitan Museum of Art', 'the High Line, which has elevators at several entrances', "Brooklyn Bridge Park's paved waterfront paths"] },
  'los-angeles': { paratransit: 'Access Services', spots: ['the Getty Center, reached by its tram', 'LACMA', 'the paved beach path in Santa Monica'] },
  chicago: { paratransit: 'Pace ADA Paratransit', spots: ['the Lakefront Trail', 'the Art Institute of Chicago', 'the Shedd Aquarium'] },
  dallas: { paratransit: 'DART Paratransit Services and Trinity Metro ACCESS in Fort Worth', spots: ['Klyde Warren Park', 'the Perot Museum of Nature and Science', 'the paved paths of the Dallas Arboretum'] },
  houston: { paratransit: "METRO's METROLift", spots: ["Buffalo Bayou Park's paved trails", 'the Museum of Fine Arts, Houston', 'the Houston Zoo'] },
  'washington-dc': { paratransit: "WMATA's MetroAccess", spots: ['the Smithsonian museums on the National Mall (free)', 'the National Gallery of Art', 'the Georgetown Waterfront Park'] },
  philadelphia: { paratransit: "SEPTA's CCT Connect", spots: ['the Philadelphia Museum of Art, using its step-free entrance', 'Reading Terminal Market', 'the Schuylkill River Trail'] },
  miami: { paratransit: "Miami-Dade's Special Transportation Services (STS)", spots: ['the Pérez Art Museum Miami and its bayfront', 'Fairchild Tropical Botanic Garden and its tram tour', 'the Miami Beach boardwalk'] },
  atlanta: { paratransit: 'MARTA Mobility', spots: ['the BeltLine Eastside Trail', 'the Georgia Aquarium', 'the High Museum of Art'] },
  boston: { paratransit: "the MBTA's The RIDE", spots: ['the Charles River Esplanade', 'the Museum of Fine Arts', 'the New England Aquarium'] },
  phoenix: { paratransit: 'Valley Metro Paratransit', spots: ["the Desert Botanical Garden's paved main trail", 'the Heard Museum', 'the Musical Instrument Museum'] },
  'san-francisco': { paratransit: 'SF Paratransit and East Bay Paratransit', spots: ['the Ferry Building', 'the paved loop around Lake Merritt', 'the California Academy of Sciences'] },
  detroit: { paratransit: "SMART's Connector and DDOT's MetroLift", spots: ['the Detroit RiverWalk', 'the Detroit Institute of Arts', 'Eastern Market on a Saturday'] },
  seattle: { paratransit: 'King County Metro Access', spots: ['Seattle Center and Chihuly Garden and Glass', 'the Seattle Aquarium', 'the paved path around Green Lake'] },
  minneapolis: { paratransit: 'Metro Mobility', spots: ['the paved path around Bde Maka Ska', 'the Minneapolis Institute of Art (free)', 'the Walker Art Center sculpture garden'] },
  'san-diego': { paratransit: 'MTS Access', spots: ['the museums of Balboa Park', 'the Embarcadero waterfront', 'Seaport Village'] },
  tampa: { paratransit: "HART's HARTPlus", spots: ['the Tampa Riverwalk', 'the St. Pete Pier', 'the Florida Aquarium'] },
  denver: { paratransit: "RTD's Access-a-Ride", spots: ['the Denver Art Museum', 'the Denver Botanic Gardens', 'Union Station'] },
  orlando: { paratransit: 'ACCESS LYNX', spots: ['the path around Lake Eola', 'the Morse Museum in Winter Park', 'the Orlando Science Center'] },
  charlotte: { paratransit: "CATS' Special Transportation Service", spots: ['the Rail Trail in South End', 'the Mint Museum Uptown', 'the paved loop at Freedom Park'] },
  'san-antonio': { paratransit: "VIA's VIAtrans", spots: ['the River Walk, using its ramps and elevators', 'the Pearl district', 'the San Antonio Museum of Art'] },
  portland: { paratransit: "TriMet's LIFT", spots: ['Tom McCall Waterfront Park', 'the Portland Art Museum', "Powell's City of Books"] },
  austin: { paratransit: 'CapMetro Access', spots: ['the Lady Bird Lake boardwalk', 'the Blanton Museum of Art', 'the Bullock Texas State History Museum'] },
  'las-vegas': { paratransit: 'RTC Paratransit', spots: ['the Springs Preserve', 'a show on the Strip', 'the Arts District on First Friday'] },
  nashville: { paratransit: 'WeGo Access', spots: ['Centennial Park and the Parthenon', 'the Frist Art Museum', 'the John Seigenthaler Pedestrian Bridge'] },
};
