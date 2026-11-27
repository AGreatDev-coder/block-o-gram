import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import {
  WoodFamily,
  BlockVariant,
  Recipe,
  MechanicalUse,
  BiomeInfo,
  DataSource,
} from './models.js';

export function loadSeedJson() {
  const dbPath = path.resolve(process.cwd(), 'data', 'blockopedia_logs_26_3.json');
  const raw = fs.readFileSync(dbPath, 'utf8');
  return JSON.parse(raw);
}

export function normalizeSeedRecords(db) {
  const families = [];
  const variants = [];
  const recipes = [];
  const mechanics = [];
  const biomeMap = new Map();

  db.families.forEach((fam, idx) => {
    const atlasImage = `assets/logs/${fam.family_id}.png`;
    families.push({ ...fam, order: idx, atlas_image: atlasImage });

    const variantKeys = ['base', 'stripped', 'wood_or_hyphae', 'stripped_wood_or_hyphae', 'planks'];
    variantKeys.forEach((vk) => {
      const v = fam.blocks[vk];
      if (!v) return;
      const isStripped = vk === 'stripped' || vk === 'stripped_wood_or_hyphae';
      const isNether = fam.dimension === 'nether';
      const fuelUsable =
        !isNether && (vk === 'base' || vk === 'stripped' || vk === 'wood_or_hyphae' || vk === 'stripped_wood_or_hyphae');

      variants.push({
        block_id: v.id,
        family_id: fam.family_id,
        family_name: fam.name,
        variant_type: vk,
        is_stripped: isStripped,
        dimension: fam.dimension,
        category: fam.category,
        display_name: v.display_name,
        states: v.states || null,
        tags: v.tags || fam.blocks.base.tags || [],
        obtained_by: v.obtained_by || null,
        atlas_image: atlasImage,
        texture_assets: fam.appearance?.texture_assets || null,
        fuel_usable: fuelUsable,
      });
    });

    (fam.direct_recipe_uses || []).forEach((r) => {
      const isStrippedRecipe = Boolean(r.requires_prior_interaction);
      recipes.push({
        recipe_id: r.id,
        family_id: fam.family_id,
        family_name: fam.name,
        recipe_group: isStrippedRecipe ? 'stripped_recipe' : 'direct_crafting',
        output: r.output,
        quantity: r.quantity,
        ingredients: r.ingredients || [],
        input_block_ids: r.input_block_ids || [],
        method: r.method || 'crafting',
        pattern: r.pattern || '',
        direct_from_log_or_stem: r.direct_from_log_or_stem !== false,
        requires_prior_interaction: isStrippedRecipe,
        prior_interaction: r.prior_interaction || null,
        available: true,
        source_ids: r.source_ids || [],
      });
    });

    (fam.direct_processing_outputs || []).forEach((p, pIdx) => {
      recipes.push({
        recipe_id: `${fam.family_id}_smelt_charcoal_${pIdx}`,
        family_id: fam.family_id,
        family_name: fam.name,
        recipe_group: 'processing',
        output: p.output,
        quantity: p.quantity,
        ingredients: [{ id: p.input, quantity: 1 }],
        input_block_ids: [p.input],
        method: p.method || 'smelting',
        pattern: 'Furnace smelting',
        direct_from_log_or_stem: true,
        requires_prior_interaction: Boolean(p.requires_prior_stripping),
        prior_interaction: p.requires_prior_stripping ? 'axe_stripping' : null,
        experience: p.experience ?? 0,
        available: p.available !== false,
        source_ids: ['wiki_logs'],
      });
    });

    (fam.mechanical_uses || []).forEach((m) => {
      mechanics.push({
        mechanic_id: m.id,
        family_id: fam.family_id,
        family_name: fam.name,
        type: m.type,
        interaction: m.interaction,
        input_block_ids: m.input_block_ids || [],
        result: m.result,
        instrument: m.instrument || null,
        growth_notes: m.growth_notes || null,
        crafting_recipe: false,
        source_ids: m.source_ids || [],
      });
    });

    const gen = fam.natural_generation || {};
    (gen.biomes || []).forEach((b) => {
      if (!biomeMap.has(b)) {
        biomeMap.set(b, {
          biome_id: b,
          dimension: fam.dimension,
          families: [],
          generation_contexts: [],
          structures: [],
        });
      }
      const entry = biomeMap.get(b);
      if (!entry.families.includes(fam.family_id)) entry.families.push(fam.family_id);
      if (gen.generation_context && !entry.generation_contexts.includes(gen.generation_context)) {
        entry.generation_contexts.push(gen.generation_context);
      }
      (gen.additional_structure_generation || []).forEach((s) => {
        if (!entry.structures.includes(s)) entry.structures.push(s);
      });
    });
  });

  return {
    dataset: db.dataset,
    global_block_properties: db.global_block_properties,
    shared_recipes: db.shared_recipes || [],
    families,
    variants,
    recipes,
    mechanics,
    biomes: Array.from(biomeMap.values()),
    sources: db.source_registry || [],
  };
}

export async function seedDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/blockopedia';
  await mongoose.connect(uri);
  const raw = loadSeedJson();
  const data = normalizeSeedRecords(raw);

  await Promise.all([
    WoodFamily.deleteMany({}),
    BlockVariant.deleteMany({}),
    Recipe.deleteMany({}),
    MechanicalUse.deleteMany({}),
    BiomeInfo.deleteMany({}),
    DataSource.deleteMany({}),
  ]);

  await WoodFamily.insertMany(data.families);
  await BlockVariant.insertMany(data.variants);
  await Recipe.insertMany(data.recipes);
  await MechanicalUse.insertMany(data.mechanics);
  await BiomeInfo.insertMany(data.biomes);
  await DataSource.insertMany(data.sources);

  return {
    families: data.families.length,
    variants: data.variants.length,
    recipes: data.recipes.length,
    mechanics: data.mechanics.length,
    biomes: data.biomes.length,
    sources: data.sources.length,
  };
}

// Run directly via `node server/seed.js`
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase()
    .then((counts) => {
      console.log('Seeded BLOCKOPEDIA MongoDB:', counts);
      return mongoose.disconnect();
    })
    .catch((err) => {
      console.error('MongoDB seed failed:', err.message);
      process.exit(1);
    });
}
