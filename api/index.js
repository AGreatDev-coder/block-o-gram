import express from 'express';
import { BlockopediaDataService } from '../server/data-service.js';
import { ENCYCLOPEDIA_CATEGORIES } from '../server/categories.js';

const app = express();
app.use(express.json());

let initPromise = null;
const dataService = new BlockopediaDataService();

function ensureReady() {
  if (!initPromise) {
    initPromise = dataService.init();
  }
  return initPromise;
}

app.get('/api/categories', (_req, res) => {
  res.json({ count: ENCYCLOPEDIA_CATEGORIES.length, items: ENCYCLOPEDIA_CATEGORIES });
});

app.get('/api/categories/:categoryId', (req, res) => {
  const cat = ENCYCLOPEDIA_CATEGORIES.find((c) => c.category_id === req.params.categoryId);
  if (!cat) return res.status(404).json({ error: 'Category not found' });
  res.json(cat);
});

app.get('/api/meta', async (_req, res, next) => {
  try {
    await ensureReady();
    res.json(dataService.getMetadata());
  } catch (err) {
    next(err);
  }
});

app.get('/api/families', async (_req, res, next) => {
  try {
    await ensureReady();
    const families = await dataService.getFamilies();
    res.json({ count: families.length, items: families });
  } catch (err) {
    next(err);
  }
});

app.get('/api/families/:familyId', async (req, res, next) => {
  try {
    await ensureReady();
    const family = await dataService.getFamilyById(req.params.familyId);
    if (!family) return res.status(404).json({ error: 'Wood family not found' });
    res.json(family);
  } catch (err) {
    next(err);
  }
});

app.get('/api/families/:familyId/variants', async (req, res, next) => {
  try {
    await ensureReady();
    const variants = await dataService.getFamilyVariants(req.params.familyId);
    if (!variants.length) return res.status(404).json({ error: 'Variants not found for family' });
    res.json({ count: variants.length, items: variants });
  } catch (err) {
    next(err);
  }
});

app.get('/api/families/:familyId/recipes', async (req, res, next) => {
  try {
    await ensureReady();
    const recipes = await dataService.getFamilyRecipes(req.params.familyId);
    res.json({ count: recipes.length, items: recipes });
  } catch (err) {
    next(err);
  }
});

app.get('/api/blocks/:blockId', async (req, res, next) => {
  try {
    await ensureReady();
    const block = await dataService.getBlockById(req.params.blockId);
    if (!block) return res.status(404).json({ error: 'Block variant not found' });
    res.json(block);
  } catch (err) {
    next(err);
  }
});

app.get('/api/recipes', async (req, res, next) => {
  try {
    await ensureReady();
    const result = await dataService.getRecipes(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.get('/api/recipes/:recipeId', async (req, res, next) => {
  try {
    await ensureReady();
    const recipe = await dataService.getRecipeById(req.params.recipeId);
    if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
    res.json(recipe);
  } catch (err) {
    next(err);
  }
});

app.get('/api/search', async (req, res, next) => {
  try {
    await ensureReady();
    const result = await dataService.search(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.get('/api/biomes', async (_req, res, next) => {
  try {
    await ensureReady();
    const biomes = await dataService.getBiomes();
    res.json({ count: biomes.length, items: biomes });
  } catch (err) {
    next(err);
  }
});

app.get('/api/mechanics', async (_req, res, next) => {
  try {
    await ensureReady();
    const mechanics = await dataService.getMechanics();
    res.json(mechanics);
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error('Vercel API Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
