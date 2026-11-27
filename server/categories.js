/**
 * Extensible Encyclopedia Category Registry
 * Adding a new category requires only registering its metadata here and
 * connecting its dataset/routes — no homepage redesign required.
 */
export const ENCYCLOPEDIA_CATEGORIES = [
  {
    category_id: 'blocks-building',
    order: 1,
    number: '01',
    title: 'BLOCKS & BUILDING',
    subtitle: 'Structural, natural, and decorative blocks across dimensions',
    description:
      'Explore Overworld and Nether wood families, stone variants, decorative blocks, and building materials.',
    icon: 'assets/blocks/grass-block.png',
    accent: '#6ee458',
    status: 'active',
    subcategories: [
      {
        id: 'wood-logs',
        title: 'WOOD & LOGS',
        status: 'active',
        description: '12 wood & stem families, 60 block variants, 3D viewer, crafting, fuel & mechanics.',
        countLabel: '12 Families • Java 26.3',
        icon: 'assets/logs/oak.png',
      },
      {
        id: 'stone-blocks',
        title: 'STONE BLOCKS',
        status: 'planned',
        description: 'Granite, deepslate, basalt, blackstone, and quarry variants.',
        countLabel: 'Upcoming Dataset',
        icon: 'assets/blocks/grass-block.png',
      },
      {
        id: 'decorative-blocks',
        title: 'DECORATIVE BLOCKS',
        status: 'planned',
        description: 'Lanterns, banners, carpets, and architectural accents.',
        countLabel: 'Upcoming Dataset',
        icon: 'assets/blocks/enchanting-table.png',
      },
      {
        id: 'building-materials',
        title: 'BUILDING MATERIALS',
        status: 'planned',
        description: 'Bricks, terracotta, concrete, and copper oxidation tiers.',
        countLabel: 'Upcoming Dataset',
        icon: 'assets/blocks/crafting-table.png',
      },
    ],
  },
  {
    category_id: 'ores-minerals',
    order: 2,
    number: '02',
    title: 'ORES & MINERALS',
    subtitle: 'Underground veins, raw ores, ingots, and crystalline gems',
    description:
      'Diamond, Emerald, Redstone, Gold, Iron, Copper, Lapis Lazuli, and Coal deposits.',
    icon: 'assets/ores/diamond.png',
    accent: '#52e5ff',
    status: 'planned',
    subcategories: [
      { id: 'diamond', title: 'DIAMOND', status: 'planned', description: 'Deep-layer crystalline ore and gem.', countLabel: 'Planned Entry', icon: 'assets/ores/diamond.png' },
      { id: 'emerald', title: 'EMERALD', status: 'planned', description: 'Mountain biome ore and villager currency.', countLabel: 'Planned Entry', icon: 'assets/ores/emerald.png' },
      { id: 'redstone', title: 'REDSTONE', status: 'planned', description: 'Conductive dust for circuits and automation.', countLabel: 'Planned Entry', icon: 'assets/ores/redstone.png' },
      { id: 'gold', title: 'GOLD', status: 'planned', description: 'Overworld and Nether gold ingots.', countLabel: 'Planned Entry', icon: 'assets/ores/gold-ingot.png' },
      { id: 'iron', title: 'IRON', status: 'planned', description: 'Core survival metal for tools and rails.', countLabel: 'Planned Entry', icon: 'assets/ores/iron-ingot.png' },
      { id: 'copper', title: 'COPPER', status: 'planned', description: 'Oxidizing metal for blocks and lightning rods.', countLabel: 'Planned Entry', icon: 'assets/ores/copper-ingot.png' },
      { id: 'lapis', title: 'LAPIS LAZULI', status: 'planned', description: 'Enchanting catalyst and blue dye mineral.', countLabel: 'Planned Entry', icon: 'assets/ores/lapis-lazuli.png' },
      { id: 'coal', title: 'COAL', status: 'planned', description: 'Primary furnace fuel and torch ingredient.', countLabel: 'Planned Entry', icon: 'assets/ores/coal.png' },
    ],
  },
  {
    category_id: 'items-materials',
    order: 3,
    number: '03',
    title: 'ITEMS & MATERIALS',
    subtitle: 'Equipment, survival gear, tools, and crafted resources',
    description:
      'Tools, weapons, armor, food, raw materials, and crafted items across survival progression.',
    icon: 'assets/ores/iron-ingot.png',
    accent: '#f5b95e',
    status: 'planned',
    subcategories: [
      { id: 'tools', title: 'TOOLS', status: 'planned', description: 'Axes, pickaxes, shovels, and hoes.', countLabel: 'Planned Category', icon: 'assets/cursors/diamond-pickaxe.png' },
      { id: 'weapons', title: 'WEAPONS', status: 'planned', description: 'Swords, bows, crossbows, and tridents.', countLabel: 'Planned Category', icon: 'assets/cursors/diamond-sword.png' },
      { id: 'armor', title: 'ARMOR', status: 'planned', description: 'Protective gear sets and trims.', countLabel: 'Planned Category', icon: 'assets/ores/diamond.png' },
      { id: 'food', title: 'FOOD', status: 'planned', description: 'Crops, cooked meats, and golden foods.', countLabel: 'Planned Category', icon: 'assets/ores/gold-ingot.png' },
      { id: 'raw-materials', title: 'RAW MATERIALS', status: 'planned', description: 'Ores, sticks, string, and leather.', countLabel: 'Planned Category', icon: 'assets/ores/copper-ingot.png' },
      { id: 'crafted-items', title: 'CRAFTED ITEMS', status: 'planned', description: 'Utility items and redstone components.', countLabel: 'Planned Category', icon: 'assets/ores/redstone.png' },
    ],
  },
  {
    category_id: 'mobs-creatures',
    order: 4,
    number: '04',
    title: 'MOBS & CREATURES',
    subtitle: 'Living inhabitants of the Overworld, Nether, and The End',
    description:
      'Passive, neutral, and hostile mobs, bosses, and unique world companions.',
    icon: 'assets/images/creeper-heart.png',
    accent: '#8ef28f',
    status: 'planned',
    subcategories: [
      { id: 'passive', title: 'PASSIVE MOBS', status: 'planned', description: 'Allay, villagers, livestock, and aquatic life.', countLabel: 'Planned Category', icon: 'assets/images/creeper-heart.png' },
      { id: 'neutral', title: 'NEUTRAL MOBS', status: 'planned', description: 'Endermen, wolves, iron golems, and bees.', countLabel: 'Planned Category', icon: 'assets/images/creeper-heart.png' },
      { id: 'hostile', title: 'HOSTILE MOBS', status: 'planned', description: 'Creepers, skeletons, zombies, and Creakings.', countLabel: 'Planned Category', icon: 'assets/images/creeper-heart.png' },
      { id: 'bosses', title: 'BOSSES', status: 'planned', description: 'Ender Dragon and Wither.', countLabel: 'Planned Category', icon: 'assets/images/creeper-heart.png' },
    ],
  },
  {
    category_id: 'biomes-dimensions',
    order: 5,
    number: '05',
    title: 'BIOMES & DIMENSIONS',
    subtitle: 'Overworld, Nether, and End habitats & structures',
    description:
      'Explore Overworld forests, Nether fungal realms, The End, and verified tree generation habitats.',
    icon: 'assets/blocks/grass-block.png',
    accent: '#6ee458',
    status: 'active',
    subcategories: [
      { id: 'overworld-biomes', title: 'OVERWORLD BIOMES', status: 'active', description: 'Verified Overworld wood & forest habitats.', countLabel: '22 Biomes Live', icon: 'assets/blocks/grass-block.png' },
      { id: 'nether-biomes', title: 'NETHER BIOMES', status: 'active', description: 'Crimson Forest & Warped Forest habitats.', countLabel: '2 Biomes Live', icon: 'assets/logs/crimson.png' },
      { id: 'end-dimension', title: 'END DIMENSION', status: 'planned', description: 'Outer islands, chorus plants, and End cities.', countLabel: 'Upcoming Dataset', icon: 'assets/logs/warped.png' },
      { id: 'special-locations', title: 'SPECIAL LOCATIONS', status: 'planned', description: 'Ancient cities, mansions, and trial chambers.', countLabel: 'Upcoming Dataset', icon: 'assets/blocks/enchanting-table.png' },
    ],
  },
  {
    category_id: 'crafting-mechanics',
    order: 6,
    number: '06',
    title: 'CRAFTING & MECHANICS',
    subtitle: 'Crafting grids, smelting, fuel systems, and block interactions',
    description:
      'Direct recipes, stripped-block crafting, furnace fuel rules, Note Block Bass support, and Cocoa Pod mechanics.',
    icon: 'assets/blocks/crafting-table.png',
    accent: '#c084fc',
    status: 'active',
    subcategories: [
      { id: 'crafting-recipes', title: 'CRAFTING RECIPES', status: 'active', description: 'Direct, stripped, shared, and downstream recipes.', countLabel: '133 Entries Live', icon: 'assets/blocks/crafting-table.png' },
      { id: 'smelting-fuel', title: 'SMELTING & FUEL', status: 'active', description: 'Charcoal smelting & Overworld vs Nether fuel rules.', countLabel: 'Java 26.3 Verified', icon: 'assets/ores/coal.png' },
      { id: 'special-mechanics', title: 'SPECIAL MECHANICS', status: 'active', description: 'Note Block Bass & Jungle Cocoa Pod interactions.', countLabel: '13 Mechanics Live', icon: 'assets/blocks/enchanting-table.png' },
    ],
  },
];
