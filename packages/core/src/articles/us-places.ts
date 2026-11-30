// US states and metro areas for AfterH's local search pages ("herpes dating in Texas", "herpes dating Dallas").
// Each entry carries facts that make its page genuinely local: real cities, neighbours and well-known public
// first-date spots. Keep entries factual and public; never anything about members.

export interface UsState { slug: string; name: string; abbr: string; cities: string[]; neighbors: string[]; dates: string[] }
export interface UsMetro { slug: string; name: string; state: string; area: string; nearby: string[]; dates: string[]; group?: { name: string; url: string } }

const s = (name: string, abbr: string, cities: string[], neighbors: string[], dates: string[]): UsState =>
  ({ slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, abbr, cities, neighbors, dates });

export const US_STATES: UsState[] = [
  s('Alabama', 'AL', ['Birmingham', 'Huntsville', 'Montgomery', 'Mobile'], ['Florida', 'Georgia', 'Mississippi', 'Tennessee'], ['a walk through the Birmingham Botanical Gardens', 'the U.S. Space & Rocket Center in Huntsville', 'a day at Gulf State Park']),
  s('Alaska', 'AK', ['Anchorage', 'Fairbanks', 'Juneau'], [], ['the Tony Knowles Coastal Trail in Anchorage', 'a northern lights evening outside Fairbanks', 'a whale-watching trip from Juneau']),
  s('Arizona', 'AZ', ['Phoenix', 'Tucson', 'Mesa', 'Flagstaff'], ['California', 'Nevada', 'Utah', 'Colorado', 'New Mexico'], ['an early hike up Camelback Mountain', 'the Desert Botanical Garden', 'a drive to Sedona for sunset']),
  s('Arkansas', 'AR', ['Little Rock', 'Fayetteville', 'Fort Smith', 'Hot Springs'], ['Louisiana', 'Mississippi', 'Missouri', 'Oklahoma', 'Tennessee', 'Texas'], ['a bike ride on the Arkansas River Trail', 'Crystal Bridges Museum in Bentonville', 'Bathhouse Row in Hot Springs']),
  s('California', 'CA', ['Los Angeles', 'San Diego', 'San Jose', 'San Francisco', 'Sacramento'], ['Oregon', 'Nevada', 'Arizona'], ['a sunset walk on the beach', 'a picnic in Golden Gate Park', 'a day trip to wine country']),
  s('Colorado', 'CO', ['Denver', 'Colorado Springs', 'Aurora', 'Fort Collins', 'Boulder'], ['Wyoming', 'Nebraska', 'Kansas', 'Oklahoma', 'New Mexico', 'Arizona', 'Utah'], ['a concert at Red Rocks Amphitheatre', 'a walk at Garden of the Gods', 'Pearl Street in Boulder']),
  s('Connecticut', 'CT', ['Bridgeport', 'New Haven', 'Hartford', 'Stamford'], ['New York', 'Massachusetts', 'Rhode Island'], ['pizza in New Haven', 'Mystic Seaport', 'a walk at Sherwood Island State Park']),
  s('Delaware', 'DE', ['Wilmington', 'Dover', 'Newark'], ['Maryland', 'New Jersey', 'Pennsylvania'], ['the Rehoboth Beach boardwalk', 'Longwood Gardens just over the line', 'the Wilmington Riverfront']),
  s('Florida', 'FL', ['Jacksonville', 'Miami', 'Tampa', 'Orlando', 'St. Petersburg'], ['Georgia', 'Alabama'], ['a sunset on the Gulf coast', 'a kayak trip on a spring-fed river', 'the St. Petersburg waterfront']),
  s('Georgia', 'GA', ['Atlanta', 'Savannah', 'Augusta', 'Columbus', 'Athens'], ['Florida', 'Alabama', 'Tennessee', 'North Carolina', 'South Carolina'], ['the Atlanta BeltLine', 'the squares of Savannah', 'a hike at Stone Mountain']),
  s('Hawaii', 'HI', ['Honolulu', 'Hilo', 'Kailua'], [], ['a sunrise hike up Diamond Head', 'a picnic at Ala Moana Beach Park', 'a farmers market in Hilo']),
  s('Idaho', 'ID', ['Boise', 'Meridian', 'Nampa', 'Idaho Falls', "Coeur d'Alene"], ['Washington', 'Oregon', 'Nevada', 'Utah', 'Wyoming', 'Montana'], ['the Boise River Greenbelt', "a lake day in Coeur d'Alene", 'a soak at a hot spring']),
  s('Illinois', 'IL', ['Chicago', 'Aurora', 'Naperville', 'Springfield', 'Peoria'], ['Wisconsin', 'Indiana', 'Kentucky', 'Missouri', 'Iowa'], ['the Chicago Lakefront Trail', 'the Art Institute of Chicago', 'Starved Rock State Park']),
  s('Indiana', 'IN', ['Indianapolis', 'Fort Wayne', 'Evansville', 'Bloomington'], ['Illinois', 'Michigan', 'Ohio', 'Kentucky'], ['the Indianapolis Cultural Trail', 'Indiana Dunes National Park', 'a stroll around Bloomington']),
  s('Iowa', 'IA', ['Des Moines', 'Cedar Rapids', 'Davenport', 'Iowa City'], ['Minnesota', 'Wisconsin', 'Illinois', 'Missouri', 'Nebraska', 'South Dakota'], ['the Des Moines Farmers Market', 'the Pappajohn Sculpture Park', 'a walk in downtown Iowa City']),
  s('Kansas', 'KS', ['Wichita', 'Overland Park', 'Kansas City', 'Topeka', 'Lawrence'], ['Nebraska', 'Missouri', 'Oklahoma', 'Colorado'], ['the Old Town district in Wichita', 'Massachusetts Street in Lawrence', 'the Flint Hills scenic byway']),
  s('Kentucky', 'KY', ['Louisville', 'Lexington', 'Bowling Green'], ['Indiana', 'Ohio', 'West Virginia', 'Virginia', 'Tennessee', 'Missouri', 'Illinois'], ['the Louisville Waterfront Park', 'a horse farm tour near Lexington', 'Red River Gorge']),
  s('Louisiana', 'LA', ['New Orleans', 'Baton Rouge', 'Shreveport', 'Lafayette'], ['Texas', 'Arkansas', 'Mississippi'], ['live music on Frenchmen Street', 'City Park in New Orleans', 'Cajun food in Lafayette']),
  s('Maine', 'ME', ['Portland', 'Lewiston', 'Bangor'], ['New Hampshire'], ['the Eastern Promenade in Portland', 'Acadia National Park', 'a lobster shack on the coast']),
  s('Maryland', 'MD', ['Baltimore', 'Columbia', 'Germantown', 'Annapolis', 'Frederick'], ['Pennsylvania', 'Delaware', 'Virginia', 'West Virginia'], ["Baltimore's Inner Harbor", 'the Annapolis waterfront', 'downtown Frederick']),
  s('Massachusetts', 'MA', ['Boston', 'Worcester', 'Springfield', 'Cambridge'], ['New Hampshire', 'Vermont', 'New York', 'Connecticut', 'Rhode Island'], ['the Boston Public Garden', 'a walk along the Charles River', 'a day on Cape Cod']),
  s('Michigan', 'MI', ['Detroit', 'Grand Rapids', 'Ann Arbor', 'Lansing'], ['Ohio', 'Indiana', 'Wisconsin'], ['the Detroit RiverWalk', 'Sleeping Bear Dunes', 'downtown Ann Arbor']),
  s('Minnesota', 'MN', ['Minneapolis', 'Saint Paul', 'Rochester', 'Duluth'], ['Wisconsin', 'Iowa', 'South Dakota', 'North Dakota'], ['a lap around Bde Maka Ska', 'the North Shore near Duluth', 'Minnehaha Falls']),
  s('Mississippi', 'MS', ['Jackson', 'Gulfport', 'Southaven', 'Hattiesburg'], ['Louisiana', 'Arkansas', 'Tennessee', 'Alabama'], ['the Mississippi Gulf Coast beaches', 'the blues trail', 'the Fondren district in Jackson']),
  s('Missouri', 'MO', ['Kansas City', 'St. Louis', 'Springfield', 'Columbia'], ['Iowa', 'Illinois', 'Kentucky', 'Tennessee', 'Arkansas', 'Oklahoma', 'Kansas', 'Nebraska'], ['Forest Park in St. Louis', 'barbecue in Kansas City', 'the Katy Trail']),
  s('Montana', 'MT', ['Billings', 'Missoula', 'Bozeman', 'Great Falls'], ['Idaho', 'Wyoming', 'South Dakota', 'North Dakota'], ['downtown Bozeman', 'the Going-to-the-Sun Road in Glacier', 'the river trails in Missoula']),
  s('Nebraska', 'NE', ['Omaha', 'Lincoln', 'Bellevue', 'Grand Island'], ['South Dakota', 'Iowa', 'Missouri', 'Kansas', 'Colorado', 'Wyoming'], ["Omaha's Old Market", "the Henry Doorly Zoo", 'the Haymarket in Lincoln']),
  s('Nevada', 'NV', ['Las Vegas', 'Henderson', 'Reno', 'Carson City'], ['California', 'Oregon', 'Idaho', 'Utah', 'Arizona'], ['Red Rock Canyon', 'a show on the Las Vegas Strip', 'a day at Lake Tahoe']),
  s('New Hampshire', 'NH', ['Manchester', 'Nashua', 'Concord', 'Portsmouth'], ['Maine', 'Vermont', 'Massachusetts'], ['downtown Portsmouth', 'the Kancamagus Highway', 'a lake day on Winnipesaukee']),
  s('New Jersey', 'NJ', ['Newark', 'Jersey City', 'Paterson', 'Hoboken', 'Princeton'], ['New York', 'Pennsylvania', 'Delaware'], ['the Hoboken waterfront', 'a Jersey Shore boardwalk', 'a walk around Princeton']),
  s('New Mexico', 'NM', ['Albuquerque', 'Las Cruces', 'Santa Fe', 'Rio Rancho'], ['Arizona', 'Utah', 'Colorado', 'Oklahoma', 'Texas'], ['the Sandia Peak Tramway', 'Canyon Road galleries in Santa Fe', 'the Albuquerque International Balloon Fiesta']),
  s('New York', 'NY', ['New York City', 'Buffalo', 'Rochester', 'Albany', 'Syracuse'], ['New Jersey', 'Pennsylvania', 'Connecticut', 'Massachusetts', 'Vermont'], ['a walk on the High Line', 'Niagara Falls', 'a weekend in the Hudson Valley']),
  s('North Carolina', 'NC', ['Charlotte', 'Raleigh', 'Greensboro', 'Durham', 'Asheville'], ['Virginia', 'Tennessee', 'Georgia', 'South Carolina'], ['the Blue Ridge Parkway', 'downtown Asheville', 'the Outer Banks']),
  s('North Dakota', 'ND', ['Fargo', 'Bismarck', 'Grand Forks', 'Minot'], ['Minnesota', 'South Dakota', 'Montana'], ['downtown Fargo', 'Theodore Roosevelt National Park', 'the Missouri River in Bismarck']),
  s('Ohio', 'OH', ['Columbus', 'Cleveland', 'Cincinnati', 'Toledo', 'Akron'], ['Michigan', 'Indiana', 'Kentucky', 'West Virginia', 'Pennsylvania'], ['the Short North in Columbus', 'Cuyahoga Valley National Park', 'Over-the-Rhine in Cincinnati']),
  s('Oklahoma', 'OK', ['Oklahoma City', 'Tulsa', 'Norman', 'Broken Arrow'], ['Kansas', 'Missouri', 'Arkansas', 'Texas', 'New Mexico', 'Colorado'], ['the Gathering Place in Tulsa', 'Bricktown in Oklahoma City', 'the Wichita Mountains']),
  s('Oregon', 'OR', ['Portland', 'Salem', 'Eugene', 'Bend'], ['Washington', 'Idaho', 'Nevada', 'California'], ['the Columbia River Gorge', 'the Oregon coast', 'a brewery afternoon in Bend']),
  s('Pennsylvania', 'PA', ['Philadelphia', 'Pittsburgh', 'Allentown', 'Harrisburg', 'Erie'], ['New York', 'New Jersey', 'Delaware', 'Maryland', 'West Virginia', 'Ohio'], ['Reading Terminal Market', "Pittsburgh's Mount Washington overlook", 'a weekend in the Poconos']),
  s('Rhode Island', 'RI', ['Providence', 'Warwick', 'Cranston', 'Newport'], ['Connecticut', 'Massachusetts'], ['the Cliff Walk in Newport', 'WaterFire in Providence', 'a day at Narragansett beach']),
  s('South Carolina', 'SC', ['Charleston', 'Columbia', 'Greenville', 'Myrtle Beach'], ['North Carolina', 'Georgia'], ['the Charleston waterfront', 'Falls Park in Greenville', 'a beach day at Myrtle Beach']),
  s('South Dakota', 'SD', ['Sioux Falls', 'Rapid City', 'Aberdeen'], ['North Dakota', 'Minnesota', 'Iowa', 'Nebraska', 'Wyoming', 'Montana'], ['Falls Park in Sioux Falls', 'Custer State Park', 'Badlands National Park']),
  s('Tennessee', 'TN', ['Nashville', 'Memphis', 'Knoxville', 'Chattanooga'], ['Kentucky', 'Virginia', 'North Carolina', 'Georgia', 'Alabama', 'Mississippi', 'Arkansas', 'Missouri'], ['live music in Nashville', 'Beale Street in Memphis', 'the Chattanooga riverfront']),
  s('Texas', 'TX', ['Houston', 'San Antonio', 'Dallas', 'Austin', 'Fort Worth', 'El Paso'], ['New Mexico', 'Oklahoma', 'Arkansas', 'Louisiana'], ['the San Antonio River Walk', 'Klyde Warren Park in Dallas', 'a swim at Barton Springs in Austin']),
  s('Utah', 'UT', ['Salt Lake City', 'West Valley City', 'Provo', 'St. George'], ['Idaho', 'Wyoming', 'Colorado', 'New Mexico', 'Arizona', 'Nevada'], ['a hike in Zion National Park', 'Temple Square and downtown Salt Lake City', 'a drive up Big Cottonwood Canyon']),
  s('Vermont', 'VT', ['Burlington', 'South Burlington', 'Rutland', 'Montpelier'], ['New Hampshire', 'Massachusetts', 'New York'], ['Church Street in Burlington', 'the Lake Champlain waterfront', 'fall foliage on a back road']),
  s('Virginia', 'VA', ['Virginia Beach', 'Richmond', 'Norfolk', 'Arlington', 'Charlottesville'], ['Maryland', 'West Virginia', 'Kentucky', 'Tennessee', 'North Carolina'], ['Shenandoah National Park', 'the Virginia Beach boardwalk', 'a vineyard near Charlottesville']),
  s('Washington', 'WA', ['Seattle', 'Spokane', 'Tacoma', 'Vancouver', 'Bellevue'], ['Idaho', 'Oregon'], ['Pike Place Market', 'a ferry ride across Puget Sound', 'Riverfront Park in Spokane']),
  s('West Virginia', 'WV', ['Charleston', 'Huntington', 'Morgantown', 'Parkersburg'], ['Pennsylvania', 'Maryland', 'Virginia', 'Kentucky', 'Ohio'], ['New River Gorge National Park', 'downtown Morgantown', 'the Greenbrier River Trail']),
  s('Wisconsin', 'WI', ['Milwaukee', 'Madison', 'Green Bay', 'Kenosha'], ['Minnesota', 'Iowa', 'Illinois', 'Michigan'], ['the Milwaukee lakefront', 'the Dane County Farmers Market in Madison', 'a weekend in Door County']),
  s('Wyoming', 'WY', ['Cheyenne', 'Casper', 'Laramie', 'Jackson'], ['Montana', 'South Dakota', 'Nebraska', 'Colorado', 'Utah', 'Idaho'], ['Grand Teton National Park', 'the town square in Jackson', 'downtown Laramie']),
];

const m = (slug: string, name: string, state: string, area: string, nearby: string[], dates: string[], group?: UsMetro['group']): UsMetro =>
  ({ slug, name, state, area, nearby, dates, group });

export const US_METROS: UsMetro[] = [
  m('new-york-city', 'New York City', 'New York', 'the New York City area', ['Brooklyn', 'Queens', 'Jersey City', 'Long Island', 'Westchester', 'Hoboken'], ['a walk on the High Line', 'a picnic in Central Park', 'the Brooklyn Bridge at sunset']),
  m('los-angeles', 'Los Angeles', 'California', 'greater Los Angeles', ['Long Beach', 'Pasadena', 'Santa Monica', 'Glendale', 'Burbank', 'Orange County'], ['Griffith Observatory at dusk', 'the Santa Monica beach path', 'the Getty Center']),
  m('chicago', 'Chicago', 'Illinois', 'Chicagoland', ['Evanston', 'Oak Park', 'Naperville', 'Schaumburg', 'Aurora', 'Joliet'], ['the Lakefront Trail', 'the Art Institute', 'a show at a neighbourhood comedy club']),
  m('dallas', 'Dallas–Fort Worth', 'Texas', 'the Dallas–Fort Worth area', ['Fort Worth', 'Arlington', 'Plano', 'Irving', 'Frisco', 'Denton'], ['Klyde Warren Park', 'the Bishop Arts District', 'the Fort Worth Stockyards'], { name: 'DFW Friends', url: 'https://dfwfriends.org' }),
  m('houston', 'Houston', 'Texas', 'greater Houston', ['Sugar Land', 'The Woodlands', 'Katy', 'Pearland', 'Pasadena', 'Galveston'], ['Buffalo Bayou Park', 'the Museum District', 'a day trip to Galveston']),
  m('washington-dc', 'Washington, DC', 'District of Columbia', 'the DC area', ['Arlington', 'Alexandria', 'Bethesda', 'Silver Spring', 'Fairfax'], ['a walk on the National Mall', 'the Smithsonian museums (free)', 'the Georgetown waterfront']),
  m('philadelphia', 'Philadelphia', 'Pennsylvania', 'greater Philadelphia', ['Camden', 'Cherry Hill', 'King of Prussia', 'Wilmington', 'Media'], ['Reading Terminal Market', 'the Schuylkill River Trail', 'a night in Old City']),
  m('miami', 'Miami', 'Florida', 'South Florida', ['Fort Lauderdale', 'Hollywood', 'Coral Gables', 'Miami Beach', 'Boca Raton', 'West Palm Beach'], ['the Wynwood Walls', 'a sunset on South Beach', 'Vizcaya Museum and Gardens']),
  m('atlanta', 'Atlanta', 'Georgia', 'metro Atlanta', ['Decatur', 'Marietta', 'Sandy Springs', 'Alpharetta', 'Smyrna'], ['the BeltLine Eastside Trail', 'Ponce City Market', 'Piedmont Park']),
  m('boston', 'Boston', 'Massachusetts', 'greater Boston', ['Cambridge', 'Somerville', 'Quincy', 'Newton', 'Brookline'], ['the Public Garden', 'the Charles River Esplanade', 'the Museum of Fine Arts']),
  m('phoenix', 'Phoenix', 'Arizona', 'the Valley of the Sun', ['Scottsdale', 'Tempe', 'Mesa', 'Chandler', 'Glendale', 'Gilbert'], ['an early hike on Camelback Mountain', 'the Desert Botanical Garden', 'Old Town Scottsdale']),
  m('san-francisco', 'San Francisco Bay Area', 'California', 'the Bay Area', ['Oakland', 'San Jose', 'Berkeley', 'Palo Alto', 'Walnut Creek'], ['a walk across the Golden Gate Bridge', 'the Ferry Building', 'Lake Merritt in Oakland']),
  m('detroit', 'Detroit', 'Michigan', 'metro Detroit', ['Ann Arbor', 'Dearborn', 'Royal Oak', 'Troy', 'Windsor (Canada)'], ['the Detroit RiverWalk', 'Eastern Market', 'the Detroit Institute of Arts']),
  m('seattle', 'Seattle', 'Washington', 'the Seattle area', ['Tacoma', 'Bellevue', 'Everett', 'Redmond', 'Kirkland'], ['Pike Place Market', 'Discovery Park', 'a ferry ride to Bainbridge Island']),
  m('minneapolis', 'Minneapolis–Saint Paul', 'Minnesota', 'the Twin Cities', ['Saint Paul', 'Bloomington', 'Edina', 'St. Louis Park', 'Plymouth'], ['a lap around Bde Maka Ska', 'Minnehaha Falls', 'the Stone Arch Bridge']),
  m('san-diego', 'San Diego', 'California', 'San Diego County', ['Chula Vista', 'La Jolla', 'Oceanside', 'Escondido', 'Carlsbad'], ['Balboa Park', 'the La Jolla Cove', 'Sunset Cliffs']),
  m('tampa', 'Tampa Bay', 'Florida', 'the Tampa Bay area', ['St. Petersburg', 'Clearwater', 'Brandon', 'Largo', 'Sarasota'], ['the Tampa Riverwalk', 'the St. Pete Pier', 'Clearwater Beach at sunset']),
  m('denver', 'Denver', 'Colorado', 'the Denver metro', ['Aurora', 'Boulder', 'Lakewood', 'Littleton', 'Arvada'], ['a concert at Red Rocks', 'Union Station', 'Washington Park']),
  m('orlando', 'Orlando', 'Florida', 'Central Florida', ['Kissimmee', 'Winter Park', 'Sanford', 'Lake Mary', 'Daytona Beach'], ['Lake Eola Park', 'Park Avenue in Winter Park', 'a spring-fed river at Wekiwa Springs']),
  m('charlotte', 'Charlotte', 'North Carolina', 'the Charlotte region', ['Concord', 'Gastonia', 'Huntersville', 'Matthews', 'Rock Hill'], ['the Rail Trail in South End', 'the U.S. National Whitewater Center', 'Freedom Park']),
  m('san-antonio', 'San Antonio', 'Texas', 'the San Antonio area', ['New Braunfels', 'Boerne', 'San Marcos', 'Schertz', 'Converse'], ['the River Walk', 'the Pearl district', 'the San Antonio Missions']),
  m('portland', 'Portland', 'Oregon', 'the Portland area', ['Vancouver (WA)', 'Beaverton', 'Gresham', 'Hillsboro', 'Lake Oswego'], ['Forest Park', "Powell's City of Books", 'a drive through the Columbia River Gorge']),
  m('austin', 'Austin', 'Texas', 'the Austin area', ['Round Rock', 'Cedar Park', 'Georgetown', 'Pflugerville', 'San Marcos'], ['a swim at Barton Springs', 'the Lady Bird Lake trail', 'live music on South Congress']),
  m('las-vegas', 'Las Vegas', 'Nevada', 'the Las Vegas Valley', ['Henderson', 'North Las Vegas', 'Summerlin', 'Boulder City'], ['Red Rock Canyon', 'the Arts District', 'a show on the Strip']),
  m('nashville', 'Nashville', 'Tennessee', 'Middle Tennessee', ['Franklin', 'Murfreesboro', 'Brentwood', 'Hendersonville', 'Clarksville'], ['live music on Lower Broadway', 'Centennial Park', 'the Pedestrian Bridge at sunset']),
];
