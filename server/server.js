import path from 'node:path';
import express from 'express';
import { BlockopediaDataService } from './data-service.js';
import { ENCYCLOPEDIA_CATEGORIES } from './categories.js';

const PORT = Number(process.env.PORT) || 8765;

async function startServer() {
  const app = express();
  const dataService = new BlockopediaDataService();
  await dataService.init();

  app.use(express.json());

  // API Routes
  app.get('/api/categories', (_req, res) => {
    res.json({ count: ENCYCLOPEDIA_CATEGORIES.length, items: ENCYCLOPEDIA_CATEGORIES });
  });

  app.get('/api/categories/:categoryId', (req, res) => {
    const cat = ENCYCLOPEDIA_CATEGORIES.find((c) => c.category_id === req.params.categoryId);
    if (!cat) return res.status(404).json({ error: 'Category not found' });
    res.json(cat);
  });

  app.get('/api/meta', (_req, res) => {
    res.json(dataService.getMetadata());
  });

  app.get('/api/families', async (_req, res, next) => {
    try {
      const families = await dataService.getFamilies();
      res.json({ count: families.length, items: families });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/families/:familyId', async (req, res, next) => {
    try {
      const family = await dataService.getFamilyById(req.params.familyId);
      if (!family) return res.status(404).json({ error: 'Wood family not found' });
      res.json(family);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/families/:familyId/variants', async (req, res, next) => {
    try {
      const variants = await dataService.getFamilyVariants(req.params.familyId);
      if (!variants.length) return res.status(404).json({ error: 'Variants not found for family' });
      res.json({ count: variants.length, items: variants });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/families/:familyId/recipes', async (req, res, next) => {
    try {
      const recipes = await dataService.getFamilyRecipes(req.params.familyId);
      res.json({ count: recipes.length, items: recipes });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/blocks/:blockId', async (req, res, next) => {
    try {
      const block = await dataService.getBlockById(req.params.blockId);
      if (!block) return res.status(404).json({ error: 'Block variant not found' });
      res.json(block);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/recipes', async (req, res, next) => {
    try {
      const result = await dataService.getRecipes(req.query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/recipes/:recipeId', async (req, res, next) => {
    try {
      const recipe = await dataService.getRecipeById(req.params.recipeId);
      if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
      res.json(recipe);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/search', async (req, res, next) => {
    try {
      const result = await dataService.search(req.query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/biomes', async (_req, res, next) => {
    try {
      const biomes = await dataService.getBiomes();
      res.json({ count: biomes.length, items: biomes });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/mechanics', async (_req, res, next) => {
    try {
      const mechanics = await dataService.getMechanics();
      res.json(mechanics);
    } catch (err) {
      next(err);
    }
  });

  // Static Frontend Serving
  app.use(express.static(path.resolve(process.cwd())));

  app.use((err, _req, res, _next) => {
    console.error('API Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(PORT, () => {
    console.log(`BLOCKOPEDIA / BLOCKOGRAM server running at http://localhost:${PORT}`);
  });
}

startServer();
