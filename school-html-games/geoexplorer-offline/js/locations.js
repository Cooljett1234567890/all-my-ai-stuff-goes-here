/* ============================================================================
   GeoExplorer Offline — js/locations.js
   91 curated real-world locations with exact coordinates + the "meta" clues that
   GeoGuessr players actually read: driving side, line colours, script, domain,
   pole style, biome, sun-side, landmark silhouettes and scene blueprints.

   Everything here is plain data. No modules, no fetch — it attaches to the
   global namespace so double-clicking index.html works over file://.
   ========================================================================== */
window.GeoOffline = window.GeoOffline || {};

(function (G) {
  'use strict';

  /* --------------------------------------------------------------------------
     REGION DEFAULTS
     Every location inherits its region's clue defaults and may override any
     individual field. This is how the renderer stays authentic without each
     location restating everything.
     -------------------------------------------------------------------------- */
  var REGIONS = {
    'north-america': {
      driving: 'right', line: 'yellow', pole: 'wood', script: 'latin', tld: '.com',
      arch: 'suburb', biome: 'temperate', plate: 'white', bollard: 'none',
      sun: 'south', hemisphere: 'north', lang: 'English', speedUnit: 'mph',
      carColor: '#d9dee6'
    },
    'south-america': {
      driving: 'right', line: 'yellow', pole: 'concrete', script: 'latin', tld: '.br',
      arch: 'lowrise', biome: 'tropical', plate: 'white', bollard: 'white',
      sun: 'north', hemisphere: 'south', lang: 'Portuguese', speedUnit: 'km/h',
      carColor: '#cfd6d0'
    },
    'europe': {
      driving: 'right', line: 'white', pole: 'concrete', script: 'latin', tld: '.de',
      arch: 'oldtown', biome: 'temperate', plate: 'white', bollard: 'white',
      sun: 'south', hemisphere: 'north', lang: 'German', speedUnit: 'km/h',
      carColor: '#b9c0c8'
    },
    'uk-ireland': {
      driving: 'left', line: 'white', pole: 'wood', script: 'latin', tld: '.co.uk',
      arch: 'brick', biome: 'oceanic', plate: 'yellow', bollard: 'none',
      sun: 'south', hemisphere: 'north', lang: 'English', speedUnit: 'mph',
      carColor: '#2f3a44'
    },
    'africa': {
      driving: 'right', line: 'white', pole: 'wood', script: 'latin', tld: '.za',
      arch: 'lowrise', biome: 'savanna', plate: 'white', bollard: 'none',
      sun: 'north', hemisphere: 'south', lang: 'English', speedUnit: 'km/h',
      carColor: '#c9c2b4'
    },
    'middle-east': {
      driving: 'right', line: 'white', pole: 'concrete', script: 'arabic', tld: '.ae',
      arch: 'desert', biome: 'desert', plate: 'white', bollard: 'black',
      sun: 'south', hemisphere: 'north', lang: 'Arabic', speedUnit: 'km/h',
      carColor: '#e8e4d8'
    },
    'south-asia': {
      driving: 'left', line: 'white', pole: 'concrete', script: 'devanagari', tld: '.in',
      arch: 'bazaar', biome: 'monsoon', plate: 'yellow', bollard: 'black',
      sun: 'south', hemisphere: 'north', lang: 'Hindi', speedUnit: 'km/h',
      carColor: '#d8cfc0'
    },
    'east-asia': {
      driving: 'right', line: 'white', pole: 'concrete', script: 'japanese', tld: '.jp',
      arch: 'dense', biome: 'temperate', plate: 'white', bollard: 'yellow',
      sun: 'south', hemisphere: 'north', lang: 'Japanese', speedUnit: 'km/h',
      carColor: '#e6e9ee'
    },
    'southeast-asia': {
      driving: 'left', line: 'white', pole: 'concrete', script: 'thai', tld: '.th',
      arch: 'tropical', biome: 'tropical', plate: 'white', bollard: 'yellow',
      sun: 'south', hemisphere: 'north', lang: 'Thai', speedUnit: 'km/h',
      carColor: '#dfe4e0'
    },
    'oceania': {
      driving: 'left', line: 'white', pole: 'wood', script: 'latin', tld: '.com.au',
      arch: 'aussie', biome: 'scrub', plate: 'white', bollard: 'white',
      sun: 'north', hemisphere: 'south', lang: 'English', speedUnit: 'km/h',
      carColor: '#c8ccd2'
    }
  };

  /* Sign lettering templates per script. Used by the panorama renderer to draw
     readable-but-procedural road signs in the right flavour of text. */
  var SCRIPTS = {
    latin: { font: 'bold __PX__px "DejaVu Sans", Arial, sans-serif', rows: ['HIGHWAY 1', 'NORTH', '2 km'] },
    japanese: { font: 'bold __PX__px "Noto Sans CJK JP", "Hiragino Sans", sans-serif', rows: ['国道 1号', '渋谷', '▶'] },
    arabic: { font: 'bold __PX__px "Noto Naskh Arabic", "Amiri", serif', rows: ['الشارقة', '١٢ كم', '▶'] },
    devanagari: { font: 'bold __PX__px "Noto Sans Devanagari", sans-serif', rows: ['राष्ट्रीय राजमार्ग', '२ किमी', '▶'] },
    thai: { font: 'bold __PX__px "Noto Sans Thai", sans-serif', rows: ['ทางหลวง ๑', 'กรุงเทพ', '▶'] },
    korean: { font: 'bold __PX__px "Noto Sans CJK KR", sans-serif', rows: ['국도 1호선', '서울', '▶'] },
    chinese: { font: 'bold __PX__px "Noto Sans CJK SC", "Noto Sans SC", sans-serif', rows: ['国道 1号', '上海', '▶'] },
    cyrillic: { font: 'bold __PX__px "DejaVu Sans", Arial, sans-serif', rows: ['ДОРОГА', 'ЦЕНТР', '2 км'] }
  };

  /* --------------------------------------------------------------------------
     SCENE BLUEPRINT KEYS (read by js/panorama.js)
       sky      : day phase → drives gradient + haze
       horizon  : distant terrain band (mountains | hills | sea | dunes | forest | city)
       skyline  : mid-distance built form (dense | lowrise | oldtown | villas | none)
       landmark : named monument painter used at its own bearing
       road     : 'asphalt' | 'dirt' | 'none'
       props    : extra painters (poles, crops, palms, snow poles, guardrail …)
     -------------------------------------------------------------------------- */

  var L = [
    /* ======================= NORTH AMERICA ======================= */
    { id: 'nyc-times-square', title: 'Times Square, New York', country: 'United States', region: 'north-america',
      coords: [40.7580, -73.9855], tld: '.us', lang: 'English',
      landmark: 'times-square', scene: { sky: 'dusk', horizon: 'city', skyline: 'dense', landmark: 'times-square', road: 'asphalt', props: ['billboards', 'steam', 'crosswalk'] },
      tags: ['landmark', 'city'] },

    { id: 'sf-golden-gate', title: 'Golden Gate Bridge, San Francisco', country: 'United States', region: 'north-america',
      coords: [37.8199, -122.4783], landscape: 'coastal',
      landmark: 'golden-gate', scene: { sky: 'overcast', horizon: 'sea', skyline: 'lowrise', landmark: 'golden-gate', road: 'asphalt', props: ['fog', 'guardrail'] },
      tags: ['landmark', 'coastal'] },

    { id: 'route66-arizona', title: 'Route 66, Arizona', country: 'United States', region: 'north-america',
      coords: [35.1983, -111.6513], biome: 'desert', pole: 'wood',
      scene: { sky: 'day', horizon: 'mesa', skyline: 'none', road: 'asphalt', props: ['cactus', 'poles', 'dust'] },
      tags: ['road', 'rural', 'desert'] },

    { id: 'kansas-wheat', title: 'Wheat Fields, Kansas', country: 'United States', region: 'north-america',
      coords: [38.5266, -98.0], biome: 'prairie', line: 'yellow',
      scene: { sky: 'day', horizon: 'flat', skyline: 'none', road: 'asphalt', props: ['wheat', 'poles', 'barn'] },
      tags: ['road', 'rural'] },

    { id: 'nyc-adirondacks', title: 'Adirondack Road, New York State', country: 'United States', region: 'north-america',
      coords: [44.1126, -73.9208], biome: 'forest',
      scene: { sky: 'autumn', horizon: 'forest', skyline: 'none', road: 'asphalt', props: ['maples', 'poles', 'guardrail'] },
      tags: ['road', 'rural'] },

    { id: 'toronto-cn', title: 'CN Tower, Toronto', country: 'Canada', region: 'north-america',
      coords: [43.6426, -79.3871], tld: '.ca', speedUnit: 'km/h',
      landmark: 'cn-tower', scene: { sky: 'day', horizon: 'lake', skyline: 'dense', landmark: 'cn-tower', road: 'asphalt', props: ['poles'] },
      tags: ['landmark', 'city'] },

    { id: 'banff-icefields', title: 'Icefields Parkway, Alberta', country: 'Canada', region: 'north-america',
      coords: [52.2210, -117.2270], tld: '.ca', biome: 'alpine', speedUnit: 'km/h',
      scene: { sky: 'crisp', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['pines', 'snowpoles', 'guardrail'] },
      tags: ['road', 'mountain'] },

    { id: 'quebec-old', title: 'Old Québec, Quebec City', country: 'Canada', region: 'north-america',
      coords: [46.8131, -71.2075], tld: '.ca', lang: 'French', plate: 'white',
      scene: { sky: 'day', horizon: 'hills', skyline: 'oldtown', road: 'asphalt', props: ['shutters', 'cobble'] },
      tags: ['city', 'oldtown'] },

    { id: 'cancun-tulum', title: 'Tulum Coast Road, Mexico', country: 'Mexico', region: 'north-america',
      coords: [20.2114, -87.4654], tld: '.mx', lang: 'Spanish', biome: 'tropical', line: 'yellow',
      scene: { sky: 'day', horizon: 'sea', skyline: 'none', road: 'asphalt', props: ['palms', 'topes', 'dust'] },
      tags: ['coastal', 'road'] },

    { id: 'cdmx-reforma', title: 'Paseo de la Reforma, Mexico City', country: 'Mexico', region: 'north-america',
      coords: [19.4270, -99.1676], tld: '.mx', lang: 'Spanish', arch: 'lowrise',
      scene: { sky: 'hazy', horizon: 'mountains', skyline: 'dense', road: 'asphalt', props: ['poles', 'palms'] },
      tags: ['city'] },

    { id: 'cuba-havana', title: 'Malecón, Havana', country: 'Cuba', region: 'north-america',
      coords: [23.1417, -82.3722], tld: '.cu', lang: 'Spanish', arch: 'colonial', carColor: '#e05a7a',
      scene: { sky: 'day', horizon: 'sea', skyline: 'colonial', road: 'asphalt', props: ['classic-cars', 'palms'] },
      tags: ['coastal', 'city'] },

    { id: 'yukon-alaska-hwy', title: 'Alaska Highway, Yukon', country: 'Canada', region: 'north-america',
      coords: [60.7212, -135.0568], tld: '.ca', biome: 'boreal', speedUnit: 'km/h',
      scene: { sky: 'overcast', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['pines', 'snowpoles', 'gravel'] },
      tags: ['road', 'rural'] },

    /* ======================= SOUTH AMERICA ======================= */
    { id: 'rio-christ', title: 'Christ the Redeemer, Rio de Janeiro', country: 'Brazil', region: 'south-america',
      coords: [-22.9519, -43.2105], env: 'Brazil',
      landmark: 'christ-redeemer', scene: { sky: 'day', horizon: 'sea', skyline: 'dense', landmark: 'christ-redeemer', road: 'asphalt', props: ['palms', 'favelas'] },
      tags: ['landmark', 'city'] },

    { id: 'amazon-manaus', title: 'Amazon Highway, Manaus', country: 'Brazil', region: 'south-america',
      coords: [-3.1190, -60.0217], biome: 'rainforest', line: 'yellow',
      scene: { sky: 'hazy', horizon: 'forest', skyline: 'none', road: 'dirt', props: ['palms', 'mud', 'poles'] },
      tags: ['road', 'rural', 'wet'] },

    { id: 'patagonia-ruta40', title: 'Ruta 40, Patagonia', country: 'Argentina', region: 'south-america',
      coords: [-41.1335, -71.3103], tld: '.ar', lang: 'Spanish', biome: 'steppe', plate: 'white',
      scene: { sky: 'crisp', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['steppe-grass', 'wind', 'guardrail'] },
      tags: ['road', 'rural'] },

    { id: 'buenosaires-obelisco', title: 'Obelisco, Buenos Aires', country: 'Argentina', region: 'south-america',
      coords: [-34.6037, -58.3816], tld: '.ar', lang: 'Spanish', arch: 'european',
      scene: { sky: 'day', horizon: 'flat', skyline: 'dense', road: 'asphalt', props: ['poles', 'traffic'] },
      tags: ['city'] },

    { id: 'lima-miraflores', title: 'Miraflores, Lima', country: 'Peru', region: 'south-america',
      coords: [-12.1210, -77.0297], tld: '.pe', lang: 'Spanish', biome: 'coastal-desert',
      scene: { sky: 'hazy', horizon: 'cliffs', skyline: 'lowrise', road: 'asphalt', props: ['poles', 'parks'] },
      tags: ['city', 'coastal'] },

    { id: 'andes-cusco', title: 'Andean Road near Cusco', country: 'Peru', region: 'south-america',
      coords: [-13.5320, -71.9675], tld: '.pe', lang: 'Spanish', biome: 'alpine',
      scene: { sky: 'crisp', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['terraces', 'poles', 'llamas'] },
      tags: ['road', 'mountain'] },

    { id: 'atacama-desert', title: 'Atacama Desert, Antofagasta', country: 'Chile', region: 'south-america',
      coords: [-23.6500, -69.9000], tld: '.cl', lang: 'Spanish', biome: 'desert',
      scene: { sky: 'day', horizon: 'dunes', skyline: 'none', road: 'asphalt', props: ['dust', 'cacti', 'poles'] },
      tags: ['road', 'desert'] },

    { id: 'colombia-coffee', title: 'Coffee Axis Road, Colombia', country: 'Colombia', region: 'south-america',
      coords: [4.8133, -75.6961], tld: '.co', lang: 'Spanish', biome: 'tropical',
      scene: { sky: 'day', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['coffee', 'palms', 'poles'] },
      tags: ['road', 'rural'] },

    { id: 'uruguay-punta', title: 'Coast Road near Punta del Este', country: 'Uruguay', region: 'south-america',
      coords: [-34.9500, -54.9500], tld: '.uy', lang: 'Spanish', biome: 'pampas',
      scene: { sky: 'day', horizon: 'sea', skyline: 'villas', road: 'asphalt', props: ['palms', 'grass', 'poles'] },
      tags: ['coastal', 'road'] },

    { id: 'venezuela-caracas', title: 'Autopista, Caracas', country: 'Venezuela', region: 'south-america',
      coords: [10.4806, -66.9036], tld: '.ve', lang: 'Spanish', arch: 'lowrise',
      scene: { sky: 'hazy', horizon: 'mountains', skyline: 'dense', road: 'asphalt', props: ['poles', 'palms'] },
      tags: ['city'] },

    /* ======================= EUROPE ======================= */
    { id: 'paris-eiffel', title: 'Eiffel Tower, Paris', country: 'France', region: 'europe',
      coords: [48.8584, 2.2945], tld: '.fr', lang: 'French', plate: 'white',
      landmark: 'eiffel', scene: { sky: 'day', horizon: 'flat', skyline: 'oldtown', landmark: 'eiffel', road: 'asphalt', props: ['haussmann', 'cafe', 'poles'] },
      tags: ['landmark', 'city'] },

    { id: 'london-piccadilly', title: 'Piccadilly Circus, London', country: 'United Kingdom', region: 'uk-ireland',
      coords: [51.5099, -0.1340], tld: '.co.uk', lang: 'English', arch: 'brick',
      landmark: 'piccadilly', scene: { sky: 'overcast', horizon: 'city', skyline: 'oldtown', landmark: 'piccadilly', road: 'asphalt', props: ['billboards', 'doubledecker', 'crosswalk'] },
      tags: ['landmark', 'city'] },

    { id: 'berlin-gate', title: 'Brandenburg Gate, Berlin', country: 'Germany', region: 'europe',
      coords: [52.5163, 13.3777], tld: '.de', lang: 'German',
      landmark: 'brandenburg', scene: { sky: 'overcast', horizon: 'flat', skyline: 'oldtown', landmark: 'brandenburg', road: 'asphalt', props: ['u-bahn', 'poles'] },
      tags: ['landmark', 'city'] },

    { id: 'rome-colosseum', title: 'Colosseum, Rome', country: 'Italy', region: 'europe',
      coords: [41.8902, 12.4922], tld: '.it', lang: 'Italian',
      landmark: 'colosseum', scene: { sky: 'day', horizon: 'hills', skyline: 'oldtown', landmark: 'colosseum', road: 'cobble', props: ['stone-pines', 'scooters'] },
      tags: ['landmark', 'city'] },

    { id: 'barcelona-gaudi', title: 'Sagrada Família, Barcelona', country: 'Spain', region: 'europe',
      coords: [41.4036, 2.1744], tld: '.es', lang: 'Spanish', arch: 'mediterranean',
      scene: { sky: 'day', horizon: 'sea', skyline: 'dense', road: 'asphalt', props: ['balconies', 'palms'] },
      tags: ['city', 'landmark'] },

    { id: 'amsterdam-canal', title: 'Canal Ring, Amsterdam', country: 'Netherlands', region: 'europe',
      coords: [52.3676, 4.9041], tld: '.nl', lang: 'Dutch', arch: 'brick',
      scene: { sky: 'overcast', horizon: 'flat', skyline: 'oldtown', road: 'cobble', props: ['canal', 'bicycles', 'tulips'] },
      tags: ['city', 'oldtown'] },

    { id: 'swiss-alps', title: 'Alpine Pass, Interlaken', country: 'Switzerland', region: 'europe',
      coords: [46.6863, 7.8632], tld: '.ch', lang: 'German', biome: 'alpine',
      scene: { sky: 'crisp', horizon: 'mountains', skyline: 'villas', road: 'asphalt', props: ['pines', 'cows', 'chalets', 'snowpoles'] },
      tags: ['road', 'mountain'] },

    { id: 'iceland-ring', title: 'Ring Road, South Iceland', country: 'Iceland', region: 'europe',
      coords: [63.5300, -19.5100], tld: '.is', lang: 'Icelandic', biome: 'tundra', bollard: 'yellow',
      scene: { sky: 'overcast', horizon: 'volcano', skyline: 'none', road: 'asphalt', props: ['lava', 'snowpoles', 'waterfall'] },
      tags: ['road', 'rural'] },

    { id: 'norway-fjord', title: 'Fjord Road, Geiranger', country: 'Norway', region: 'europe',
      coords: [62.1006, 7.2065], tld: '.no', lang: 'Norwegian', biome: 'fjord',
      scene: { sky: 'overcast', horizon: 'fjord', skyline: 'none', road: 'asphalt', props: ['pines', 'snowpoles', 'guardrail'] },
      tags: ['road', 'rural'] },

    { id: 'prague-oldtown', title: 'Old Town Square, Prague', country: 'Czechia', region: 'europe',
      coords: [50.0875, 14.4213], tld: '.cz', lang: 'Czech', script: 'latin', arch: 'oldtown',
      scene: { sky: 'day', horizon: 'hills', skyline: 'oldtown', road: 'cobble', props: ['tram', 'spires'] },
      tags: ['city', 'oldtown'] },

    { id: 'santorini', title: 'Oia, Santorini', country: 'Greece', region: 'europe',
      coords: [36.4618, 25.3753], tld: '.gr', lang: 'Greek', arch: 'whitewash', bollard: 'none',
      scene: { sky: 'clear', horizon: 'sea', skyline: 'whitewash', road: 'cobble', props: ['domes', 'donkeys', 'bougainvillea'] },
      tags: ['coastal', 'oldtown'] },

    { id: 'lisbon-tram', title: 'Alfama, Lisbon', country: 'Portugal', region: 'europe',
      coords: [38.7117, -9.1300], tld: '.pt', lang: 'Portuguese', arch: 'tiled',
      scene: { sky: 'clear', horizon: 'river', skyline: 'oldtown', road: 'cobble', props: ['tram', 'tiles', 'laundry'] },
      tags: ['city', 'oldtown'] },

    { id: 'russia-moscow', title: 'Red Square, Moscow', country: 'Russia', region: 'europe',
      coords: [55.7539, 37.6208], tld: '.ru', lang: 'Russian', script: 'cyrillic', plate: 'white',
      scene: { sky: 'overcast', horizon: 'city', skyline: 'oldtown', road: 'cobble', props: ['onion-domes', 'snow', 'poles'] },
      tags: ['landmark', 'city'] },

    { id: 'poland-fields', title: 'Farm Road, Greater Poland', country: 'Poland', region: 'europe',
      coords: [52.4064, 16.9252], tld: '.pl', lang: 'Polish', biome: 'plains',
      scene: { sky: 'overcast', horizon: 'flat', skyline: 'none', road: 'asphalt', props: ['crops', 'poles', 'chapel'] },
      tags: ['road', 'rural'] },

    { id: 'scotland-highlands', title: 'A82, Scottish Highlands', country: 'United Kingdom', region: 'uk-ireland',
      coords: [56.6838, -5.1000], tld: '.co.uk', lang: 'English', biome: 'moor', driving: 'left',
      scene: { sky: 'overcast', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['heather', 'loch', 'snowpoles'] },
      tags: ['road', 'rural'] },

    { id: 'ireland-cliffs', title: 'Coast Road, County Clare', country: 'Ireland', region: 'uk-ireland',
      coords: [53.0000, -9.4000], tld: '.ie', lang: 'English', biome: 'oceanic', driving: 'left', line: 'white',
      scene: { sky: 'overcast', horizon: 'cliffs', skyline: 'none', road: 'asphalt', props: ['stone-walls', 'grass', 'poles'] },
      tags: ['road', 'coastal'] },

    /* ======================= AFRICA ======================= */
    { id: 'giza-pyramids', title: 'Pyramids of Giza, Cairo', country: 'Egypt', region: 'africa',
      coords: [29.9792, 31.1342], tld: '.eg', lang: 'Arabic', script: 'arabic', biome: 'desert', plate: 'white',
      landmark: 'pyramids', scene: { sky: 'hazy', horizon: 'dunes', skyline: 'none', landmark: 'pyramids', road: 'asphalt', props: ['camels', 'dust', 'poles'] },
      tags: ['landmark', 'desert'] },

    { id: 'capetown-table', title: 'Table Mountain, Cape Town', country: 'South Africa', region: 'africa',
      coords: [-33.9628, 18.4098], tld: '.za', lang: 'English', biome: 'fynbos', driving: 'left',
      landmark: 'table-mountain', scene: { sky: 'clear', horizon: 'table-mountain', skyline: 'lowrise', landmark: 'table-mountain', road: 'asphalt', props: ['fynbos', 'poles'] },
      tags: ['landmark', 'coastal'] },

    { id: 'kenya-savanna', title: 'Savanna Road, Maasai Mara', country: 'Kenya', region: 'africa',
      coords: [-1.5000, 35.1500], tld: '.ke', lang: 'Swahili', biome: 'savanna', driving: 'left', line: 'white',
      scene: { sky: 'day', horizon: 'savanna', skyline: 'none', road: 'dirt', props: ['acacia', 'dust', 'wildlife'] },
      tags: ['road', 'rural'] },

    { id: 'morocco-atlas', title: 'Tizi n\'Tichka, Atlas Mountains', country: 'Morocco', region: 'africa',
      coords: [31.2867, -7.3833], tld: '.ma', lang: 'Arabic', script: 'arabic', biome: 'arid-mountain',
      scene: { sky: 'clear', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['mudbrick', 'switchbacks', 'dust'] },
      tags: ['road', 'mountain'] },

    { id: 'namibia-sossusvlei', title: 'Dunes near Sossusvlei, Namibia', country: 'Namibia', region: 'africa',
      coords: [-24.7333, 15.3000], tld: '.na', lang: 'English', biome: 'desert', driving: 'left',
      scene: { sky: 'clear', horizon: 'dunes', skyline: 'none', road: 'dirt', props: ['deadvlei', 'dust', 'gravel'] },
      tags: ['road', 'desert'] },

    { id: 'nigeria-lagos', title: 'Third Mainland Bridge, Lagos', country: 'Nigeria', region: 'africa',
      coords: [6.4654, 3.4060], tld: '.ng', lang: 'English', biome: 'tropical', arch: 'lowrise',
      scene: { sky: 'hazy', horizon: 'lagoon', skyline: 'dense', road: 'asphalt', props: ['poles', 'palms', 'traffic'] },
      tags: ['city'] },

    { id: 'ethiopia-highlands', title: 'Highland Road, Ethiopia', country: 'Ethiopia', region: 'africa',
      coords: [9.0300, 38.7400], tld: '.et', lang: 'Amharic', script: 'latin', biome: 'highland',
      scene: { sky: 'clear', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['eucalyptus', 'poles', 'donkeys'] },
      tags: ['road', 'rural'] },

    { id: 'tanzania-zanzibar', title: 'Stone Town, Zanzibar', country: 'Tanzania', region: 'africa',
      coords: [-6.1659, 39.2026], tld: '.tz', lang: 'Swahili', biome: 'tropical', arch: 'colonial',
      scene: { sky: 'clear', horizon: 'sea', skyline: 'colonial', road: 'cobble', props: ['palms', 'boats', 'carved-doors'] },
      tags: ['coastal', 'oldtown'] },

    { id: 'madagascar-baobab', title: 'Avenue of the Baobabs, Madagascar', country: 'Madagascar', region: 'africa',
      coords: [-20.2500, 44.4167], tld: '.mg', lang: 'Malagasy', biome: 'dry-forest', driving: 'right',
      scene: { sky: 'dusk', horizon: 'savanna', skyline: 'none', road: 'dirt', props: ['baobab', 'dust'] },
      tags: ['road', 'rural'] },

    /* ======================= MIDDLE EAST ======================= */
    { id: 'dubai-burj', title: 'Burj Khalifa, Dubai', country: 'UAE', region: 'middle-east',
      coords: [25.1972, 55.2744], tld: '.ae', lang: 'Arabic', script: 'arabic', biome: 'desert',
      landmark: 'burj-khalifa', scene: { sky: 'hazy', horizon: 'city', skyline: 'dense', landmark: 'burj-khalifa', road: 'asphalt', props: ['palms', 'billboards'] },
      tags: ['landmark', 'city'] },

    { id: 'jordan-petra', title: 'Road to Petra, Jordan', country: 'Jordan', region: 'middle-east',
      coords: [30.3285, 35.4444], tld: '.jo', lang: 'Arabic', script: 'arabic', biome: 'desert',
      scene: { sky: 'clear', horizon: 'canyon', skyline: 'none', road: 'asphalt', props: ['sandstone', 'bedouin-tents', 'dust'] },
      tags: ['road', 'desert'] },

    { id: 'turkey-cappadocia', title: 'Cappadocia, Turkey', country: 'Turkey', region: 'middle-east',
      coords: [38.6431, 34.8289], tld: '.tr', lang: 'Turkish', script: 'latin', biome: 'steppe',
      scene: { sky: 'dawn', horizon: 'hoodoos', skyline: 'none', road: 'asphalt', props: ['balloons', 'dust', 'poles'] },
      tags: ['road', 'rural'] },

    { id: 'israel-telaviv', title: 'Tel Aviv Beachfront', country: 'Israel', region: 'middle-east',
      coords: [32.0853, 34.7818], tld: '.il', lang: 'Hebrew', script: 'latin', biome: 'mediterranean',
      scene: { sky: 'clear', horizon: 'sea', skyline: 'dense', road: 'asphalt', props: ['palms', 'promenade', 'poles'] },
      tags: ['coastal', 'city'] },

    /* ======================= SOUTH ASIA ======================= */
    { id: 'india-taj', title: 'Taj Mahal, Agra', country: 'India', region: 'south-asia',
      coords: [27.1751, 78.0421], tld: '.in', lang: 'Hindi', script: 'devanagari',
      landmark: 'taj-mahal', scene: { sky: 'hazy', horizon: 'flat', skyline: 'none', landmark: 'taj-mahal', road: 'asphalt', props: ['rickshaws', 'poles', 'dust'] },
      tags: ['landmark'] },

    { id: 'india-mumbai', title: 'Marine Drive, Mumbai', country: 'India', region: 'south-asia',
      coords: [18.9430, 72.8230], tld: '.in', lang: 'Marathi', script: 'devanagari', biome: 'monsoon',
      scene: { sky: 'hazy', horizon: 'sea', skyline: 'dense', road: 'asphalt', props: ['art-deco', 'traffic', 'palms'] },
      tags: ['city', 'coastal'] },

    { id: 'india-kerala', title: 'Backwater Road, Kerala', country: 'India', region: 'south-asia',
      coords: [9.4981, 76.3388], tld: '.in', lang: 'Malayalam', script: 'devanagari', biome: 'tropical',
      scene: { sky: 'hazy', horizon: 'paddy', skyline: 'none', road: 'asphalt', props: ['palms', 'canal', 'poles'] },
      tags: ['road', 'rural'] },

    { id: 'nepal-everest', title: 'Himalayan Road, Nepal', country: 'Nepal', region: 'south-asia',
      coords: [27.7172, 85.3240], tld: '.np', lang: 'Nepali', script: 'devanagari', biome: 'alpine',
      scene: { sky: 'crisp', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['prayer-flags', 'pines', 'switchbacks'] },
      tags: ['road', 'mountain'] },

    { id: 'srilanka-coast', title: 'Coast Line, Sri Lanka', country: 'Sri Lanka', region: 'south-asia',
      coords: [6.0535, 80.2210], tld: '.lk', lang: 'Sinhala', script: 'devanagari', biome: 'tropical', driving: 'left',
      scene: { sky: 'clear', horizon: 'sea', skyline: 'none', road: 'asphalt', props: ['palms', 'railway', 'poles'] },
      tags: ['coastal', 'road'] },

    { id: 'bangladesh-dhaka', title: 'Old Dhaka', country: 'Bangladesh', region: 'south-asia',
      coords: [23.7104, 90.4074], tld: '.bd', lang: 'Bengali', script: 'devanagari', biome: 'delta',
      scene: { sky: 'hazy', horizon: 'river', skyline: 'dense', road: 'asphalt', props: ['rickshaws', 'poles', 'traffic'] },
      tags: ['city'] },

    /* ======================= EAST ASIA ======================= */
    { id: 'japan-shibuya', title: 'Shibuya Crossing, Tokyo', country: 'Japan', region: 'east-asia',
      coords: [35.6595, 139.7005], tld: '.jp', lang: 'Japanese', script: 'japanese', driving: 'left',
      landmark: 'shibuya', scene: { sky: 'night', horizon: 'city', skyline: 'dense', landmark: 'shibuya', road: 'asphalt', props: ['billboards', 'crosswalk', 'vending'] },
      tags: ['landmark', 'city'] },

    { id: 'japan-fuji', title: 'Mount Fuji, Yamanashi', country: 'Japan', region: 'east-asia',
      coords: [35.3606, 138.7274], tld: '.jp', lang: 'Japanese', script: 'japanese', driving: 'left',
      landmark: 'fuji', scene: { sky: 'clear', horizon: 'mountains', skyline: 'none', landmark: 'fuji', road: 'asphalt', props: ['pines', 'poles', 'rice'] },
      tags: ['landmark', 'rural'] },

    { id: 'japan-kyoto', title: 'Gion, Kyoto', country: 'Japan', region: 'east-asia',
      coords: [35.0037, 135.7788], tld: '.jp', lang: 'Japanese', script: 'japanese', driving: 'left',
      scene: { sky: 'dusk', horizon: 'hills', skyline: 'oldtown', road: 'cobble', props: ['lanterns', 'machiya', 'bamboo'] },
      tags: ['city', 'oldtown'] },

    { id: 'korea-seoul', title: 'Gangnam, Seoul', country: 'South Korea', region: 'east-asia',
      coords: [37.4979, 127.0276], tld: '.kr', lang: 'Korean', script: 'korean', driving: 'right',
      scene: { sky: 'night', horizon: 'city', skyline: 'dense', road: 'asphalt', props: ['billboards', 'poles', 'traffic'] },
      tags: ['city'] },

    { id: 'china-shanghai', title: 'The Bund, Shanghai', country: 'China', region: 'east-asia',
      coords: [31.2397, 121.4900], tld: '.cn', lang: 'Mandarin', script: 'chinese', driving: 'right',
      scene: { sky: 'hazy', horizon: 'river', skyline: 'dense', road: 'asphalt', props: ['skyscrapers', 'poles', 'traffic'] },
      tags: ['city'] },

    { id: 'china-greatwall', title: 'Great Wall at Mutianyu', country: 'China', region: 'east-asia',
      coords: [40.4319, 116.5704], tld: '.cn', lang: 'Mandarin', script: 'chinese', biome: 'hills',
      scene: { sky: 'hazy', horizon: 'mountains', skyline: 'none', road: 'none', props: ['wall', 'pines', 'toboggans'] },
      tags: ['landmark', 'rural'] },

    { id: 'taiwan-taipei', title: 'Taipei 101, Taipei', country: 'Taiwan', region: 'east-asia',
      coords: [25.0339, 121.5645], tld: '.tw', lang: 'Mandarin', script: 'chinese', driving: 'right',
      scene: { sky: 'hazy', horizon: 'mountains', skyline: 'dense', road: 'asphalt', props: ['scooters', 'poles'] },
      tags: ['city'] },

    { id: 'mongolia-steppe', title: 'Steppe Track, Mongolia', country: 'Mongolia', region: 'east-asia',
      coords: [47.3197, 106.9000], tld: '.mn', lang: 'Mongolian', script: 'cyrillic', biome: 'steppe', driving: 'right',
      scene: { sky: 'crisp', horizon: 'steppe', skyline: 'none', road: 'dirt', props: ['gers', 'horses', 'grasses'] },
      tags: ['road', 'rural'] },

    /* ======================= SOUTHEAST ASIA ======================= */
    { id: 'thailand-bangkok', title: 'Sukhumvit, Bangkok', country: 'Thailand', region: 'southeast-asia',
      coords: [13.7380, 100.5600], tld: '.th', lang: 'Thai', script: 'thai', driving: 'left',
      scene: { sky: 'hazy', horizon: 'city', skyline: 'dense', road: 'asphalt', props: ['billboards', 'wires', 'tuktuks'] },
      tags: ['city'] },

    { id: 'thailand-islands', title: 'Coast Road, Koh Samui', country: 'Thailand', region: 'southeast-asia',
      coords: [9.5120, 100.0136], tld: '.th', lang: 'Thai', script: 'thai', driving: 'left', biome: 'tropical',
      scene: { sky: 'clear', horizon: 'sea', skyline: 'villas', road: 'asphalt', props: ['palms', 'wires', 'poles'] },
      tags: ['coastal', 'road'] },

    { id: 'vietnam-hanoi', title: 'Old Quarter, Hanoi', country: 'Vietnam', region: 'southeast-asia',
      coords: [21.0285, 105.8542], tld: '.vn', lang: 'Vietnamese', script: 'latin', driving: 'right',
      scene: { sky: 'hazy', horizon: 'lake', skyline: 'dense', road: 'asphalt', props: ['scooters', 'wires', 'shophouses'] },
      tags: ['city'] },

    { id: 'indonesia-bali', title: 'Rice Terraces, Bali', country: 'Indonesia', region: 'southeast-asia',
      coords: [-8.5069, 115.2625], tld: '.id', lang: 'Indonesian', script: 'latin', driving: 'left', biome: 'tropical',
      scene: { sky: 'hazy', horizon: 'terraces', skyline: 'none', road: 'asphalt', props: ['palms', 'temples', 'rice'] },
      tags: ['road', 'rural'] },

    { id: 'philippines-manila', title: 'EDSA, Manila', country: 'Philippines', region: 'southeast-asia',
      coords: [14.5995, 120.9842], tld: '.ph', lang: 'Filipino', script: 'latin', driving: 'right', biome: 'tropical',
      scene: { sky: 'hazy', horizon: 'city', skyline: 'dense', road: 'asphalt', props: ['jeepneys', 'wires', 'billboards'] },
      tags: ['city'] },

    { id: 'malaysia-kl', title: 'Petronas Towers, Kuala Lumpur', country: 'Malaysia', region: 'southeast-asia',
      coords: [3.1579, 101.7116], tld: '.my', lang: 'Malay', script: 'latin', driving: 'left',
      scene: { sky: 'hazy', horizon: 'city', skyline: 'dense', road: 'asphalt', props: ['palms', 'poles'] },
      tags: ['city', 'landmark'] },

    { id: 'cambodia-angkor', title: 'Road to Angkor, Siem Reap', country: 'Cambodia', region: 'southeast-asia',
      coords: [13.4125, 103.8670], tld: '.kh', lang: 'Khmer', script: 'thai', driving: 'right', biome: 'tropical',
      scene: { sky: 'hazy', horizon: 'forest', skyline: 'none', road: 'asphalt', props: ['temples', 'palms', 'dust'] },
      tags: ['road', 'rural'] },

    { id: 'singapore-marina', title: 'Marina Bay, Singapore', country: 'Singapore', region: 'southeast-asia',
      coords: [1.2834, 103.8607], tld: '.sg', lang: 'English', script: 'latin', driving: 'left', biome: 'tropical',
      scene: { sky: 'night', horizon: 'sea', skyline: 'dense', road: 'asphalt', props: ['supertrees', 'palms', 'billboards'] },
      tags: ['city', 'coastal'] },

    /* ======================= OCEANIA ======================= */
    { id: 'sydney-opera', title: 'Sydney Opera House', country: 'Australia', region: 'oceania',
      coords: [-33.8568, 151.2153], tld: '.com.au', lang: 'English', driving: 'left',
      landmark: 'opera-house', scene: { sky: 'clear', horizon: 'harbour', skyline: 'dense', landmark: 'opera-house', road: 'asphalt', props: ['ferries', 'eucalyptus'] },
      tags: ['landmark', 'coastal'] },

    { id: 'uluru', title: 'Uluru, Northern Territory', country: 'Australia', region: 'oceania',
      coords: [-25.3444, 131.0369], tld: '.com.au', lang: 'English', biome: 'outback', bollard: 'white',
      landmark: 'uluru', scene: { sky: 'clear', horizon: 'outback', skyline: 'none', landmark: 'uluru', road: 'asphalt', props: ['spinifex', 'dust', 'roos'] },
      tags: ['landmark', 'desert'] },

    { id: 'nz-milford', title: 'Milford Sound Road, New Zealand', country: 'New Zealand', region: 'oceania',
      coords: [-44.6414, 167.8974], tld: '.co.nz', lang: 'English', biome: 'fjord',
      scene: { sky: 'overcast', horizon: 'fjord', skyline: 'none', road: 'asphalt', props: ['ferns', 'waterfall', 'kea-signs'] },
      tags: ['road', 'rural'] },

    { id: 'outback-nullarbor', title: 'Nullarbor Plain, Australia', country: 'Australia', region: 'oceania',
      coords: [-31.4500, 130.0000], tld: '.com.au', lang: 'English', biome: 'outback',
      scene: { sky: 'clear', horizon: 'flat', skyline: 'none', road: 'asphalt', props: ['scrub', 'roadtrains', 'roo-signs'] },
      tags: ['road', 'rural'] },

    { id: 'fiji-coral', title: 'Coral Coast, Fiji', country: 'Fiji', region: 'oceania',
      coords: [-18.1416, 178.4419], tld: '.fj', lang: 'English', biome: 'tropical', driving: 'left',
      scene: { sky: 'clear', horizon: 'sea', skyline: 'none', road: 'asphalt', props: ['palms', 'bures', 'sugar-cane'] },
      tags: ['coastal', 'road'] },

    { id: 'tasmania-hobart', title: 'Coast Road, Tasmania', country: 'Australia', region: 'oceania',
      coords: [-42.8821, 147.3272], tld: '.com.au', lang: 'English', biome: 'temperate-rainforest', driving: 'left',
      scene: { sky: 'overcast', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['eucalyptus', 'ferns', 'guardrail'] },
      tags: ['road', 'rural'] },

    { id: 'perth-kingspark', title: 'Kings Park, Perth', country: 'Australia', region: 'oceania',
      coords: [-31.9602, 115.8310], tld: '.com.au', lang: 'English', biome: 'mediterranean', driving: 'left',
      scene: { sky: 'clear', horizon: 'river', skyline: 'dense', road: 'asphalt', props: ['banksia', 'poles'] },
      tags: ['city'] },

    /* ================= EXTRA ROAD / REGIONAL META ================= */
    { id: 'usa-vermont', title: 'Covered Bridge Road, Vermont', country: 'United States', region: 'north-america',
      coords: [44.2600, -72.5800], biome: 'forest', line: 'yellow',
      scene: { sky: 'autumn', horizon: 'forest', skyline: 'none', road: 'dirt', props: ['maples', 'stone-walls', 'poles'] },
      tags: ['road', 'rural'] },

    { id: 'usa-utah', title: 'Scenic Byway 12, Utah', country: 'United States', region: 'north-america',
      coords: [37.5700, -112.1800], biome: 'desert', pole: 'wood',
      scene: { sky: 'crisp', horizon: 'mesa', skyline: 'none', road: 'asphalt', props: ['hoodoos', 'dust', 'poles'] },
      tags: ['road', 'desert'] },

    { id: 'canada-pei', title: 'Red Dirt Road, Prince Edward Island', country: 'Canada', region: 'north-america',
      coords: [46.4000, -63.3000], tld: '.ca', biome: 'farmland', speedUnit: 'km/h',
      scene: { sky: 'overcast', horizon: 'flat', skyline: 'none', road: 'dirt', props: ['potato-fields', 'redsoil', 'poles'] },
      tags: ['road', 'rural'] },

    { id: 'brazil-brasilia', title: 'Eixo Monumental, Brasília', country: 'Brazil', region: 'south-america',
      coords: [-15.7975, -47.8919], tld: '.br', lang: 'Portuguese', biome: 'savanna', arch: 'modernist',
      scene: { sky: 'clear', horizon: 'flat', skyline: 'modernist', road: 'asphalt', props: ['palms', 'poles'] },
      tags: ['city'] },

    { id: 'france-provence', title: 'Lavender Road, Provence', country: 'France', region: 'europe',
      coords: [43.9300, 5.1300], tld: '.fr', lang: 'French', biome: 'mediterranean',
      scene: { sky: 'clear', horizon: 'hills', skyline: 'villas', road: 'asphalt', props: ['lavender', 'cypress', 'stone-walls'] },
      tags: ['road', 'rural'] },

    { id: 'germany-autobahn', title: 'Autobahn A9, Bavaria', country: 'Germany', region: 'europe',
      coords: [48.7000, 11.5000], tld: '.de', lang: 'German', biome: 'farmland',
      scene: { sky: 'overcast', horizon: 'flat', skyline: 'none', road: 'asphalt', props: ['guardrail', 'poles', 'wind-turbines'] },
      tags: ['road', 'highway'] },

    { id: 'sweden-forest', title: 'Forest Road, Dalarna', country: 'Sweden', region: 'europe',
      coords: [60.9000, 14.9000], tld: '.se', lang: 'Swedish', biome: 'boreal',
      scene: { sky: 'overcast', horizon: 'forest', skyline: 'none', road: 'asphalt', props: ['pines', 'moose-signs', 'snowpoles'] },
      tags: ['road', 'rural'] },

    { id: 'italy-tuscany', title: 'Cypress Road, Tuscany', country: 'Italy', region: 'europe',
      coords: [43.3188, 11.3308], tld: '.it', lang: 'Italian', biome: 'mediterranean',
      scene: { sky: 'clear', horizon: 'hills', skyline: 'villas', road: 'asphalt', props: ['cypress', 'vineyards', 'farmhouse'] },
      tags: ['road', 'rural'] },

    { id: 'argentina-pampas', title: 'Estancia Road, Pampas', country: 'Argentina', region: 'south-america',
      coords: [-35.0000, -60.5000], tld: '.ar', lang: 'Spanish', biome: 'pampas',
      scene: { sky: 'clear', horizon: 'flat', skyline: 'none', road: 'dirt', props: ['grass', 'gauchos', 'poles'] },
      tags: ['road', 'rural'] },

    { id: 'mexico-oaxaca', title: 'Sierra Road, Oaxaca', country: 'Mexico', region: 'north-america',
      coords: [17.0732, -96.7266], tld: '.mx', lang: 'Spanish', biome: 'highland', line: 'yellow',
      scene: { sky: 'hazy', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['agave', 'topes', 'poles'] },
      tags: ['road', 'rural'] },

    { id: 'alaska-glenn', title: 'Glenn Highway, Alaska', country: 'United States', region: 'north-america',
      coords: [61.6000, -149.1000], biome: 'tundra', pole: 'wood',
      scene: { sky: 'overcast', horizon: 'mountains', skyline: 'none', road: 'asphalt', props: ['spruce', 'snowpoles', 'glacier'] },
      tags: ['road', 'rural'] }
  ];

  /* --------------------------------------------------------------------------
     RESOLVE: merge region defaults into each location and precompute a few
     derived facts the renderer + scorer both need.
     -------------------------------------------------------------------------- */
  var byId = {};
  var resolved = [];
  L.forEach(function (loc) {
    var reg = REGIONS[loc.region] || {};
    var merged = {};
    for (var k in reg) { if (Object.prototype.hasOwnProperty.call(reg, k)) merged[k] = reg[k]; }
    for (var j in loc) { if (Object.prototype.hasOwnProperty.call(loc, j)) merged[j] = loc[j]; }

    merged.scene = merged.scene || {};
    // Inherit a handful of clue fields into the scene blueprint for convenience.
    merged.scene.sun = merged.sun;
    merged.scene.line = merged.line;
    merged.scene.driving = merged.driving;
    merged.scene.tld = merged.tld;
    merged.scene.script = merged.script;
    merged.scene.lang = merged.lang;
    merged.scene.plate = merged.plate;

    merged.displayName = merged.title + ', ' + merged.country;
    merged.lat = merged.coords[0];
    merged.lng = merged.coords[1];
    byId[merged.id] = merged;
    resolved.push(merged);
  });
  L = resolved;

  /* Shuffle helper lives here so every module shares one RNG-friendly version. */
  function shuffle(arr, rng) {
    var a = arr.slice();
    var r = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  G.LOCATIONS = L;
  G.REGIONS = REGIONS;
  G.SCRIPTS = SCRIPTS;
  G.getLocation = function (id) { return byId[id] || null; };

  G.Locations = {
    all: function () { return L.slice(); },
    byId: function (id) { return byId[id] || null; },
    /** Filter by mode: 'world' = everything, or a region key. */
    pool: function (region) {
      if (!region || region === 'world') return L.slice();
      return L.filter(function (l) { return l.region === region; });
    },
    continents: function () {
      var seen = {}, out = [];
      L.forEach(function (l) { if (!seen[l.region]) { seen[l.region] = 1; out.push(l.region); } });
      return out;
    },
    countries: function () {
      var seen = {}, out = [];
      L.forEach(function (l) { if (!seen[l.country]) { seen[l.country] = 1; out.push(l.country); } });
      return out.sort();
    },
    shuffle: shuffle,
    /** Random round deck: n unique locations. */
    deck: function (n, region) {
      return shuffle(this.pool(region)).slice(0, n);
    }
  };

  G.tldFor = function (loc) { return loc && loc.tld ? loc.tld : (REGIONS[loc && loc.region] || {}).tld || '.com'; };

  // Expose for quick console inspection while authoring: GeoOffline.LOCATIONS.length
  if (typeof console !== 'undefined' && console.log && G.DEBUG_LOCATIONS) {
    console.log('GeoExplorer: ' + L.length + ' locations loaded');
  }
})(window.GeoOffline);
