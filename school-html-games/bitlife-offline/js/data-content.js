window.BitSim = window.BitSim || {};
window.BitSim.data = window.BitSim.data || {};

/* data-content.js — name pools, birthplaces, majors and life ribbons.
   Plain browser script (no modules, no fetch). Every ribbon check is pure and
   defensive: it never mutates the game and never throws on partial/absent state. */
(function () {
  'use strict';

  var D = window.BitSim.data;

  /* ---------------------------------------------------------------- names -- */

  var male = [
    'James', 'Liam', 'Noah', 'Ethan', 'Mason', 'Lucas', 'Oliver', 'Elijah', 'Henry', 'Oscar',
    'Theo', 'Miles', 'Devon', 'Kai', 'Rowan', 'Sebastian', 'Victor', 'Tobias', 'Mateo', 'Diego',
    'Santiago', 'Hiroshi', 'Haruto', 'Ren', 'Kenji', 'Daichi', 'Sota', 'Min-jun', 'Ji-ho', 'Seo-jun',
    'Wei', 'Hao', 'Jun', 'Ming', 'Arjun', 'Rohan', 'Vikram', 'Aditya', 'Rahul', 'Kabir',
    'Aryan', 'Tunde', 'Chidi', 'Emeka', 'Femi', 'Kwame', 'Kofi', 'Omar', 'Youssef', 'Karim',
    'Ahmed', 'Mustafa', 'Ali', 'Hassan', 'Tarek', 'Ivan', 'Dmitri', 'Sergei', 'Nikolai', 'Alexei',
    'Mikhail', 'Pierre', 'Julien', 'Antoine', 'Hugo', 'Léo', 'Louis', 'Matteo', 'Lorenzo', 'Marco',
    'Luca', 'Giovanni', 'Rafael', 'Gabriel', 'Thiago', 'Bruno', 'Joaquín', 'Mateus', 'Andrés', 'Sven',
    'Erik', 'Lars', 'Bjorn', 'Nils', 'Anders', 'Klaus', 'Jürgen', 'Felix', 'Max', 'Jonas',
    'Leon', 'Kacper', 'Piotr', 'Jakub', 'Seamus', 'Declan', 'Ciaran', 'Conor', 'Eoin', 'Emre',
    'Mehmet', 'Burak', 'Can', 'Somchai', 'Anan', 'Niran', 'Miguel', 'Paolo', 'José', 'Carlo'
  ];

  var female = [
    'Emma', 'Olivia', 'Ava', 'Sophia', 'Isabella', 'Mia', 'Charlotte', 'Amelia', 'Harper', 'Evelyn',
    'Abigail', 'Ella', 'Grace', 'Chloe', 'Zoe', 'Nora', 'Hazel', 'Ivy', 'Ruby', 'Alice',
    'Yuki', 'Sakura', 'Aoi', 'Hina', 'Mei', 'Yuna', 'Rin', 'Seo-yeon', 'Ji-woo', 'Min-seo',
    'Xiu', 'Lan', 'Yan', 'Jia', 'Priya', 'Ananya', 'Meera', 'Kavya', 'Isha', 'Divya',
    'Ngozi', 'Amara', 'Chiamaka', 'Funmi', 'Aisha', 'Fatima', 'Layla', 'Noor', 'Zahra', 'Maryam',
    'Sofia', 'Valentina', 'Camila', 'Lucia', 'Elena', 'Giulia', 'Chiara', 'Francesca', 'Bianca', 'Natalia',
    'Anastasia', 'Katya', 'Olga', 'Irina', 'Svetlana', 'Élodie', 'Camille', 'Manon', 'Chloé', 'Inès',
    'Léa', 'Amélie', 'Ana', 'Beatriz', 'Larissa', 'Juliana', 'Fernanda', 'Mariana', 'Isabela', 'Paula',
    'Astrid', 'Freya', 'Ingrid', 'Sigrid', 'Malin', 'Annika', 'Zofia', 'Katarzyna', 'Agnieszka', 'Maja',
    'Siobhan', 'Aoife', 'Niamh', 'Orla', 'Saoirse', 'Elif', 'Zeynep', 'Selin', 'Merve', 'Aylin',
    'Ploy', 'Mali', 'Kanya', 'Luzviminda', 'Angelica', 'Maricel', 'Pia', 'Rosa', 'Sofía', 'Regina'
  ];

  var nonbinary = [
    'Alex', 'Sam', 'Riley', 'Jordan', 'Avery', 'Quinn', 'Taylor', 'Morgan', 'Casey', 'Jamie',
    'Jesse', 'Charlie', 'Finley', 'Emerson', 'Skyler', 'Phoenix', 'Sage', 'Blake', 'Drew', 'Cameron',
    'Hayden', 'Elliot', 'Jules', 'River', 'Wren', 'Aspen', 'Indigo', 'Nova', 'Haven', 'Marlow',
    'Ari', 'Lennox', 'Remy', 'Shiloh', 'Tatum', 'Onyx', 'Wynn', 'Zephyr', 'Bay', 'Ash',
    'Bo', 'Robin', 'Sasha', 'Lane'
  ];

  var lastByCountry = {
    'Japan': ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato', 'Yoshida', 'Yamada', 'Sasaki', 'Matsumoto'],
    'USA': ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Wilson', 'Anderson'],
    'Brazil': ['Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Gomes', 'Costa', 'Ribeiro'],
    'France': ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent'],
    'Germany': ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Richter'],
    'India': ['Sharma', 'Patel', 'Singh', 'Kumar', 'Gupta', 'Reddy', 'Nair', 'Iyer', 'Mehta', 'Desai', 'Chatterjee', 'Bose', 'Rao', 'Joshi'],
    'Nigeria': ['Adeyemi', 'Okafor', 'Balogun', 'Eze', 'Ogunleye', 'Abubakar', 'Chukwu', 'Adebayo', 'Nwankwo', 'Bello', 'Obi', 'Lawal'],
    'Mexico': ['Hernández', 'García', 'Martínez', 'López', 'González', 'Pérez', 'Sánchez', 'Ramírez', 'Torres', 'Flores', 'Rivera', 'Gómez'],
    'Italy': ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo'],
    'Russia': ['Ivanov', 'Smirnov', 'Kuznetsov', 'Popov', 'Vasiliev', 'Petrov', 'Sokolov', 'Mikhailov', 'Novikov', 'Fedorov', 'Morozov', 'Volkov'],
    'China': ['Wang', 'Li', 'Zhang', 'Liu', 'Chen', 'Yang', 'Zhao', 'Huang', 'Zhou', 'Wu', 'Xu', 'Sun', 'Ma', 'Zhu'],
    'Australia': ['Smith', 'Jones', 'Williams', 'Brown', 'Wilson', 'Taylor', 'Nguyen', 'Walker', 'Harris', 'Ryan', 'Mitchell', 'Clarke'],
    'Egypt': ['Hassan', 'Ibrahim', 'Mahmoud', 'Abdel-Rahman', 'El-Sayed', 'Mostafa', 'Farouk', 'Khalil', 'Nasser', 'Fahmy', 'Zaki', 'Mansour'],
    'Sweden': ['Andersson', 'Johansson', 'Karlsson', 'Nilsson', 'Eriksson', 'Larsson', 'Olsson', 'Persson', 'Svensson', 'Gustafsson', 'Pettersson', 'Lindberg'],
    'Poland': ['Nowak', 'Kowalski', 'Wiśniewski', 'Wójcik', 'Kowalczyk', 'Kamiński', 'Lewandowski', 'Zieliński', 'Szymański', 'Woźniak', 'Dąbrowski', 'Kaczmarek'],
    'Ireland': ['Murphy', "O'Sullivan", "O'Brien", 'Kelly', 'Walsh', 'Byrne', 'Ryan', "O'Connor", 'McCarthy', 'Doyle', 'Gallagher', 'Kennedy'],
    'South Korea': ['Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim', 'Han', 'Oh'],
    'Spain': ['García', 'Fernández', 'González', 'Rodríguez', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Jiménez', 'Ruiz'],
    'Canada': ['Tremblay', 'Gagnon', 'Roy', 'Côté', 'Bouchard', 'Smith', 'Brown', 'Wilson', 'Martin', 'Gauthier', 'Morin', 'Campbell'],
    'Kenya': ['Mwangi', 'Otieno', 'Kariuki', 'Kamau', 'Ochieng', 'Odhiambo', 'Mutua', 'Kimani', 'Wafula', 'Barasa', 'Cheruiyot', 'Kiptoo'],
    'Argentina': ['González', 'Rodríguez', 'Fernández', 'López', 'Martínez', 'García', 'Pérez', 'Gómez', 'Sánchez', 'Romero', 'Sosa', 'Acosta'],
    'Netherlands': ['de Jong', 'Jansen', 'de Vries', 'van den Berg', 'van Dijk', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'Bos'],
    'Turkey': ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Yıldırım', 'Öztürk', 'Aydın', 'Arslan', 'Doğan', 'Koç'],
    'Thailand': ['Srisuwan', 'Wongsiri', 'Chaiyasit', 'Thongchai', 'Rattanakorn', 'Phromma', 'Sae-Lim', 'Boonmee', 'Intarapan', 'Kanchanabutr', 'Wattanachai', 'Suksawat'],
    'Philippines': ['Santos', 'Reyes', 'Cruz', 'Bautista', 'Ocampo', 'Garcia', 'Mendoza', 'Torres', 'Villanueva', 'Ramos', 'Aquino', 'Dela Cruz'],
    'Norway': ['Hansen', 'Johansen', 'Olsen', 'Larsen', 'Andersen', 'Pedersen', 'Nilsen', 'Kristiansen', 'Jensen', 'Karlsen', 'Berg', 'Haugen'],
    'Portugal': ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Almeida']
  };

  var allFirst = [];
  var seenFirst = Object.create(null);
  [male, female, nonbinary].forEach(function (pool) {
    for (var i = 0; i < pool.length; i++) {
      if (!seenFirst[pool[i]]) { seenFirst[pool[i]] = true; allFirst.push(pool[i]); }
    }
  });

  D.names = {
    male: male,
    female: female,
    nonbinary: nonbinary,
    all: allFirst,
    last: { byCountry: lastByCountry }
  };

  /* --------------------------------------------------------------- places -- */

  D.places = [
    { country: 'Japan', city: 'Tokyo', currency: '¥', taxRate: 0.33, costOfLiving: 32000, wealthBias: 'rich', emoji: '🗼' },
    { country: 'USA', city: 'New York', currency: '$', taxRate: 0.28, costOfLiving: 46000, wealthBias: 'rich', emoji: '🗽' },
    { country: 'Brazil', city: 'São Paulo', currency: 'R$', taxRate: 0.27, costOfLiving: 12000, wealthBias: 'mid', emoji: '🌃' },
    { country: 'France', city: 'Paris', currency: '€', taxRate: 0.48, costOfLiving: 30000, wealthBias: 'mid', emoji: '🥖' },
    { country: 'Germany', city: 'Berlin', currency: '€', taxRate: 0.44, costOfLiving: 31000, wealthBias: 'mid', emoji: '🍺' },
    { country: 'India', city: 'Mumbai', currency: '₹', taxRate: 0.26, costOfLiving: 8000, wealthBias: 'poor', emoji: '🛺' },
    { country: 'Nigeria', city: 'Lagos', currency: '₦', taxRate: 0.18, costOfLiving: 7000, wealthBias: 'poor', emoji: '🥁' },
    { country: 'Mexico', city: 'Mexico City', currency: 'MX$', taxRate: 0.25, costOfLiving: 13000, wealthBias: 'poor', emoji: '🌮' },
    { country: 'Italy', city: 'Rome', currency: '€', taxRate: 0.43, costOfLiving: 26000, wealthBias: 'mid', emoji: '🏛️' },
    { country: 'Russia', city: 'Moscow', currency: '₽', taxRate: 0.13, costOfLiving: 14000, wealthBias: 'mid', emoji: '❄️' },
    { country: 'China', city: 'Shanghai', currency: 'CN¥', taxRate: 0.25, costOfLiving: 18000, wealthBias: 'mid', emoji: '🏙️' },
    { country: 'Australia', city: 'Sydney', currency: 'A$', taxRate: 0.32, costOfLiving: 38000, wealthBias: 'rich', emoji: '🦘' },
    { country: 'Egypt', city: 'Cairo', currency: 'E£', taxRate: 0.20, costOfLiving: 7000, wealthBias: 'poor', emoji: '🐪' },
    { country: 'Sweden', city: 'Stockholm', currency: 'kr', taxRate: 0.52, costOfLiving: 34000, wealthBias: 'rich', emoji: '🧊' },
    { country: 'Poland', city: 'Warsaw', currency: 'zł', taxRate: 0.32, costOfLiving: 17000, wealthBias: 'mid', emoji: '🥟' },
    { country: 'Ireland', city: 'Dublin', currency: '€', taxRate: 0.35, costOfLiving: 36000, wealthBias: 'rich', emoji: '🍀' },
    { country: 'South Korea', city: 'Seoul', currency: '₩', taxRate: 0.28, costOfLiving: 27000, wealthBias: 'mid', emoji: '🎤' },
    { country: 'Spain', city: 'Madrid', currency: '€', taxRate: 0.45, costOfLiving: 24000, wealthBias: 'mid', emoji: '💃' },
    { country: 'Canada', city: 'Toronto', currency: 'C$', taxRate: 0.33, costOfLiving: 35000, wealthBias: 'rich', emoji: '🍁' },
    { country: 'Kenya', city: 'Nairobi', currency: 'KSh', taxRate: 0.28, costOfLiving: 7500, wealthBias: 'poor', emoji: '🦁' },
    { country: 'Argentina', city: 'Buenos Aires', currency: 'AR$', taxRate: 0.35, costOfLiving: 11000, wealthBias: 'mid', emoji: '⚽' },
    { country: 'Netherlands', city: 'Amsterdam', currency: '€', taxRate: 0.49, costOfLiving: 33000, wealthBias: 'rich', emoji: '🚲' },
    { country: 'Turkey', city: 'Istanbul', currency: '₺', taxRate: 0.28, costOfLiving: 13000, wealthBias: 'mid', emoji: '🫖' },
    { country: 'Thailand', city: 'Bangkok', currency: '฿', taxRate: 0.18, costOfLiving: 9000, wealthBias: 'poor', emoji: '🛕' },
    { country: 'Philippines', city: 'Manila', currency: '₱', taxRate: 0.22, costOfLiving: 8000, wealthBias: 'poor', emoji: '🏝️' },
    { country: 'Norway', city: 'Oslo', currency: 'kr', taxRate: 0.47, costOfLiving: 41000, wealthBias: 'rich', emoji: '🐟' },
    { country: 'Portugal', city: 'Lisbon', currency: '€', taxRate: 0.45, costOfLiving: 21000, wealthBias: 'mid', emoji: '🚋' }
  ];

  /* --------------------------------------------------------------- majors -- */

  D.majors = [
    { name: 'Computer Science', smartsReq: 70, costPerYear: 24000, degree: 'university', salaryBonus: 1.5, emoji: '💻' },
    { name: 'Finance', smartsReq: 65, costPerYear: 22000, degree: 'university', salaryBonus: 1.4, emoji: '📈' },
    { name: 'Pre-Med', smartsReq: 85, costPerYear: 32000, degree: 'university', salaryBonus: 1.35, emoji: '🩺' },
    { name: 'Fine Arts', smartsReq: 40, costPerYear: 18000, degree: 'university', salaryBonus: 1.1, emoji: '🎨' },
    { name: 'Nursing', smartsReq: 60, costPerYear: 20000, degree: 'university', salaryBonus: 1.3, emoji: '💉' },
    { name: 'Political Science (Pre-Law)', smartsReq: 68, costPerYear: 21000, degree: 'university', salaryBonus: 1.25, emoji: '🏛️' },
    { name: 'Marine Biology', smartsReq: 62, costPerYear: 23000, degree: 'university', salaryBonus: 1.15, emoji: '🐬' },
    { name: 'Philosophy', smartsReq: 58, costPerYear: 17000, degree: 'university', salaryBonus: 1.1, emoji: '🤔' },
    { name: 'Mechanical Engineering', smartsReq: 74, costPerYear: 26000, degree: 'university', salaryBonus: 1.45, emoji: '⚙️' },
    { name: 'Marketing', smartsReq: 52, costPerYear: 19000, degree: 'university', salaryBonus: 1.2, emoji: '📣' },
    { name: 'Drama', smartsReq: 45, costPerYear: 20000, degree: 'university', salaryBonus: 1.1, emoji: '🎭' },
    { name: 'Psychology', smartsReq: 60, costPerYear: 20000, degree: 'university', salaryBonus: 1.2, emoji: '🛋️' },
    { name: 'Music Performance', smartsReq: 48, costPerYear: 19000, degree: 'university', salaryBonus: 1.1, emoji: '🎻' },
    { name: 'Criminal Justice', smartsReq: 55, costPerYear: 18000, degree: 'university', salaryBonus: 1.25, emoji: '🚔' },
    { name: 'Education', smartsReq: 50, costPerYear: 15000, degree: 'university', salaryBonus: 1.15, emoji: '🍎' },
    { name: 'MBA', smartsReq: 72, costPerYear: 45000, degree: 'grad', salaryBonus: 1.55, emoji: '💼' },
    { name: 'Medical School', smartsReq: 88, costPerYear: 52000, degree: 'med', salaryBonus: 1.6, emoji: '🏥' },
    { name: 'Law School', smartsReq: 80, costPerYear: 48000, degree: 'law', salaryBonus: 1.5, emoji: '⚖️' },
    { name: 'PhD Physics', smartsReq: 90, costPerYear: 28000, degree: 'grad', salaryBonus: 1.35, emoji: '🔬' }
  ];

  /* -------------------------------------------------------------- ribbons -- */

  /* Read-only accessors: every check runs against whatever slice of `game` exists. */
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function stat(g, key) { return g && g.stats && typeof g.stats === 'object' ? num(g.stats[key]) : 0; }
  function rec(g, key) { return g && g.records && typeof g.records === 'object' ? num(g.records[key]) : 0; }
  function flagNum(g, key) { return g && g.flags && typeof g.flags === 'object' ? num(g.flags[key]) : 0; }
  function flagOn(g, key) {
    if (!g || !g.flags || typeof g.flags !== 'object') return false;
    var v = g.flags[key];
    if (v === true) return true;
    return typeof v === 'number' && isFinite(v) && v > 0;
  }
  function eduLevel(g) {
    var lvl = g && g.education && typeof g.education === 'object' ? g.education.level : null;
    return typeof lvl === 'string' ? lvl : 'none';
  }
  function gpa(g) { return g && g.education && typeof g.education === 'object' ? num(g.education.gpa) : 0; }
  function arrays(g, key) { return g && Array.isArray(g[key]) ? g[key] : []; }
  function assetValue(g) {
    var a = g && g.assets && typeof g.assets === 'object' ? g.assets : null;
    if (!a) return 0;
    var total = 0, i;
    var houses = Array.isArray(a.houses) ? a.houses : [];
    var cars = Array.isArray(a.cars) ? a.cars : [];
    var inv = a.investments && typeof a.investments === 'object' ? a.investments : null;
    for (i = 0; i < houses.length; i++) total += num(houses[i] && houses[i].value) || num(houses[i] && houses[i].price);
    for (i = 0; i < cars.length; i++) total += num(cars[i] && cars[i].value) || num(cars[i] && cars[i].price);
    if (inv) total += num(inv.stocks) + num(inv.crypto) + num(inv.savings);
    return total;
  }
  function livingBonds(g, min) {
    var rels = arrays(g, 'relationships'), n = 0;
    for (var i = 0; i < rels.length; i++) {
      var r = rels[i];
      if (!r || typeof r !== 'object') continue;
      if (r.rel === 'pet') continue;
      if (r.alive === false) continue;
      if (num(r.bond) >= min) n++;
    }
    return n;
  }

  D.ribbons = [
    {
      id: 'rich', name: 'Comfortably Rich', emoji: '💰',
      desc: 'Half a million in the bank. Your relatives suddenly remember your birthday.',
      check: function (g) { return num(g && g.money) >= 500000 || assetValue(g) >= 1000000; }
    },
    {
      id: 'loaded', name: 'Loaded', emoji: '🤑',
      desc: 'Millions. You now say "let me check with my accountant" unironically.',
      check: function (g) { return num(g && g.money) >= 5000000 || assetValue(g) >= 10000000; }
    },
    {
      id: 'academic', name: 'Career Student', emoji: '🎓',
      desc: 'A degree, a diploma, and a GPA the dean keeps mentioning at fundraisers.',
      check: function (g) {
        var lvl = eduLevel(g);
        var advanced = lvl === 'university' || lvl === 'grad' || lvl === 'med' || lvl === 'law';
        return advanced && gpa(g) >= 3.5;
      }
    },
    {
      id: 'genius', name: 'Certified Genius', emoji: '🧠',
      desc: 'Your smarts stat is basically a rounding error away from the meter breaking.',
      check: function (g) { return stat(g, 'smarts') >= 95; }
    },
    {
      id: 'scandalous', name: 'Tabload Fodder', emoji: '📸',
      desc: 'Somewhere there is a magazine cover with your face and the word "SHOCKING".',
      check: function (g) {
        return flagOn(g, 'scandal') || flagOn(g, 'publicScandal') || flagNum(g, 'scandals') >= 2 ||
          (rec(g, 'arrests') >= 3 && stat(g, 'karma') < -20);
      }
    },
    {
      id: 'jailbird', name: 'Jailbird', emoji: '⛓️',
      desc: 'The corrections system knows you by your first name and preferred snack.',
      check: function (g) {
        var inPrison = !!(g && g.records && g.records.inPrison === true);
        return inPrison || rec(g, 'jailYearsLeft') > 0 || rec(g, 'arrests') >= 2 || rec(g, 'felonies') >= 1;
      }
    },
    {
      id: 'fertile', name: 'Built a Dynasty', emoji: '👨‍👩‍👧‍👦',
      desc: 'Three or more kids. Your family group chat has 400 unread messages.',
      check: function (g) { return arrays(g, 'children').length >= 3; }
    },
    {
      id: 'mediocre', name: 'Perfectly Average', emoji: '🫥',
      desc: 'Nothing legendary happened. Statistically, this is most of us. Congratulations?',
      check: function () { return true; }
    },
    {
      id: 'unlucky', name: 'Born Under a Ladder', emoji: '🍀',
      desc: 'The universe has a personal grudge and your health bar is the scoreboard.',
      check: function (g) {
        return flagOn(g, 'unlucky') || flagNum(g, 'disasters') >= 3 ||
          (stat(g, 'health') <= 25 && num(g && g.money) <= 0 && stat(g, 'health') > 0);
      }
    },
    {
      id: 'beloved', name: 'Beloved', emoji: '💞',
      desc: 'Four people would help you move apartments. Four. That is a lot of people.',
      check: function (g) { return flagOn(g, 'beloved') || livingBonds(g, 80) >= 4; }
    },
    {
      id: 'athlete', name: 'Peak Physical Specimen', emoji: '🏅',
      desc: 'You can still touch your toes. Your doctor uses you as a benchmark.',
      check: function (g) {
        return flagOn(g, 'athlete') || flagOn(g, 'sportsStar') || flagOn(g, 'olympian') ||
          flagNum(g, 'teamYears') >= 3 || (stat(g, 'health') >= 95 && flagNum(g, 'gymYears') >= 5);
      }
    },
    {
      id: 'famous', name: 'Sort Of Famous', emoji: '🌟',
      desc: 'Strangers take photos of you. Half of them are just testing their camera.',
      check: function (g) {
        var job = g && g.job && typeof g.job === 'object' ? g.job : null;
        var starTrack = job && job.track === 'entertainment' && num(job.level) >= 3;
        return flagOn(g, 'famous') || flagNum(g, 'fame') >= 70 || flagNum(g, 'followers') >= 100000 || !!starTrack;
      }
    },
    {
      id: 'dropout', name: 'High School Survivor', emoji: '🚪',
      desc: 'You left school early to get real-world experience. The real world billed you for it.',
      check: function (g) {
        if (flagOn(g, 'dropout') || flagOn(g, 'droppedOut') || flagOn(g, 'expelled')) return true;
        var lvl = eduLevel(g);
        var early = lvl === 'none' || lvl === 'elementary' || lvl === 'middle';
        return early && num(g && g.age) >= 20;
      }
    },
    {
      id: 'gambler', name: 'One More Hand', emoji: '🎰',
      desc: 'The house always wins. You kept funding its renovations anyway.',
      check: function (g) {
        return flagOn(g, 'gambler') || flagNum(g, 'casinoVisits') >= 5 ||
          flagNum(g, 'lotteryTickets') >= 20 || flagOn(g, 'bigWin');
      }
    }
  ];

  window.BitSim.data = window.BitSim.data || {};
})();
