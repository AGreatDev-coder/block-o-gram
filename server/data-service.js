import mongoose from 'mongoose';
import {
  WoodFamily,
  BlockVariant,
  Recipe,
  MechanicalUse,
  BiomeInfo,
  DataSource,
} from './models.js';
import { loadSeedJson, normalizeSeedRecords } from './seed.js';

export class BlockopediaDataService {
  constructor() {
    this.useMongo = false;
    this.memory = null;
  }

  async init() {
    const raw = loadSeedJson();
    this.memory = normalizeSeedRecords(raw);

    const uri = process.env.MONGODB_URI;
    if (uri) {
      try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
        const count = await WoodFamily.countDocuments();
        if (count === 12) {
          this.useMongo = true;
          console.log('BlockopediaDataService: Connected to MongoDB.');
          return;
        }
      } catch (err) {
        console.warn('BlockopediaDataService: MongoDB unavailable, using validated JSON store.', err.message);
      }
    }
    console.log('BlockopediaDataService: Serving from validated Java 26.3 JSON store.');
  }

  getMetadata() {
    return {
      dataset: this.memory.dataset,
      global_block_properties: this.memory.global_block_properties,
      shared_recipes: this.memory.shared_recipes,
      sources: this.memory.sources,
    };
  }

  async getFamilies() {
    if (this.useMongo) {
      return WoodFamily.find({}).sort({ order: 1 }).lean();
    }
    return this.memory.families;
  }

  async getFamilyById(familyId) {
    if (this.useMongo) {
      return WoodFamily.findOne({ family_id: familyId }).lean();
    }
    return this.memory.families.find((f) => f.family_id === familyId) || null;
  }

  async getFamilyVariants(familyId) {
    if (this.useMongo) {
      return BlockVariant.find({ family_id: familyId }).lean();
    }
    return this.memory.variants.filter((v) => v.family_id === familyId);
  }

  async getFamilyRecipes(familyId) {
    if (this.useMongo) {
      return Recipe.find({ family_id: familyId }).lean();
    }
    return this.memory.recipes.filter((r) => r.family_id === familyId);
  }

  async getBlockById(blockId) {
    const normalized = blockId.includes(':') ? blockId : `minecraft:${blockId}`;
    if (this.useMongo) {
      return BlockVariant.findOne({ block_id: normalized }).lean();
    }
    return this.memory.variants.find((v) => v.block_id === normalized) || null;
  }

  async getRecipes(query = {}) {
    const { family, group, page = 1, limit = 120 } = query;
    let items = this.useMongo ? await Recipe.find({}).lean() : this.memory.recipes;

    if (family) items = items.filter((r) => r.family_id === family);
    if (group) items = items.filter((r) => r.recipe_group === group);

    const p = Math.max(1, Number(page) || 1);
    const l = Math.max(1, Math.min(200, Number(limit) || 120));
    const start = (p - 1) * l;

    return {
      total: items.length,
      page: p,
      limit: l,
      shared_recipes: this.memory.shared_recipes,
      items: items.slice(start, start + l),
    };
  }

  async getRecipeById(recipeId) {
    if (this.useMongo) {
      const found = await Recipe.findOne({ recipe_id: recipeId }).lean();
      if (found) return found;
    }
    return (
      this.memory.recipes.find((r) => r.recipe_id === recipeId) ||
      this.memory.shared_recipes.find((r) => r.id === recipeId) ||
      null
    );
  }

  async getBiomes() {
    if (this.useMongo) {
      return BiomeInfo.find({}).lean();
    }
    return this.memory.biomes;
  }

  async getMechanics() {
    const items = this.useMongo ? await MechanicalUse.find({}).lean() : this.memory.mechanics;
    return {
      notes: this.memory.global_block_properties.mechanical_use_notes,
      items,
    };
  }

  async search(params = {}) {
    const q = (params.q || '').trim().toLowerCase();
    const { dimension, family, stripped, variantType, fuel, biome } = params;

    let variants = this.useMongo ? await BlockVariant.find({}).lean() : this.memory.variants;
    let families = this.useMongo ? await WoodFamily.find({}).sort({ order: 1 }).lean() : this.memory.families;
    let recipes = this.useMongo ? await Recipe.find({}).lean() : this.memory.recipes;

    const familyMap = new Map(families.map((f) => [f.family_id, f]));

    variants = variants.filter((v) => {
      const fam = familyMap.get(v.family_id);
      if (dimension && v.dimension !== dimension) return false;
      if (family && v.family_id !== family) return false;
      if (stripped === 'true' && !v.is_stripped) return false;
      if (stripped === 'false' && v.is_stripped) return false;
      if (variantType && v.variant_type !== variantType) return false;
      if (fuel === 'true' && !v.fuel_usable) return false;
      if (fuel === 'false' && v.fuel_usable) return false;
      if (biome && !(fam?.natural_generation?.biomes || []).includes(biome)) return false;

      if (!q) return true;
      const haystack = [
        v.display_name,
        v.block_id,
        v.family_name,
        v.dimension,
        v.category,
        v.variant_type,
        ...(fam?.natural_generation?.biomes || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    if (q || family) {
      recipes = recipes.filter((r) => {
        if (family && r.family_id !== family) return false;
        if (!q) return true;
        return (
          r.recipe_id.toLowerCase().includes(q) ||
          r.output.toLowerCase().includes(q) ||
          r.family_name.toLowerCase().includes(q) ||
          (r.pattern || '').toLowerCase().includes(q)
        );
      });
    } else {
      recipes = [];
    }

    return {
      query: q,
      variants,
      recipes: recipes.slice(0, 60),
    };
  }
}
