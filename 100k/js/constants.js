/* 100K — Shared Constants & Definitions (classic script, window.G) */
(function () {
  var G = (window.G = window.G || {});

  G.GRID_W = 40;
  G.GRID_H = 28;
  G.TILE = 24;
  G.CANVAS_W = G.GRID_W * G.TILE; // 960
  G.CANVAS_H = G.GRID_H * G.TILE; // 672

  // 1 full in-game day = 5 real minutes = 300 real seconds
  G.DAY_SECONDS = 300;
  G.NIGHT_START_FRAC = 0.55; // 55% day, 45% night
  G.MONTH_DAYS = 30;
  G.PRIME_MONTHLY_COST = 25;
  G.SAMEDAY_COST_PRIME = 8;
  G.SAMEDAY_COST_NOPRIME = 16;

  G.MAX_RAIDERS = 40;
  G.SAVE_KEY = "game100k_save_v1";

  // Block definitions (keys 1-6)
  G.BLOCKS = {
    wall: {
      id: "wall",
      key: "1",
      name: "Wall",
      emoji: "🧱",
      cost: 5,
      hp: 100,
      color: "#525b6e",
      border: "#7986a1",
      solid: true,
      indestructible: false,
      desc: "Cheap barrier. Raiders must break through."
    },
    barrel: {
      id: "barrel",
      key: "2",
      name: "Barrel",
      emoji: "🛢️",
      cost: 20,
      hp: 80,
      color: "#8c5a2b",
      border: "#c48a47",
      solid: true,
      indestructible: false,
      desc: "Stores loot. Raiders target barrels."
    },
    trap: {
      id: "trap",
      key: "3",
      name: "Trap",
      emoji: "🪤",
      cost: 15,
      hp: 40,
      uses: 3,
      damage: 38,
      color: "#7a3b3b",
      border: "#c75d5d",
      solid: false,
      indestructible: false,
      desc: "Hurts raiders (3 uses). Tunnelers ignore."
    },
    turret: {
      id: "turret",
      key: "4",
      name: "Turret",
      emoji: "🔫",
      cost: 45,
      hp: 75,
      range: 4.6,
      damage: 18,
      fireCooldown: 0.7,
      color: "#335d7a",
      border: "#59a5d8",
      solid: true,
      indestructible: false,
      desc: "Auto-shoots raiders. Uses 1 CPU slot."
    },
    vault: {
      id: "vault",
      key: "5",
      name: "Bedrock Vault",
      emoji: "🔒",
      cost: 160,
      hp: 999999,
      color: "#2b2f3a",
      border: "#9c7cff",
      solid: true,
      indestructible: true,
      desc: "Unbreakable! Holds safe reserve loot."
    },
    farm: {
      id: "farm",
      key: "6",
      name: "Loot Farm",
      emoji: "🌾",
      cost: 35,
      hp: 60,
      lootPerSec: 2.2,
      color: "#3b6e3f",
      border: "#6bc470",
      solid: true,
      indestructible: false,
      desc: "Generates loot over time into storage."
    }
  };

  G.BLOCK_ORDER = ["wall", "barrel", "trap", "turret", "vault", "farm"];

  // Hardware upgrade trees (installed via Amazon -> delivery -> PC minigame)
  G.HARDWARE = {
    cpu: {
      id: "cpu",
      label: "CPU",
      emoji: "🧠",
      slotName: "CPU Socket",
      tiers: [
        { name: "Potato Core Duo", price: 0, cap: 2, desc: "2 active turrets" },
        { name: "Intel i5-4590 (eBay)", price: 120, cap: 4, desc: "4 active turrets" },
        { name: "Ryzen 7 5800X", price: 300, cap: 7, desc: "7 active turrets" },
        { name: "Threadripper 7980X", price: 650, cap: 12, desc: "12 active turrets" }
      ]
    },
    ram: {
      id: "ram",
      label: "RAM",
      emoji: "💾",
      slotName: "DIMM Slots",
      tiers: [
        { name: "8GB DDR3 (Mismatched)", price: 0, cap: 120, desc: "120 max blocks" },
        { name: "16GB DDR4", price: 100, cap: 200, desc: "200 max blocks" },
        { name: "32GB DDR5 RGB", price: 250, cap: 320, desc: "320 max blocks" },
        { name: "64GB ECC Server RAM", price: 550, cap: 500, desc: "500 max blocks" }
      ]
    },
    storage: {
      id: "storage",
      label: "Storage",
      emoji: "🗄️",
      slotName: "NVMe / SATA Bay",
      tiers: [
        { name: "256GB Clicking HDD", price: 0, barrelCap: 100, vaultCap: 50, desc: "100/barrel · 50/vault" },
        { name: "1TB SATA SSD", price: 110, barrelCap: 180, vaultCap: 90, desc: "180/barrel · 90/vault" },
        { name: "2TB Gen4 NVMe", price: 260, barrelCap: 300, vaultCap: 150, desc: "300/barrel · 150/vault" },
        { name: "8TB RAID-0 Array", price: 520, barrelCap: 500, vaultCap: 250, desc: "500/barrel · 250/vault" }
      ]
    },
    internet: {
      id: "internet",
      label: "Internet",
      emoji: "📡",
      slotName: "PCIe NIC Slot",
      tiers: [
        { name: "Mom's Wi-Fi Repeater", price: 0, maxPlayers: 15, donationMult: 1.0, desc: "15 players · 1.0x $" },
        { name: "Cable 300 Mbps", price: 130, maxPlayers: 35, donationMult: 1.45, desc: "35 players · 1.45x $" },
        { name: "Fiber 1 Gbps", price: 310, maxPlayers: 75, donationMult: 2.1, desc: "75 players · 2.1x $" },
        { name: "10G Business Fiber", price: 680, maxPlayers: 150, donationMult: 3.0, desc: "150 players · 3.0x $" }
      ]
    }
  };

  G.HARDWARE_ORDER = ["cpu", "ram", "storage", "internet"];

  // Room decorations purchasable on Amazon
  G.DECORATIONS = [
    {
      id: "rgb_strips",
      name: "Govee RGB LED Strips",
      emoji: "🌈",
      price: 45,
      buffText: "Raiders 10% slower at night (looks too cool)",
      roomX: 430,
      roomY: 82
    },
    {
      id: "gaming_chair",
      name: "Ergonomic Mesh Chair",
      emoji: "🪑",
      price: 75,
      buffText: "PC install minigame 30% faster",
      roomX: 445,
      roomY: 195
    },
    {
      id: "mini_fridge",
      name: "Mini Fridge (Baja Blast)",
      emoji: "🧊",
      price: 60,
      buffText: "+12% donation rate (morale)",
      roomX: 760,
      roomY: 120
    },
    {
      id: "cat_tree",
      name: "Deluxe Cat Tree",
      emoji: "🐈",
      price: 55,
      buffText: "Kittens sit on keyboard 50% less + 8% morale",
      roomX: 165,
      roomY: 515
    },
    {
      id: "lava_lamp",
      name: "Retro Lava Lamp",
      emoji: "🫧",
      price: 40,
      buffText: "+10% donation rate (cozy vibes)",
      roomX: 280,
      roomY: 125
    },
    {
      id: "dual_monitor",
      name: "Second 144Hz Monitor",
      emoji: "🖥️",
      price: 95,
      buffText: "+12% turret fire rate (better monitoring)",
      roomX: 525,
      roomY: 105
    }
  ];

  // Raider types
  G.RAIDERS = {
    rusher: {
      id: "rusher",
      name: "Rusher",
      emoji: "⚡",
      hp: 45,
      speed: 2.65,
      wallDmg: 18,
      stealTime: 2.2,
      stealAmount: 28,
      color: "#ff5c5c",
      ignoresTraps: false,
      avoidsTurrets: false,
      nightOnly: false
    },
    tunneler: {
      id: "tunneler",
      name: "Tunneler",
      emoji: "⛏️",
      hp: 130,
      speed: 1.25,
      wallDmg: 52,
      stealTime: 2.8,
      stealAmount: 40,
      color: "#f59e0b",
      ignoresTraps: true,
      avoidsTurrets: false,
      nightOnly: false
    },
    sneak: {
      id: "sneak",
      name: "Sneak",
      emoji: "🥷",
      hp: 65,
      speed: 1.95,
      wallDmg: 22,
      stealTime: 2.0,
      stealAmount: 36,
      color: "#a855f7",
      ignoresTraps: false,
      avoidsTurrets: true,
      nightOnly: true
    }
  };

  // Bot crew definitions
  G.CREW = [
    {
      id: "hugo",
      name: "Hugo",
      role: "Manager",
      emoji: "🛠️",
      unlockPlayers: 6,
      cooldown: 15,
      desc: "Repairs up to 6 damaged walls periodically.",
      lines: [
        "Patched up those walls, boss!",
        "Duct tape & cobblestone, good as new.",
        "Wall integrity restored!"
      ]
    },
    {
      id: "coder",
      name: "Coder",
      role: "Security Bot",
      emoji: "💻",
      unlockPlayers: 14,
      cooldown: 20,
      desc: "Hacks a raider, forcing them to flee empty-handed.",
      lines: [
        "sudo kick --force gg ez",
        "Injected fake coords. Raider retreating!",
        "Reversed their client packets, bye!"
      ]
    },
    {
      id: "inbox",
      name: "Inbox-Triage",
      role: "The Internet Guy",
      emoji: "📶",
      unlockPlayers: 24,
      cooldown: 24,
      desc: "Pings and slows all raiders by 45% for 6s.",
      lines: [
        "Rate-limited their IP range!",
        "Throttled raider bandwidth to 56k!",
        "Pinged all hostiles on radar!"
      ]
    }
  ];

  // Server Prestige Ranks (score = nightsSurvived + peakPlayers)
  G.PRESTIGE_RANKS = [
    { minScore: 0, name: "Bedroom Server" },
    { minScore: 12, name: "Garage LAN Box" },
    { minScore: 28, name: "Neighborhood SMP" },
    { minScore: 50, name: "Cult Anarchy Hub" },
    { minScore: 80, name: "TikTok Viral Server" },
    { minScore: 120, name: "2b2t Contender" },
    { minScore: 175, name: "Hypixel Killer" }
  ];

  // Funny gamer tags for raiders & joining players
  G.GAMER_TAGS = [
    "xX_DragonSlayer_Xx", "GriefKing2012", "BedrockBuster", "PopbobJr",
    "TNT_Duper99", "LagMachineGuy", "CrystalPvP_God", "NoobMaster69",
    "ChunkLoaderPro", "EnderChestThief", "WitherSpammer", "ObsidianChewer",
    "FitMC_Fan", "AnarchyTimmy", "CreeperAwMan", "DiamondSnatcher",
    "RedstoneGremlin", "AFK_Fisherman", "NetherHighway", "Ping999ms",
    "ShulkerBandit", "ElytraZoomer", "VoidWalker42", "CobbleMonster",
    "BarrelBandit", "PacketSniffer", "ZeroTickHero", "BlockHitter07"
  ];
})();
