/**
 * GeofilterX — country & region database, plus location matching.
 * Loaded by the content script (isolated world) and the popup.
 *
 * Covers every country + the region strings X returns when users
 * opt for privacy (e.g. "South Asia", "East Asia & Pacific", "Africa").
 *
 * Each country belongs to one REGION for group filtering.
 * The keyword list maps "Account based in" values AND self-reported
 * location strings to country/region codes.
 */

/* ── Regions ─────────────────────────────────────────────────────
 * These match the region values X actually returns in the
 * "Account based in" field when a user chooses region-level privacy.
 * ─────────────────────────────────────────────────────────────── */
const REGIONS = [
  {
    id: "NORTH_AMERICA",
    name: "North America",
    xLabels: ["north america"],
  },
  {
    id: "WESTERN_EUROPE",
    name: "Western Europe",
    xLabels: ["western europe"],
  },
  {
    id: "EASTERN_EUROPE",
    name: "Eastern Europe",
    xLabels: ["eastern europe", "central and eastern europe"],
  },
  {
    id: "SOUTH_ASIA",
    name: "South Asia",
    xLabels: ["south asia"],
  },
  {
    id: "SOUTHEAST_ASIA",
    name: "Southeast Asia",
    xLabels: ["southeast asia", "south-east asia"],
  },
  {
    id: "EAST_ASIA_PACIFIC",
    name: "East Asia & Pacific",
    xLabels: ["east asia & pacific", "east asia and pacific", "east asia", "asia pacific"],
  },
  {
    id: "MIDDLE_EAST",
    name: "Middle East & North Africa",
    xLabels: ["middle east", "middle east & north africa", "middle east and north africa", "mena"],
  },
  {
    id: "AFRICA",
    name: "Sub-Saharan Africa",
    xLabels: ["africa", "sub-saharan africa"],
  },
  {
    id: "LATIN_AMERICA",
    name: "Latin America & Caribbean",
    xLabels: ["latin america", "latin america & caribbean", "latin america and caribbean",
              "central america", "south america", "caribbean"],
  },
  {
    id: "OCEANIA",
    name: "Oceania",
    xLabels: ["oceania", "pacific islands"],
  },
  {
    id: "CENTRAL_ASIA",
    name: "Central Asia",
    xLabels: ["central asia", "central and southwest asia"],
  },
];

/* ── Countries ───────────────────────────────────────────────── */
const COUNTRIES = [
  // ══════════════════════ NORTH AMERICA ══════════════════════
  {
    code: "US", name: "United States", region: "NORTH_AMERICA",
    keywords: [
      "united states", "usa", "u.s.a", "u.s.", "america",
      "new york", "los angeles", "chicago", "houston", "phoenix",
      "philadelphia", "san antonio", "san diego", "dallas", "austin",
      "san francisco", "seattle", "denver", "boston", "nashville",
      "portland", "las vegas", "atlanta", "miami", "tampa",
      "minneapolis", "detroit", "charlotte", "raleigh", "orlando",
      "pittsburgh", "cleveland", "cincinnati", "st. louis", "kansas city",
      "alabama", "alaska", "arizona", "arkansas", "california",
      "colorado", "connecticut", "delaware", "florida", "georgia",
      "hawaii", "idaho", "illinois", "indiana", "iowa",
      "kansas", "kentucky", "louisiana", "maine", "maryland",
      "massachusetts", "michigan", "minnesota", "mississippi", "missouri",
      "montana", "nebraska", "nevada", "new hampshire", "new jersey",
      "new mexico", "north carolina", "north dakota", "ohio", "oklahoma",
      "oregon", "pennsylvania", "rhode island", "south carolina", "south dakota",
      "tennessee", "texas", "utah", "vermont", "virginia",
      "washington", "west virginia", "wisconsin", "wyoming",
      "brooklyn", "manhattan", "queens", "the bronx", "staten island",
      "silicon valley", "bay area", "socal", "norcal", "dmv",
      ", al", ", ak", ", az", ", ar", ", ca", ", co", ", ct", ", de",
      ", fl", ", ga", ", hi", ", id", ", il", ", in", ", ia", ", ks",
      ", ky", ", la", ", me", ", md", ", ma", ", mi", ", mn", ", ms",
      ", mo", ", mt", ", ne", ", nv", ", nh", ", nj", ", nm", ", ny",
      ", nc", ", nd", ", oh", ", ok", ", or", ", pa", ", ri", ", sc",
      ", sd", ", tn", ", tx", ", ut", ", vt", ", va", ", wa", ", wv",
      ", wi", ", wy", ", dc"
    ]
  },
  {
    code: "CA", name: "Canada", region: "NORTH_AMERICA",
    keywords: [
      "canada", "canadian", "toronto", "vancouver", "montreal",
      "calgary", "edmonton", "ottawa", "winnipeg", "quebec",
      "ontario", "british columbia", "alberta", "manitoba",
      "saskatchewan", "nova scotia", "new brunswick",
      "newfoundland", "prince edward island", "yukon",
      "halifax", "victoria bc", "mississauga", "brampton"
    ]
  },

  // ══════════════════════ WESTERN EUROPE ══════════════════════
  {
    code: "GB", name: "United Kingdom", region: "WESTERN_EUROPE",
    keywords: [
      "united kingdom", "england", "scotland", "wales", "northern ireland",
      "london", "manchester", "birmingham", "leeds", "glasgow",
      "liverpool", "edinburgh", "bristol", "cardiff", "belfast",
      "sheffield", "nottingham", "leicester", "coventry", "bradford",
      "brighton", "oxford", "cambridge", "york", "bath",
      "uk", "u.k.", "britain", "british"
    ]
  },
  {
    code: "DE", name: "Germany", region: "WESTERN_EUROPE",
    keywords: [
      "germany", "deutschland", "german", "berlin", "munich",
      "münchen", "hamburg", "frankfurt", "cologne", "köln",
      "düsseldorf", "stuttgart", "dortmund", "essen", "leipzig",
      "bremen", "dresden", "hannover", "nuremberg", "nürnberg",
      "bavaria", "bayern"
    ]
  },
  {
    code: "FR", name: "France", region: "WESTERN_EUROPE",
    keywords: [
      "france", "french", "paris", "marseille", "lyon",
      "toulouse", "nice", "nantes", "strasbourg", "montpellier",
      "bordeaux", "lille", "rennes", "reims", "toulon",
      "île-de-france", "provence", "normandy", "brittany"
    ]
  },
  {
    code: "IT", name: "Italy", region: "WESTERN_EUROPE",
    keywords: [
      "italy", "italia", "italian", "rome", "roma",
      "milan", "milano", "naples", "napoli", "turin", "torino",
      "florence", "firenze", "venice", "venezia", "bologna",
      "genoa", "genova", "palermo", "sicily", "sardinia"
    ]
  },
  {
    code: "ES", name: "Spain", region: "WESTERN_EUROPE",
    keywords: [
      "spain", "españa", "spanish", "madrid", "barcelona",
      "valencia", "seville", "sevilla", "zaragoza", "málaga",
      "malaga", "bilbao", "alicante", "córdoba", "granada",
      "catalonia", "cataluña", "andalusia", "andalucía"
    ]
  },
  {
    code: "NL", name: "Netherlands", region: "WESTERN_EUROPE",
    keywords: [
      "netherlands", "dutch", "holland", "amsterdam", "rotterdam",
      "the hague", "den haag", "utrecht", "eindhoven", "groningen",
      "tilburg", "nederland"
    ]
  },
  {
    code: "BE", name: "Belgium", region: "WESTERN_EUROPE",
    keywords: [
      "belgium", "belgian", "brussels", "bruxelles", "antwerp",
      "ghent", "bruges", "liège", "belgique", "belgië"
    ]
  },
  {
    code: "CH", name: "Switzerland", region: "WESTERN_EUROPE",
    keywords: [
      "switzerland", "swiss", "zurich", "zürich", "geneva",
      "genève", "bern", "basel", "lausanne", "schweiz", "suisse"
    ]
  },
  {
    code: "AT", name: "Austria", region: "WESTERN_EUROPE",
    keywords: [
      "austria", "austrian", "vienna", "wien", "salzburg",
      "innsbruck", "graz", "linz", "österreich"
    ]
  },
  {
    code: "SE", name: "Sweden", region: "WESTERN_EUROPE",
    keywords: [
      "sweden", "swedish", "stockholm", "göteborg", "gothenburg",
      "malmö", "malmo", "uppsala", "sverige"
    ]
  },
  {
    code: "NO", name: "Norway", region: "WESTERN_EUROPE",
    keywords: [
      "norway", "norwegian", "oslo", "bergen", "trondheim",
      "stavanger", "tromsø", "norge"
    ]
  },
  {
    code: "DK", name: "Denmark", region: "WESTERN_EUROPE",
    keywords: [
      "denmark", "danish", "copenhagen", "københavn", "aarhus",
      "odense", "aalborg", "danmark"
    ]
  },
  {
    code: "FI", name: "Finland", region: "WESTERN_EUROPE",
    keywords: [
      "finland", "finnish", "helsinki", "tampere", "turku",
      "oulu", "suomi"
    ]
  },
  {
    code: "IE", name: "Ireland", region: "WESTERN_EUROPE",
    keywords: [
      "ireland", "irish", "dublin", "cork", "galway",
      "limerick", "waterford", "éire"
    ]
  },
  {
    code: "PT", name: "Portugal", region: "WESTERN_EUROPE",
    keywords: [
      "portugal", "portuguese", "lisbon", "lisboa", "porto",
      "faro", "coimbra", "braga"
    ]
  },
  {
    code: "GR", name: "Greece", region: "WESTERN_EUROPE",
    keywords: [
      "greece", "greek", "athens", "thessaloniki", "ελλάδα",
      "αθήνα", "crete", "mykonos", "santorini"
    ]
  },
  {
    code: "LU", name: "Luxembourg", region: "WESTERN_EUROPE",
    keywords: ["luxembourg", "luxemburg"]
  },
  {
    code: "IS", name: "Iceland", region: "WESTERN_EUROPE",
    keywords: ["iceland", "icelandic", "reykjavik", "reykjavík", "ísland"]
  },
  {
    code: "MT", name: "Malta", region: "WESTERN_EUROPE",
    keywords: ["malta", "maltese", "valletta"]
  },
  {
    code: "CY", name: "Cyprus", region: "WESTERN_EUROPE",
    keywords: ["cyprus", "cypriot", "nicosia", "limassol", "κύπρος"]
  },
  {
    code: "AD", name: "Andorra", region: "WESTERN_EUROPE",
    keywords: ["andorra"]
  },
  {
    code: "MC", name: "Monaco", region: "WESTERN_EUROPE",
    keywords: ["monaco"]
  },
  {
    code: "LI", name: "Liechtenstein", region: "WESTERN_EUROPE",
    keywords: ["liechtenstein", "vaduz"]
  },
  {
    code: "SM", name: "San Marino", region: "WESTERN_EUROPE",
    keywords: ["san marino"]
  },

  // ══════════════════════ EASTERN EUROPE ══════════════════════
  {
    code: "RU", name: "Russia", region: "EASTERN_EUROPE",
    keywords: [
      "russia", "russian", "moscow", "москва", "saint petersburg",
      "санкт-петербург", "россия", "novosibirsk", "yekaterinburg",
      "kazan", "nizhny novgorod", "chelyabinsk", "samara", "ufa"
    ]
  },
  {
    code: "PL", name: "Poland", region: "EASTERN_EUROPE",
    keywords: [
      "poland", "polska", "polish", "warsaw", "warszawa",
      "kraków", "krakow", "łódź", "wrocław", "wroclaw",
      "poznań", "gdańsk", "gdansk"
    ]
  },
  {
    code: "UA", name: "Ukraine", region: "EASTERN_EUROPE",
    keywords: [
      "ukraine", "ukrainian", "kyiv", "київ", "kharkiv",
      "odesa", "lviv", "україна"
    ]
  },
  {
    code: "RO", name: "Romania", region: "EASTERN_EUROPE",
    keywords: [
      "romania", "romanian", "bucharest", "bucurești", "cluj",
      "timișoara", "iași", "constanța"
    ]
  },
  {
    code: "CZ", name: "Czech Republic", region: "EASTERN_EUROPE",
    keywords: [
      "czech republic", "czechia", "czech", "prague", "praha",
      "brno", "ostrava", "česko"
    ]
  },
  {
    code: "HU", name: "Hungary", region: "EASTERN_EUROPE",
    keywords: [
      "hungary", "hungarian", "budapest", "debrecen", "szeged",
      "magyarország"
    ]
  },
  {
    code: "BG", name: "Bulgaria", region: "EASTERN_EUROPE",
    keywords: ["bulgaria", "bulgarian", "sofia", "софия", "plovdiv", "varna"]
  },
  {
    code: "RS", name: "Serbia", region: "EASTERN_EUROPE",
    keywords: ["serbia", "serbian", "belgrade", "beograd", "novi sad", "србија"]
  },
  {
    code: "HR", name: "Croatia", region: "EASTERN_EUROPE",
    keywords: ["croatia", "croatian", "zagreb", "split", "dubrovnik", "hrvatska"]
  },
  {
    code: "SK", name: "Slovakia", region: "EASTERN_EUROPE",
    keywords: ["slovakia", "slovak", "bratislava", "košice", "slovensko"]
  },
  {
    code: "SI", name: "Slovenia", region: "EASTERN_EUROPE",
    keywords: ["slovenia", "slovenian", "ljubljana", "maribor", "slovenija"]
  },
  {
    code: "BA", name: "Bosnia and Herzegovina", region: "EASTERN_EUROPE",
    keywords: ["bosnia", "herzegovina", "sarajevo", "banja luka"]
  },
  {
    code: "AL", name: "Albania", region: "EASTERN_EUROPE",
    keywords: ["albania", "albanian", "tirana", "tiranë", "shqipëri"]
  },
  {
    code: "MK", name: "North Macedonia", region: "EASTERN_EUROPE",
    keywords: ["north macedonia", "macedonia", "skopje", "македонија"]
  },
  {
    code: "ME", name: "Montenegro", region: "EASTERN_EUROPE",
    keywords: ["montenegro", "podgorica", "crna gora"]
  },
  {
    code: "XK", name: "Kosovo", region: "EASTERN_EUROPE",
    keywords: ["kosovo", "pristina", "prishtina", "prishtinë"]
  },
  {
    code: "BY", name: "Belarus", region: "EASTERN_EUROPE",
    keywords: ["belarus", "belarusian", "minsk", "мінск", "беларусь"]
  },
  {
    code: "MD", name: "Moldova", region: "EASTERN_EUROPE",
    keywords: ["moldova", "moldovan", "chișinău", "chisinau"]
  },
  {
    code: "LT", name: "Lithuania", region: "EASTERN_EUROPE",
    keywords: ["lithuania", "lithuanian", "vilnius", "kaunas", "lietuva"]
  },
  {
    code: "LV", name: "Latvia", region: "EASTERN_EUROPE",
    keywords: ["latvia", "latvian", "riga", "latvija"]
  },
  {
    code: "EE", name: "Estonia", region: "EASTERN_EUROPE",
    keywords: ["estonia", "estonian", "tallinn", "tartu", "eesti"]
  },
  {
    code: "GE", name: "Georgia", region: "EASTERN_EUROPE",
    keywords: ["georgia country", "tbilisi", "საქართველო", "batumi"]
  },
  {
    code: "AM", name: "Armenia", region: "EASTERN_EUROPE",
    keywords: ["armenia", "armenian", "yerevan", "երևան", "հայաստան"]
  },
  {
    code: "AZ", name: "Azerbaijan", region: "EASTERN_EUROPE",
    keywords: ["azerbaijan", "azerbaijani", "baku", "bakı", "azərbaycan"]
  },

  // ══════════════════════ SOUTH ASIA ══════════════════════════
  {
    code: "IN", name: "India", region: "SOUTH_ASIA",
    keywords: [
      "india", "indian", "mumbai", "delhi", "bangalore", "bengaluru",
      "hyderabad", "chennai", "kolkata", "pune", "ahmedabad",
      "jaipur", "lucknow", "surat", "kanpur", "nagpur",
      "indore", "bhopal", "patna", "vadodara", "goa",
      "kerala", "tamil nadu", "karnataka", "maharashtra",
      "rajasthan", "gujarat", "uttar pradesh", "west bengal",
      "madhya pradesh", "andhra pradesh", "telangana", "noida",
      "gurgaon", "gurugram", "chandigarh", "thiruvananthapuram",
      "coimbatore", "visakhapatnam", "kochi"
    ]
  },
  {
    code: "PK", name: "Pakistan", region: "SOUTH_ASIA",
    keywords: [
      "pakistan", "pakistani", "karachi", "lahore", "islamabad",
      "rawalpindi", "faisalabad", "multan", "peshawar", "quetta"
    ]
  },
  {
    code: "BD", name: "Bangladesh", region: "SOUTH_ASIA",
    keywords: [
      "bangladesh", "bangladeshi", "dhaka", "chittagong", "chattogram",
      "sylhet", "rajshahi", "বাংলাদেশ"
    ]
  },
  {
    code: "LK", name: "Sri Lanka", region: "SOUTH_ASIA",
    keywords: ["sri lanka", "colombo", "kandy", "galle", "ශ්‍රී ලංකා"]
  },
  {
    code: "NP", name: "Nepal", region: "SOUTH_ASIA",
    keywords: ["nepal", "nepali", "kathmandu", "pokhara", "नेपाल"]
  },
  {
    code: "AF", name: "Afghanistan", region: "SOUTH_ASIA",
    keywords: ["afghanistan", "afghan", "kabul", "kandahar", "herat", "افغانستان"]
  },
  {
    code: "BT", name: "Bhutan", region: "SOUTH_ASIA",
    keywords: ["bhutan", "bhutanese", "thimphu"]
  },
  {
    code: "MV", name: "Maldives", region: "SOUTH_ASIA",
    keywords: ["maldives", "maldivian", "malé"]
  },

  // ══════════════════════ SOUTHEAST ASIA ═════════════════════
  {
    code: "ID", name: "Indonesia", region: "SOUTHEAST_ASIA",
    keywords: [
      "indonesia", "indonesian", "jakarta", "surabaya", "bandung",
      "medan", "semarang", "makassar", "palembang", "bali", "yogyakarta"
    ]
  },
  {
    code: "PH", name: "Philippines", region: "SOUTHEAST_ASIA",
    keywords: [
      "philippines", "filipino", "manila", "quezon city", "davao",
      "cebu", "pilipinas", "makati", "taguig"
    ]
  },
  {
    code: "VN", name: "Vietnam", region: "SOUTHEAST_ASIA",
    keywords: [
      "vietnam", "vietnamese", "ho chi minh", "hanoi", "hà nội",
      "da nang", "đà nẵng", "saigon", "việt nam"
    ]
  },
  {
    code: "TH", name: "Thailand", region: "SOUTHEAST_ASIA",
    keywords: [
      "thailand", "thai", "bangkok", "chiang mai", "phuket",
      "pattaya", "ประเทศไทย", "กรุงเทพ"
    ]
  },
  {
    code: "MY", name: "Malaysia", region: "SOUTHEAST_ASIA",
    keywords: [
      "malaysia", "malaysian", "kuala lumpur", "penang", "johor",
      "sabah", "sarawak", "malacca", "putrajaya"
    ]
  },
  {
    code: "SG", name: "Singapore", region: "SOUTHEAST_ASIA",
    keywords: ["singapore", "singaporean", "sg"]
  },
  {
    code: "MM", name: "Myanmar", region: "SOUTHEAST_ASIA",
    keywords: ["myanmar", "burma", "burmese", "yangon", "naypyidaw", "mandalay"]
  },
  {
    code: "KH", name: "Cambodia", region: "SOUTHEAST_ASIA",
    keywords: ["cambodia", "cambodian", "phnom penh", "siem reap", "កម្ពុជា"]
  },
  {
    code: "LA", name: "Laos", region: "SOUTHEAST_ASIA",
    keywords: ["laos", "lao", "vientiane", "ລາວ"]
  },
  {
    code: "BN", name: "Brunei", region: "SOUTHEAST_ASIA",
    keywords: ["brunei", "bandar seri begawan"]
  },
  {
    code: "TL", name: "Timor-Leste", region: "SOUTHEAST_ASIA",
    keywords: ["timor-leste", "east timor", "dili"]
  },

  // ══════════════════════ EAST ASIA & PACIFIC ════════════════
  {
    code: "JP", name: "Japan", region: "EAST_ASIA_PACIFIC",
    keywords: [
      "japan", "japanese", "tokyo", "osaka", "kyoto",
      "yokohama", "nagoya", "sapporo", "kobe", "fukuoka",
      "hiroshima", "sendai", "kawasaki", "nihon", "nippon",
      "日本", "東京", "大阪"
    ]
  },
  {
    code: "KR", name: "South Korea", region: "EAST_ASIA_PACIFIC",
    keywords: [
      "south korea", "korea", "korean", "seoul", "busan",
      "incheon", "daegu", "daejeon", "gwangju", "ulsan",
      "대한민국", "서울", "한국"
    ]
  },
  {
    code: "CN", name: "China", region: "EAST_ASIA_PACIFIC",
    keywords: [
      "china", "chinese", "beijing", "shanghai", "guangzhou",
      "shenzhen", "chengdu", "hangzhou", "wuhan", "nanjing",
      "tianjin", "chongqing", "中国", "北京", "上海", "深圳", "广州"
    ]
  },
  {
    code: "TW", name: "Taiwan", region: "EAST_ASIA_PACIFIC",
    keywords: ["taiwan", "taiwanese", "taipei", "台灣", "台北", "kaohsiung", "taichung"]
  },
  {
    code: "HK", name: "Hong Kong", region: "EAST_ASIA_PACIFIC",
    keywords: ["hong kong", "hk", "香港"]
  },
  {
    code: "MO", name: "Macau", region: "EAST_ASIA_PACIFIC",
    keywords: ["macau", "macao", "澳門"]
  },
  {
    code: "MN", name: "Mongolia", region: "EAST_ASIA_PACIFIC",
    keywords: ["mongolia", "mongolian", "ulaanbaatar", "монгол"]
  },
  {
    code: "KP", name: "North Korea", region: "EAST_ASIA_PACIFIC",
    keywords: ["north korea", "dprk", "pyongyang"]
  },

  // ══════════════════════ OCEANIA ════════════════════════════
  {
    code: "AU", name: "Australia", region: "OCEANIA",
    keywords: [
      "australia", "australian", "sydney", "melbourne", "brisbane",
      "perth", "adelaide", "canberra", "hobart", "darwin",
      "gold coast", "new south wales", "queensland", "victoria au",
      "tasmania", "western australia", "south australia", "aussie"
    ]
  },
  {
    code: "NZ", name: "New Zealand", region: "OCEANIA",
    keywords: [
      "new zealand", "auckland", "wellington", "christchurch",
      "hamilton nz", "tauranga", "kiwi", "aotearoa"
    ]
  },
  {
    code: "FJ", name: "Fiji", region: "OCEANIA",
    keywords: ["fiji", "fijian", "suva"]
  },
  {
    code: "PG", name: "Papua New Guinea", region: "OCEANIA",
    keywords: ["papua new guinea", "port moresby"]
  },
  {
    code: "WS", name: "Samoa", region: "OCEANIA",
    keywords: ["samoa", "samoan", "apia"]
  },
  {
    code: "TO", name: "Tonga", region: "OCEANIA",
    keywords: ["tonga", "tongan", "nukuʻalofa"]
  },
  {
    code: "VU", name: "Vanuatu", region: "OCEANIA",
    keywords: ["vanuatu", "port vila"]
  },
  {
    code: "SB", name: "Solomon Islands", region: "OCEANIA",
    keywords: ["solomon islands", "honiara"]
  },
  {
    code: "GU", name: "Guam", region: "OCEANIA",
    keywords: ["guam"]
  },

  // ══════════════════════ MIDDLE EAST & NORTH AFRICA ═════════
  {
    code: "SA", name: "Saudi Arabia", region: "MIDDLE_EAST",
    keywords: [
      "saudi arabia", "saudi", "riyadh", "jeddah", "mecca",
      "medina", "dammam", "المملكة العربية السعودية", "الرياض", "جدة"
    ]
  },
  {
    code: "AE", name: "United Arab Emirates", region: "MIDDLE_EAST",
    keywords: [
      "uae", "u.a.e.", "united arab emirates", "dubai", "abu dhabi",
      "sharjah", "ajman", "ras al khaimah", "fujairah", "الإمارات", "دبي"
    ]
  },
  {
    code: "TR", name: "Turkey", region: "MIDDLE_EAST",
    keywords: [
      "turkey", "türkiye", "turkish", "istanbul", "ankara",
      "izmir", "bursa", "antalya", "adana", "gaziantep",
      "konya", "mersin"
    ]
  },
  {
    code: "EG", name: "Egypt", region: "MIDDLE_EAST",
    keywords: ["egypt", "egyptian", "cairo", "alexandria", "giza", "مصر", "القاهرة"]
  },
  {
    code: "IL", name: "Israel", region: "MIDDLE_EAST",
    keywords: ["israel", "israeli", "tel aviv", "jerusalem", "haifa", "ישראל", "תל אביב"]
  },
  {
    code: "IQ", name: "Iraq", region: "MIDDLE_EAST",
    keywords: ["iraq", "iraqi", "baghdad", "erbil", "basra", "العراق"]
  },
  {
    code: "IR", name: "Iran", region: "MIDDLE_EAST",
    keywords: ["iran", "iranian", "tehran", "isfahan", "ایران", "تهران"]
  },
  {
    code: "JO", name: "Jordan", region: "MIDDLE_EAST",
    keywords: ["jordan", "jordanian", "amman", "الأردن", "عمّان"]
  },
  {
    code: "LB", name: "Lebanon", region: "MIDDLE_EAST",
    keywords: ["lebanon", "lebanese", "beirut", "لبنان", "بيروت"]
  },
  {
    code: "KW", name: "Kuwait", region: "MIDDLE_EAST",
    keywords: ["kuwait", "kuwaiti", "الكويت"]
  },
  {
    code: "QA", name: "Qatar", region: "MIDDLE_EAST",
    keywords: ["qatar", "qatari", "doha", "قطر", "الدوحة"]
  },
  {
    code: "BH", name: "Bahrain", region: "MIDDLE_EAST",
    keywords: ["bahrain", "bahraini", "manama", "البحرين"]
  },
  {
    code: "OM", name: "Oman", region: "MIDDLE_EAST",
    keywords: ["oman", "omani", "muscat", "عُمان"]
  },
  {
    code: "YE", name: "Yemen", region: "MIDDLE_EAST",
    keywords: ["yemen", "yemeni", "sana'a", "sanaa", "aden", "اليمن"]
  },
  {
    code: "SY", name: "Syria", region: "MIDDLE_EAST",
    keywords: ["syria", "syrian", "damascus", "aleppo", "سوريا"]
  },
  {
    code: "PS", name: "Palestine", region: "MIDDLE_EAST",
    keywords: ["palestine", "palestinian", "gaza", "ramallah", "فلسطين"]
  },
  {
    code: "LY", name: "Libya", region: "MIDDLE_EAST",
    keywords: ["libya", "libyan", "tripoli", "benghazi", "ليبيا"]
  },
  {
    code: "TN", name: "Tunisia", region: "MIDDLE_EAST",
    keywords: ["tunisia", "tunisian", "tunis", "تونس"]
  },
  {
    code: "DZ", name: "Algeria", region: "MIDDLE_EAST",
    keywords: ["algeria", "algerian", "algiers", "الجزائر"]
  },
  {
    code: "MA", name: "Morocco", region: "MIDDLE_EAST",
    keywords: ["morocco", "moroccan", "casablanca", "rabat", "marrakech", "المغرب"]
  },

  // ══════════════════════ SUB-SAHARAN AFRICA ═════════════════
  {
    code: "NG", name: "Nigeria", region: "AFRICA",
    keywords: [
      "nigeria", "nigerian", "lagos", "abuja", "kano",
      "ibadan", "port harcourt", "benin city", "kaduna"
    ]
  },
  {
    code: "ZA", name: "South Africa", region: "AFRICA",
    keywords: [
      "south africa", "johannesburg", "cape town", "durban",
      "pretoria", "soweto", "port elizabeth", "bloemfontein"
    ]
  },
  {
    code: "KE", name: "Kenya", region: "AFRICA",
    keywords: ["kenya", "kenyan", "nairobi", "mombasa", "kisumu"]
  },
  {
    code: "GH", name: "Ghana", region: "AFRICA",
    keywords: ["ghana", "ghanaian", "accra", "kumasi", "tamale"]
  },
  {
    code: "ET", name: "Ethiopia", region: "AFRICA",
    keywords: ["ethiopia", "ethiopian", "addis ababa"]
  },
  {
    code: "TZ", name: "Tanzania", region: "AFRICA",
    keywords: ["tanzania", "tanzanian", "dar es salaam", "dodoma", "zanzibar"]
  },
  {
    code: "UG", name: "Uganda", region: "AFRICA",
    keywords: ["uganda", "ugandan", "kampala"]
  },
  {
    code: "RW", name: "Rwanda", region: "AFRICA",
    keywords: ["rwanda", "rwandan", "kigali"]
  },
  {
    code: "SN", name: "Senegal", region: "AFRICA",
    keywords: ["senegal", "senegalese", "dakar"]
  },
  {
    code: "CI", name: "Côte d'Ivoire", region: "AFRICA",
    keywords: ["côte d'ivoire", "cote d'ivoire", "ivory coast", "abidjan", "yamoussoukro"]
  },
  {
    code: "CM", name: "Cameroon", region: "AFRICA",
    keywords: ["cameroon", "cameroonian", "douala", "yaoundé", "yaounde"]
  },
  {
    code: "CD", name: "DR Congo", region: "AFRICA",
    keywords: ["dr congo", "democratic republic of the congo", "drc", "kinshasa", "lubumbashi"]
  },
  {
    code: "CG", name: "Republic of Congo", region: "AFRICA",
    keywords: ["republic of congo", "congo-brazzaville", "brazzaville"]
  },
  {
    code: "AO", name: "Angola", region: "AFRICA",
    keywords: ["angola", "angolan", "luanda"]
  },
  {
    code: "MZ", name: "Mozambique", region: "AFRICA",
    keywords: ["mozambique", "mozambican", "maputo"]
  },
  {
    code: "ZW", name: "Zimbabwe", region: "AFRICA",
    keywords: ["zimbabwe", "zimbabwean", "harare", "bulawayo"]
  },
  {
    code: "ZM", name: "Zambia", region: "AFRICA",
    keywords: ["zambia", "zambian", "lusaka"]
  },
  {
    code: "MW", name: "Malawi", region: "AFRICA",
    keywords: ["malawi", "malawian", "lilongwe", "blantyre"]
  },
  {
    code: "MG", name: "Madagascar", region: "AFRICA",
    keywords: ["madagascar", "malagasy", "antananarivo"]
  },
  {
    code: "ML", name: "Mali", region: "AFRICA",
    keywords: ["mali", "malian", "bamako"]
  },
  {
    code: "BF", name: "Burkina Faso", region: "AFRICA",
    keywords: ["burkina faso", "burkinabé", "ouagadougou"]
  },
  {
    code: "NE", name: "Niger", region: "AFRICA",
    keywords: ["niger", "nigerien", "niamey"]
  },
  {
    code: "TD", name: "Chad", region: "AFRICA",
    keywords: ["chad", "chadian", "n'djamena"]
  },
  {
    code: "SO", name: "Somalia", region: "AFRICA",
    keywords: ["somalia", "somali", "mogadishu", "الصومال"]
  },
  {
    code: "SD", name: "Sudan", region: "AFRICA",
    keywords: ["sudan", "sudanese", "khartoum", "السودان"]
  },
  {
    code: "SS", name: "South Sudan", region: "AFRICA",
    keywords: ["south sudan", "juba"]
  },
  {
    code: "ER", name: "Eritrea", region: "AFRICA",
    keywords: ["eritrea", "eritrean", "asmara"]
  },
  {
    code: "DJ", name: "Djibouti", region: "AFRICA",
    keywords: ["djibouti"]
  },
  {
    code: "GA", name: "Gabon", region: "AFRICA",
    keywords: ["gabon", "gabonese", "libreville"]
  },
  {
    code: "GQ", name: "Equatorial Guinea", region: "AFRICA",
    keywords: ["equatorial guinea", "malabo"]
  },
  {
    code: "BJ", name: "Benin", region: "AFRICA",
    keywords: ["benin", "beninese", "porto-novo", "cotonou"]
  },
  {
    code: "TG", name: "Togo", region: "AFRICA",
    keywords: ["togo", "togolese", "lomé"]
  },
  {
    code: "SL", name: "Sierra Leone", region: "AFRICA",
    keywords: ["sierra leone", "freetown"]
  },
  {
    code: "LR", name: "Liberia", region: "AFRICA",
    keywords: ["liberia", "liberian", "monrovia"]
  },
  {
    code: "GN", name: "Guinea", region: "AFRICA",
    keywords: ["guinea", "guinean", "conakry"]
  },
  {
    code: "GW", name: "Guinea-Bissau", region: "AFRICA",
    keywords: ["guinea-bissau", "bissau"]
  },
  {
    code: "GM", name: "Gambia", region: "AFRICA",
    keywords: ["gambia", "gambian", "banjul"]
  },
  {
    code: "CV", name: "Cape Verde", region: "AFRICA",
    keywords: ["cape verde", "cabo verde", "praia"]
  },
  {
    code: "MR", name: "Mauritania", region: "AFRICA",
    keywords: ["mauritania", "mauritanian", "nouakchott"]
  },
  {
    code: "MU", name: "Mauritius", region: "AFRICA",
    keywords: ["mauritius", "mauritian", "port louis"]
  },
  {
    code: "SC", name: "Seychelles", region: "AFRICA",
    keywords: ["seychelles"]
  },
  {
    code: "KM", name: "Comoros", region: "AFRICA",
    keywords: ["comoros", "moroni"]
  },
  {
    code: "ST", name: "São Tomé and Príncipe", region: "AFRICA",
    keywords: ["são tomé", "sao tome"]
  },
  {
    code: "NA", name: "Namibia", region: "AFRICA",
    keywords: ["namibia", "namibian", "windhoek"]
  },
  {
    code: "BW", name: "Botswana", region: "AFRICA",
    keywords: ["botswana", "gaborone"]
  },
  {
    code: "LS", name: "Lesotho", region: "AFRICA",
    keywords: ["lesotho", "maseru"]
  },
  {
    code: "SZ", name: "Eswatini", region: "AFRICA",
    keywords: ["eswatini", "swaziland", "mbabane"]
  },
  {
    code: "BI", name: "Burundi", region: "AFRICA",
    keywords: ["burundi", "burundian", "bujumbura", "gitega"]
  },
  {
    code: "CF", name: "Central African Republic", region: "AFRICA",
    keywords: ["central african republic", "bangui"]
  },

  // ══════════════════════ LATIN AMERICA & CARIBBEAN ══════════
  {
    code: "BR", name: "Brazil", region: "LATIN_AMERICA",
    keywords: [
      "brazil", "brasil", "brazilian", "são paulo", "sao paulo",
      "rio de janeiro", "brasília", "brasilia", "salvador",
      "fortaleza", "belo horizonte", "manaus", "curitiba",
      "recife", "porto alegre", "belém", "goiânia"
    ]
  },
  {
    code: "MX", name: "Mexico", region: "LATIN_AMERICA",
    keywords: [
      "mexico", "méxico", "mexican", "mexicano", "cdmx",
      "ciudad de méxico", "guadalajara", "monterrey", "puebla",
      "tijuana", "cancún", "mérida", "chihuahua", "oaxaca",
      "leon", "querétaro"
    ]
  },
  {
    code: "AR", name: "Argentina", region: "LATIN_AMERICA",
    keywords: [
      "argentina", "argentino", "buenos aires", "córdoba argentina",
      "rosario", "mendoza", "tucumán", "la plata"
    ]
  },
  {
    code: "CO", name: "Colombia", region: "LATIN_AMERICA",
    keywords: [
      "colombia", "colombian", "bogotá", "bogota", "medellín",
      "medellin", "cali", "barranquilla", "cartagena"
    ]
  },
  {
    code: "CL", name: "Chile", region: "LATIN_AMERICA",
    keywords: ["chile", "chilean", "santiago", "valparaíso", "concepción"]
  },
  {
    code: "PE", name: "Peru", region: "LATIN_AMERICA",
    keywords: ["peru", "peruvian", "lima", "cusco", "arequipa"]
  },
  {
    code: "VE", name: "Venezuela", region: "LATIN_AMERICA",
    keywords: ["venezuela", "venezuelan", "caracas", "maracaibo", "valencia venezuela"]
  },
  {
    code: "EC", name: "Ecuador", region: "LATIN_AMERICA",
    keywords: ["ecuador", "ecuadorian", "quito", "guayaquil"]
  },
  {
    code: "BO", name: "Bolivia", region: "LATIN_AMERICA",
    keywords: ["bolivia", "bolivian", "la paz", "santa cruz", "sucre"]
  },
  {
    code: "PY", name: "Paraguay", region: "LATIN_AMERICA",
    keywords: ["paraguay", "paraguayan", "asunción", "asuncion"]
  },
  {
    code: "UY", name: "Uruguay", region: "LATIN_AMERICA",
    keywords: ["uruguay", "uruguayan", "montevideo"]
  },
  {
    code: "CR", name: "Costa Rica", region: "LATIN_AMERICA",
    keywords: ["costa rica", "san josé costa rica"]
  },
  {
    code: "PA", name: "Panama", region: "LATIN_AMERICA",
    keywords: ["panama", "panamanian", "panamá"]
  },
  {
    code: "GT", name: "Guatemala", region: "LATIN_AMERICA",
    keywords: ["guatemala", "guatemalan", "guatemala city"]
  },
  {
    code: "HN", name: "Honduras", region: "LATIN_AMERICA",
    keywords: ["honduras", "honduran", "tegucigalpa"]
  },
  {
    code: "SV", name: "El Salvador", region: "LATIN_AMERICA",
    keywords: ["el salvador", "salvadoran", "san salvador"]
  },
  {
    code: "NI", name: "Nicaragua", region: "LATIN_AMERICA",
    keywords: ["nicaragua", "nicaraguan", "managua"]
  },
  {
    code: "CU", name: "Cuba", region: "LATIN_AMERICA",
    keywords: ["cuba", "cuban", "havana", "habana"]
  },
  {
    code: "DO", name: "Dominican Republic", region: "LATIN_AMERICA",
    keywords: ["dominican republic", "dominican", "santo domingo"]
  },
  {
    code: "HT", name: "Haiti", region: "LATIN_AMERICA",
    keywords: ["haiti", "haitian", "port-au-prince"]
  },
  {
    code: "JM", name: "Jamaica", region: "LATIN_AMERICA",
    keywords: ["jamaica", "jamaican", "kingston"]
  },
  {
    code: "TT", name: "Trinidad and Tobago", region: "LATIN_AMERICA",
    keywords: ["trinidad", "tobago", "port of spain"]
  },
  {
    code: "PR", name: "Puerto Rico", region: "LATIN_AMERICA",
    keywords: ["puerto rico", "san juan pr", "boricua"]
  },
  {
    code: "BZ", name: "Belize", region: "LATIN_AMERICA",
    keywords: ["belize", "belmopan"]
  },
  {
    code: "GY", name: "Guyana", region: "LATIN_AMERICA",
    keywords: ["guyana", "guyanese", "georgetown guyana"]
  },
  {
    code: "SR", name: "Suriname", region: "LATIN_AMERICA",
    keywords: ["suriname", "paramaribo"]
  },
  {
    code: "BB", name: "Barbados", region: "LATIN_AMERICA",
    keywords: ["barbados", "bridgetown"]
  },
  {
    code: "BS", name: "Bahamas", region: "LATIN_AMERICA",
    keywords: ["bahamas", "nassau bahamas"]
  },

  {
    code: "FK", name: "Falkland Islands", region: "LATIN_AMERICA",
    keywords: ["falkland islands", "falklands", "malvinas", "stanley falklands"]
  },

  // ══════════════════════ CENTRAL ASIA ═══════════════════════
  {
    code: "KZ", name: "Kazakhstan", region: "CENTRAL_ASIA",
    keywords: ["kazakhstan", "kazakh", "astana", "almaty", "қазақстан"]
  },
  {
    code: "UZ", name: "Uzbekistan", region: "CENTRAL_ASIA",
    keywords: ["uzbekistan", "uzbek", "tashkent", "samarkand", "ўзбекистон"]
  },
  {
    code: "TM", name: "Turkmenistan", region: "CENTRAL_ASIA",
    keywords: ["turkmenistan", "turkmen", "ashgabat"]
  },
  {
    code: "TJ", name: "Tajikistan", region: "CENTRAL_ASIA",
    keywords: ["tajikistan", "tajik", "dushanbe"]
  },
  {
    code: "KG", name: "Kyrgyzstan", region: "CENTRAL_ASIA",
    keywords: ["kyrgyzstan", "kyrgyz", "bishkek"]
  },
  // ══════════════════════ TERRITORIES ON THE MAP ═════════════
  {
    code: "GL", name: "Greenland", region: "NORTH_AMERICA",
    keywords: ["greenland", "nuuk", "kalaallit nunaat"]
  },
  {
    code: "NC", name: "New Caledonia", region: "OCEANIA",
    keywords: ["new caledonia", "nouméa", "noumea", "nouvelle-calédonie"]
  },
  {
    code: "EH", name: "Western Sahara", region: "MIDDLE_EAST",
    keywords: ["western sahara", "laayoune", "sahrawi"]
  },
];

/* ── Region labels X uses that span more than one of our regions ── */
const MULTI_REGION_LABELS = {
  "europe": ["WESTERN_EUROPE", "EASTERN_EUROPE"],
  "asia": ["SOUTH_ASIA", "SOUTHEAST_ASIA", "EAST_ASIA_PACIFIC", "CENTRAL_ASIA"],
  "west asia": ["MIDDLE_EAST", "CENTRAL_ASIA"],
  "americas": ["NORTH_AMERICA", "LATIN_AMERICA"],
};

/* ── Lookup tables ───────────────────────────────────────────── */

const COUNTRY_BY_CODE = Object.fromEntries(COUNTRIES.map((c) => [c.code, c]));
const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

// Every keyword/name/label, longest first, so "new mexico" (US) beats
// "mexico" and "papua new guinea" beats "guinea".
const KEYWORD_INDEX = (() => {
  const list = [];
  for (const c of COUNTRIES) {
    for (const kw of new Set([c.name.toLowerCase(), ...c.keywords.map((k) => k.toLowerCase())])) {
      list.push({ kw, code: c.code });
    }
  }
  list.sort((a, b) => b.kw.length - a.kw.length);
  for (const item of list) {
    // Latin keywords match on word boundaries ("uk" must not match
    // "ukraine" or "milwaukee"); other scripts match as substrings.
    item.re = /^[\x00-\x7f\u00c0-\u024f]+$/.test(item.kw)
      ? new RegExp("(^|[^\\p{L}\\p{N}])" + item.kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}\\p{N}])", "u")
      : null;
  }
  return list;
})();

/** Flag emoji (🇺🇸) → "US". */
function flagToCode(text) {
  const m = text.match(/([\u{1F1E6}-\u{1F1FF}])([\u{1F1E6}-\u{1F1FF}])/u);
  if (!m) return null;
  const code = String.fromCharCode(m[1].codePointAt(0) - 0x1f1e6 + 65, m[2].codePointAt(0) - 0x1f1e6 + 65);
  return COUNTRY_BY_CODE[code] ? code : null;
}

/** Free-text location → country code, or null. */
function detectCountry(text) {
  if (!text) return null;
  const lower = String(text).toLowerCase().trim();
  if (!lower) return null;
  const flag = flagToCode(lower);
  if (flag) return flag;
  for (const { kw, code, re } of KEYWORD_INDEX) {
    if (re ? re.test(lower) : lower.includes(kw)) return code;
  }
  return null;
}

/** X region label ("South Asia") → array of region ids, or []. */
function detectRegions(label) {
  if (!label) return [];
  const lower = String(label).toLowerCase().trim();
  if (MULTI_REGION_LABELS[lower]) return MULTI_REGION_LABELS[lower];
  for (const region of REGIONS) {
    if (region.xLabels.includes(lower) || region.name.toLowerCase() === lower) return [region.id];
  }
  return [];
}

/**
 * Resolve a user's raw location data to { cc, regions, source }.
 *   basedIn:  X's platform-determined "Account based in" (country or region)
 *   location: the self-reported profile location (fallback)
 */
function resolveLocation(basedIn, location, useSelfReported) {
  if (basedIn) {
    const regions = detectRegions(basedIn);
    if (regions.length) return { cc: null, regions, source: "platform" };
    const lower = basedIn.toLowerCase().trim();
    const exact = COUNTRIES.find((c) => c.name.toLowerCase() === lower);
    const cc = exact ? exact.code : detectCountry(basedIn);
    if (cc) return { cc, regions: [COUNTRY_BY_CODE[cc].region], source: "platform" };
  }
  if (useSelfReported && location) {
    const cc = detectCountry(location);
    if (cc) return { cc, regions: [COUNTRY_BY_CODE[cc].region], source: "self-reported" };
  }
  return null;
}

function getCountriesInRegion(regionId) {
  return COUNTRIES.filter((c) => c.region === regionId).map((c) => c.code);
}

/**
 * The filter rule, shared by the content script and the popup's globe.
 * Entries are "c:US" (country) or "r:SOUTH_ASIA" (region).
 *   - The blacklist always wins.
 *   - An empty whitelist allows everywhere; otherwise only listed places pass.
 *   - Accounts X only places in a region ("South Asia") match region entries,
 *     and pass a whitelist that holds any country inside that region.
 * Returns "show", "hide" or "unknown" (no usable location).
 */
function locationVerdict(loc, whitelist, blacklist) {
  if (!loc) return "unknown";
  const { cc, regions } = loc;
  if (cc && blacklist.has("c:" + cc)) return "hide";
  if (regions.some((r) => blacklist.has("r:" + r))) return "hide";
  if (whitelist.size === 0) return "show";
  if (cc) return whitelist.has("c:" + cc) || regions.some((r) => whitelist.has("r:" + r)) ? "show" : "hide";
  return regions.some((r) => whitelist.has("r:" + r) || getCountriesInRegion(r).some((c) => whitelist.has("c:" + c)))
    ? "show" : "hide";
}

/** Human name for an entry id. */
function entryName(id) {
  const [kind, key] = [id.slice(0, 1), id.slice(2)];
  return kind === "r" ? REGION_BY_ID[key]?.name || key : COUNTRY_BY_CODE[key]?.name || key;
}

/** Old (v2) settings → new whitelist/blacklist. */
function migrateLegacySettings(old) {
  const regions = old.blockedRegions || [];
  const covered = new Set(regions.flatMap(getCountriesInRegion));
  const ids = [
    ...regions.map((r) => "r:" + r),
    ...(old.blockedCountries || []).filter((c) => !covered.has(c)).map((c) => "c:" + c),
  ];
  return old.filterMode === "allow" ? { whitelist: ids, blacklist: [] } : { whitelist: [], blacklist: ids };
}
