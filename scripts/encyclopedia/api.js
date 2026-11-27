/**
 * Encyclopedia API Client
 * Fetches live data from Express/MongoDB `/api/*` endpoints, with a transparent
 * fallback to `data/blockopedia_logs_26_3.json` if served statically.
 */
export class EncyclopediaAPI {
  constructor() {
    this.cache = new Map();
    this.staticDbPromise = null;
  }

  async _fetchJson(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const data = await res.json();
    this.cache.set(url, data);
    return data;
  }

  async _getStaticDb() {
    if (!this.staticDbPromise) {
      this.staticDbPromise = fetch('data/blockopedia_logs_26_3.json').then((r) => {
        if (!r.ok) throw new Error('Failed to load fallback database JSON');
        return r.json();
      });
    }
    return this.staticDbPromise;
  }

  async getCategories() {
    try {
      const res = await this._fetchJson('/api/categories');
      return res.items;
    } catch {
      const { ENCYCLOPEDIA_CATEGORIES } = await import('../../server/categories.js');
      return ENCYCLOPEDIA_CATEGORIES;
    }
  }

  async getMeta() {
    try {
      return await this._fetchJson('/api/meta');
    } catch {
      const db = await this._getStaticDb();
      return {
        dataset: db.dataset,
        global_block_properties: db.global_block_properties,
        shared_recipes: db.shared_recipes,
        sources: db.source_registry,
      };
    }
  }

  async getFamilies() {
    try {
      const res = await this._fetchJson('/api/families');
      return res.items;
    } catch {
      const db = await this._getStaticDb();
      return db.families.map((f, idx) => ({
        ...f,
        order: idx,
        atlas_image: `assets/logs/${f.family_id}.png`,
      }));
    }
  }

  async getFamily(familyId) {
    try {
      return await this._fetchJson(`/api/families/${encodeURIComponent(familyId)}`);
    } catch {
      const families = await this.getFamilies();
      return families.find((f) => f.family_id === familyId) || null;
    }
  }

  async getRecipes(params = {}) {
    const qs = new URLSearchParams();
    if (params.family) qs.set('family', params.family);
    if (params.group) qs.set('group', params.group);
    qs.set('limit', '200');
    try {
      return await this._fetchJson(`/api/recipes?${qs.toString()}`);
    } catch {
      const db = await this._getStaticDb();
      const items = [];
      db.families.forEach((fam) => {
        (fam.direct_recipe_uses || []).forEach((r) => {
          items.push({
            recipe_id: r.id,
            family_id: fam.family_id,
            family_name: fam.name,
            recipe_group: r.requires_prior_interaction ? 'stripped_recipe' : 'direct_crafting',
            ...r,
          });
        });
        (fam.direct_processing_outputs || []).forEach((p, idx) => {
          items.push({
            recipe_id: `${fam.family_id}_smelt_charcoal_${idx}`,
            family_id: fam.family_id,
            family_name: fam.name,
            recipe_group: 'processing',
            output: p.output,
            quantity: p.quantity,
            ingredients: [{ id: p.input, quantity: 1 }],
            method: p.method,
            pattern: 'Furnace smelting',
            available: p.available,
            requires_prior_interaction: Boolean(p.requires_prior_stripping),
          });
        });
      });
      return { total: items.length, shared_recipes: db.shared_recipes, items };
    }
  }

  async getBiomes() {
    try {
      const res = await this._fetchJson('/api/biomes');
      return res.items;
    } catch {
      const families = await this.getFamilies();
      const map = new Map();
      families.forEach((fam) => {
        (fam.natural_generation?.biomes || []).forEach((b) => {
          if (!map.has(b)) {
            map.set(b, {
              biome_id: b,
              dimension: fam.dimension,
              families: [],
              generation_contexts: [],
              structures: [],
            });
          }
          const entry = map.get(b);
          if (!entry.families.includes(fam.family_id)) entry.families.push(fam.family_id);
          if (fam.natural_generation?.generation_context && !entry.generation_contexts.includes(fam.natural_generation.generation_context)) {
            entry.generation_contexts.push(fam.natural_generation.generation_context);
          }
          (fam.natural_generation?.additional_structure_generation || []).forEach((s) => {
            if (!entry.structures.includes(s)) entry.structures.push(s);
          });
        });
      });
      return Array.from(map.values());
    }
  }

  async getMechanics() {
    try {
      return await this._fetchJson('/api/mechanics');
    } catch {
      const db = await this._getStaticDb();
      const items = [];
      db.families.forEach((fam) => {
        (fam.mechanical_uses || []).forEach((m) => {
          items.push({ mechanic_id: m.id, family_id: fam.family_id, family_name: fam.name, ...m });
        });
      });
      return { notes: db.global_block_properties.mechanical_use_notes, items };
    }
  }

  async search(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    try {
      return await this._fetchJson(`/api/search?${qs.toString()}`);
    } catch {
      const families = await this.getFamilies();
      const q = (params.q || '').trim().toLowerCase();
      const variants = [];
      families.forEach((fam) => {
        const keys = ['base', 'stripped', 'wood_or_hyphae', 'stripped_wood_or_hyphae', 'planks'];
        keys.forEach((vk) => {
          const b = fam.blocks[vk];
          if (!b) return;
          const isStripped = vk === 'stripped' || vk === 'stripped_wood_or_hyphae';
          const fuelUsable = fam.dimension !== 'nether' && vk !== 'planks';
          if (params.dimension && fam.dimension !== params.dimension) return;
          if (params.family && fam.family_id !== params.family) return;
          if (params.stripped === 'true' && !isStripped) return;
          if (params.stripped === 'false' && isStripped) return;
          if (params.variantType && vk !== params.variantType) return;
          if (params.fuel === 'true' && !fuelUsable) return;
          if (params.fuel === 'false' && fuelUsable) return;
          if (params.biome && !(fam.natural_generation?.biomes || []).includes(params.biome)) return;
          const hay = [b.display_name, b.id, fam.name, fam.dimension, ...(fam.natural_generation?.biomes || [])].join(' ').toLowerCase();
          if (q && !hay.includes(q)) return;
          variants.push({
            block_id: b.id,
            family_id: fam.family_id,
            family_name: fam.name,
            variant_type: vk,
            is_stripped: isStripped,
            dimension: fam.dimension,
            display_name: b.display_name,
            atlas_image: `assets/logs/${fam.family_id}.png`,
            fuel_usable: fuelUsable,
          });
        });
      });
      return { query: q, variants, recipes: [] };
    }
  }
}
