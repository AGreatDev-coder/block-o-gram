import mongoose from 'mongoose';

const { Schema } = mongoose;

const WoodFamilySchema = new Schema(
  {
    family_id: { type: String, required: true, unique: true, index: true },
    order: { type: Number, required: true, index: true },
    name: { type: String, required: true, index: true },
    category: { type: String, required: true, index: true },
    dimension: { type: String, required: true, index: true },
    atlas_image: { type: String, required: true },
    natural_generation: Schema.Types.Mixed,
    appearance: Schema.Types.Mixed,
    blocks: Schema.Types.Mixed,
    properties: Schema.Types.Mixed,
    direct_transformations: [Schema.Types.Mixed],
    direct_crafting_outputs: [Schema.Types.Mixed],
    direct_processing_outputs: [Schema.Types.Mixed],
    shared_recipe_eligibility: Schema.Types.Mixed,
    downstream_from_planks: Schema.Types.Mixed,
    sources: [String],
    direct_recipe_uses: [Schema.Types.Mixed],
    mechanical_uses: [Schema.Types.Mixed],
  },
  { collection: 'wood_families', timestamps: false }
);

const BlockVariantSchema = new Schema(
  {
    block_id: { type: String, required: true, unique: true, index: true },
    family_id: { type: String, required: true, index: true },
    family_name: { type: String, required: true },
    variant_type: {
      type: String,
      enum: ['base', 'stripped', 'wood_or_hyphae', 'stripped_wood_or_hyphae', 'planks'],
      required: true,
      index: true,
    },
    is_stripped: { type: Boolean, default: false, index: true },
    dimension: { type: String, required: true, index: true },
    category: { type: String, required: true },
    display_name: { type: String, required: true, index: true },
    states: Schema.Types.Mixed,
    tags: [String],
    obtained_by: String,
    atlas_image: String,
    texture_assets: Schema.Types.Mixed,
    fuel_usable: { type: Boolean, default: false, index: true },
  },
  { collection: 'block_variants', timestamps: false }
);

const RecipeSchema = new Schema(
  {
    recipe_id: { type: String, required: true, unique: true, index: true },
    family_id: { type: String, required: true, index: true },
    family_name: { type: String, required: true },
    recipe_group: {
      type: String,
      enum: ['direct_crafting', 'stripped_recipe', 'shared_recipe', 'processing', 'downstream'],
      required: true,
      index: true,
    },
    output: { type: String, required: true, index: true },
    quantity: { type: Number, required: true },
    ingredients: [Schema.Types.Mixed],
    input_block_ids: [String],
    method: { type: String, default: 'crafting' },
    pattern: String,
    direct_from_log_or_stem: { type: Boolean, default: true },
    requires_prior_interaction: { type: Boolean, default: false, index: true },
    prior_interaction: String,
    experience: Number,
    available: { type: Boolean, default: true },
    source_ids: [String],
  },
  { collection: 'recipes', timestamps: false }
);

const MechanicalUseSchema = new Schema(
  {
    mechanic_id: { type: String, required: true, unique: true, index: true },
    family_id: { type: String, required: true, index: true },
    family_name: { type: String, required: true },
    type: { type: String, required: true, index: true },
    interaction: String,
    input_block_ids: [String],
    result: String,
    instrument: String,
    growth_notes: String,
    crafting_recipe: { type: Boolean, default: false },
    source_ids: [String],
  },
  { collection: 'mechanical_uses', timestamps: false }
);

const BiomeInfoSchema = new Schema(
  {
    biome_id: { type: String, required: true, unique: true, index: true },
    dimension: { type: String, required: true, index: true },
    families: [String],
    generation_contexts: [String],
    structures: [String],
  },
  { collection: 'biome_information', timestamps: false }
);

const DataSourceSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    url: { type: String, required: true },
    supports: [String],
  },
  { collection: 'data_sources', timestamps: false }
);

export const WoodFamily = mongoose.models.WoodFamily || mongoose.model('WoodFamily', WoodFamilySchema);
export const BlockVariant = mongoose.models.BlockVariant || mongoose.model('BlockVariant', BlockVariantSchema);
export const Recipe = mongoose.models.Recipe || mongoose.model('Recipe', RecipeSchema);
export const MechanicalUse = mongoose.models.MechanicalUse || mongoose.model('MechanicalUse', MechanicalUseSchema);
export const BiomeInfo = mongoose.models.BiomeInfo || mongoose.model('BiomeInfo', BiomeInfoSchema);
export const DataSource = mongoose.models.DataSource || mongoose.model('DataSource', DataSourceSchema);
