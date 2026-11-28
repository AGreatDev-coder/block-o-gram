import { EncyclopediaAPI } from './api.js';
import { BlockViewer3D } from './block-viewer-3d.js';
import { RecipeModal } from './crafting-grid.js';
import { SoundFX } from './sound.js';

function formatIdLabel(id) {
  return (id || '')
    .replace(/^#?minecraft:/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

class EncyclopediaApp {
  constructor() {
    this.api = new EncyclopediaAPI();
    this.sound = new SoundFX();
    this.outlet = document.getElementById('ency-outlet');
    this.breadcrumbsEl = document.getElementById('ency-breadcrumbs');
    this.tooltipEl = document.getElementById('mc-tooltip');
    this.navViewBtns = Array.from(document.querySelectorAll('[data-nav-view]'));
    this.navCatBtns = Array.from(document.querySelectorAll('[data-nav-cat]'));
    this.soundBtn = document.getElementById('btn-sound-toggle');
    this.recipeModal = new RecipeModal();

    this.activeView = 'index';
    this.activeCategoryId = null;
    this.activeFamilyId = null;
    this.viewer3D = null;

    this.categories = [];
    this.families = [];
    this.recipesData = null;
    this.biomes = [];
    this.mechanicsData = null;

    this._bindNav();
    this._boot();
  }

  _bindNav() {
    this.navViewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this.navigate(btn.dataset.navView);
      });
    });

    this.navCatBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this.navigate('category', btn.dataset.navCat);
      });
    });

    this.soundBtn?.addEventListener('click', () => {
      const on = this.sound.toggle();
      this.soundBtn.textContent = on ? 'SFX: ON' : 'SFX: OFF';
      this.soundBtn.setAttribute('aria-pressed', String(on));
      this.soundBtn.classList.toggle('is-active', on);
    });
  }

  async _boot() {
    this.outlet.innerHTML = `<p class="section-desc">Loading BLOCKOGRAM Encyclopedia...</p>`;
    try {
      [this.categories, this.families] = await Promise.all([
        this.api.getCategories(),
        this.api.getFamilies(),
      ]);
      this.navigate('index');
    } catch (err) {
      this.outlet.innerHTML = `<p class="section-desc">Failed to load encyclopedia data: ${err.message}</p>`;
    }
  }

  _setActiveNav(view, categoryId = null) {
    this.navViewBtns.forEach((b) => {
      b.classList.toggle('is-active', b.dataset.navView === view);
    });
    this.navCatBtns.forEach((b) => {
      const isWoodPath = (view === 'wood-logs' || view === 'detail') && b.dataset.navCat === 'blocks-building';
      b.classList.toggle('is-active', b.dataset.navCat === categoryId || isWoodPath);
    });
  }

  _renderBreadcrumbs(crumbs) {
    if (!this.breadcrumbsEl) return;
    this.breadcrumbsEl.innerHTML = crumbs
      .map((c, idx) => {
        const sep = idx > 0 ? `<span aria-hidden="true">/</span>` : '';
        if (c.action) {
          return `${sep}<button type="button" class="crumb-btn" data-crumb="${idx}">${c.label}</button>`;
        }
        return `${sep}<span>${c.label}</span>`;
      })
      .join('');

    this.breadcrumbsEl.querySelectorAll('[data-crumb]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        crumbs[Number(btn.dataset.crumb)].action();
      });
    });
  }

  _hideTooltip() {
    if (this.tooltipEl) this.tooltipEl.hidden = true;
  }

  async navigate(view, param = null) {
    this._hideTooltip();
    this.viewer3D?.destroy();
    this.viewer3D = null;

    this.activeView = view;
    if (view === 'category') this.activeCategoryId = param;
    if (view === 'detail') this.activeFamilyId = param;
    this._setActiveNav(view, this.activeCategoryId);

    if (view === 'index') {
      this._renderMainIndex();
    } else if (view === 'category') {
      this._renderCategory(param || 'blocks-building');
    } else if (view === 'wood-logs') {
      this._renderWoodLogsExplorer();
    } else if (view === 'detail' && this.activeFamilyId) {
      await this._renderFamilyDetail(this.activeFamilyId);
    } else if (view === 'recipes') {
      await this._renderRecipeExplorer();
    } else if (view === 'biomes') {
      await this._renderBiomes();
    } else if (view === 'mechanics') {
      await this._renderMechanics();
    } else if (view === 'search') {
      await this._renderSearch();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  _renderMainIndex() {
    this._renderBreadcrumbs([{ label: 'ENCYCLOPEDIA INDEX' }]);

    const cards = this.categories
      .map(
        (cat) => `
      <button type="button" class="category-card" data-open-cat="${cat.category_id}">
        <div class="category-card-top">
          <span class="category-num">${cat.number}</span>
          <span class="category-status ${cat.status === 'active' ? 'category-status--active' : ''}">
            ${cat.status === 'active' ? 'ACTIVE ARCHIVE' : 'EXPANSION SLOT'}
          </span>
        </div>
        <div class="category-visual">
          <img src="${cat.icon}" alt="${cat.title}" class="category-icon" loading="lazy" />
        </div>
        <h2 class="category-title">${cat.title}</h2>
        <p class="category-desc">${cat.description}</p>
        <span class="category-enter">ENTER ${cat.title} →</span>
      </button>`
      )
      .join('');

    this.outlet.innerHTML = `
      <div class="ency-view" id="index-view">
        <div class="section-head">
          <p class="section-kicker">BLOCKOGRAM • MINECRAFT KNOWLEDGE ARCHIVE</p>
          <h1 class="section-title">ENCYCLOPEDIA INDEX</h1>
          <p class="section-desc">
            Select a knowledge realm below. Start with Blocks &amp; Building → Wood &amp; Logs for the complete Minecraft Java Edition 26.3 wood &amp; stem database.
          </p>
        </div>
        <div class="category-grid">${cards}</div>
      </div>
    `;

    this.outlet.querySelectorAll('[data-open-cat]').forEach((card) => {
      card.addEventListener('mouseenter', () => this.sound.playHover());
      card.addEventListener('click', () => {
        this.sound.playSelect();
        const cid = card.dataset.openCat;
        document.getElementById('index-view')?.classList.add('is-zooming-out');
        setTimeout(() => this.navigate('category', cid), 120);
      });
    });
  }

  _renderCategory(categoryId) {
    const cat = this.categories.find((c) => c.category_id === categoryId) || this.categories[0];
    this._renderBreadcrumbs([
      { label: 'HOME', action: () => this.navigate('index') },
      { label: cat.title },
    ]);

    const subs = (cat.subcategories || [])
      .map(
        (sub) => `
      <button type="button" class="category-card" data-open-sub="${sub.id}" data-sub-status="${sub.status}">
        <div class="category-card-top">
          <span class="category-status ${sub.status === 'active' ? 'category-status--active' : ''}">
            ${sub.countLabel}
          </span>
        </div>
        <div class="category-visual">
          <img src="${sub.icon}" alt="${sub.title}" class="category-icon" loading="lazy" />
        </div>
        <h2 class="category-title">${sub.title}</h2>
        <p class="category-desc">${sub.description}</p>
        <span class="category-enter">${sub.status === 'active' ? 'OPEN EXPLORER →' : 'FUTURE EXPANSION'}</span>
      </button>`
      )
      .join('');

    this.outlet.innerHTML = `
      <div class="ency-view" id="cat-view">
        <button type="button" class="detail-back-btn" id="cat-back-btn">← BACK TO ENCYCLOPEDIA INDEX</button>
        <div class="section-head">
          <p class="section-kicker">CATEGORY ${cat.number} • ${cat.subtitle}</p>
          <h1 class="section-title">${cat.title}</h1>
          <p class="section-desc">${cat.description}</p>
        </div>
        <div class="category-grid">${subs}</div>
      </div>
    `;

    document.getElementById('cat-back-btn')?.addEventListener('click', () => {
      this.sound.playClick();
      this.navigate('index');
    });

    this.outlet.querySelectorAll('[data-open-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.openSub;
        const status = btn.dataset.subStatus;
        if (sid === 'wood-logs') {
          this.sound.playSelect();
          document.getElementById('cat-view')?.classList.add('is-zooming-out');
          setTimeout(() => this.navigate('wood-logs'), 120);
        } else if (sid === 'overworld-biomes' || sid === 'nether-biomes') {
          this.sound.playSelect();
          this.navigate('biomes');
        } else if (sid === 'crafting-recipes' || sid === 'smelting-fuel') {
          this.sound.playSelect();
          this.navigate('recipes');
        } else if (sid === 'special-mechanics') {
          this.sound.playSelect();
          this.navigate('mechanics');
        } else if (status === 'planned') {
          this.sound.playClick();
        }
      });
    });
  }

  _renderWoodLogsExplorer() {
    this._renderBreadcrumbs([
      { label: 'HOME', action: () => this.navigate('index') },
      { label: 'BLOCKS & BUILDING', action: () => this.navigate('category', 'blocks-building') },
      { label: 'WOOD & LOGS' },
    ]);

    const cardsHtml = this.families
      .map((fam) => {
        const isNether = fam.dimension === 'nether';
        const primaryBiome = formatIdLabel(fam.natural_generation?.biomes?.[0] || 'unknown');
        return `
          <button type="button" class="family-card" data-open-family="${fam.family_id}">
            <div class="family-card-visual">
              <img src="${fam.atlas_image}" alt="${fam.name} Log" class="family-card-img" loading="lazy" decoding="async" />
            </div>
            <div class="family-card-meta">
              <span class="tag-pill ${isNether ? 'tag-pill--nether' : 'tag-pill--overworld'}">${fam.dimension}</span>
              <span class="tag-pill">${formatIdLabel(fam.category)}</span>
            </div>
            <h2 class="family-card-name">${fam.name}</h2>
            <p class="family-card-biome">Primary Biome: ${primaryBiome}</p>
            <p class="family-card-desc">${fam.appearance?.description || ''}</p>
            <span class="family-card-cta">EXPLORE ${fam.name.toUpperCase()} →</span>
          </button>
        `;
      })
      .join('');

    this.outlet.innerHTML = `
      <div class="ency-view" id="wood-view">
        <button type="button" class="detail-back-btn" id="wood-back-btn">← BACK TO BLOCKS &amp; BUILDING</button>
        <div class="section-head">
          <p class="section-kicker">BLOCKS &amp; BUILDING / WOOD &amp; LOGS • JAVA 26.3</p>
          <h1 class="section-title">WOOD &amp; LOG FAMILIES</h1>
          <p class="section-desc">
            All 12 Minecraft Java Edition 26.3 wood and stem families—with 3D block inspection, 60 variants, biome generation, crafting, fuel, and mechanics.
          </p>
        </div>
        <div class="families-grid">${cardsHtml}</div>
      </div>
    `;

    document.getElementById('wood-back-btn')?.addEventListener('click', () => {
      this.sound.playClick();
      this.navigate('category', 'blocks-building');
    });

    this.outlet.querySelectorAll('[data-open-family]').forEach((card) => {
      const fid = card.dataset.openFamily;
      const fam = this.families.find((f) => f.family_id === fid);

      card.addEventListener('mouseenter', () => this.sound.playHover());
      card.addEventListener('mousemove', (e) => {
        if (!this.tooltipEl || !fam) return;
        this.tooltipEl.innerHTML = `
          <span class="mc-tooltip-title">${fam.name} (${fam.dimension.toUpperCase()})</span>
          <span>ID: ${fam.blocks.base.id}</span><br/>
          <span>Fuel: ${fam.properties.furnace_fuel.usable ? '1.5 items' : 'Non-fuel'}</span>
        `;
        this.tooltipEl.style.left = `${Math.min(window.innerWidth - 270, e.clientX + 16)}px`;
        this.tooltipEl.style.top = `${Math.min(window.innerHeight - 100, e.clientY + 16)}px`;
        this.tooltipEl.hidden = false;
      });
      card.addEventListener('mouseleave', () => this._hideTooltip());

      card.addEventListener('click', () => {
        this.sound.playSelect();
        this._hideTooltip();
        document.getElementById('wood-view')?.classList.add('is-zooming-out');
        setTimeout(() => this.navigate('detail', fid), 120);
      });
    });
  }

  async _renderFamilyDetail(familyId) {
    const fam = await this.api.getFamily(familyId);
    if (!fam) {
      this.outlet.innerHTML = `<p class="section-desc">Family not found.</p>`;
      return;
    }

    this._renderBreadcrumbs([
      { label: 'HOME', action: () => this.navigate('index') },
      { label: 'BLOCKS & BUILDING', action: () => this.navigate('category', 'blocks-building') },
      { label: 'WOOD & LOGS', action: () => this.navigate('wood-logs') },
      { label: fam.name.toUpperCase() },
    ]);

    const variantKeys = ['base', 'stripped', 'wood_or_hyphae', 'stripped_wood_or_hyphae', 'planks'];
    const gen = fam.natural_generation || {};
    const props = fam.properties || {};

    const variantLabels = {
      base: '01 • Normal Log / Stem',
      stripped: '02 • Stripped Log / Stem',
      wood_or_hyphae: '03 • Wood / Hyphae',
      stripped_wood_or_hyphae: '04 • Stripped Wood / Hyphae',
      planks: '05 • Matching Planks',
    };

    const variantsHtml = variantKeys
      .map((vk) => {
        const v = fam.blocks?.[vk];
        if (!v) return '';
        return `
          <button type="button" class="variant-btn ${vk === 'base' ? 'is-active' : ''}" data-variant-key="${vk}">
            <span class="variant-index">${variantLabels[vk] || vk}</span>
            <span class="variant-title">${v.display_name}</span>
            <span class="variant-id">${v.id}</span>
          </button>
        `;
      })
      .join('');

    const recipesHtml = (fam.direct_recipe_uses || [])
      .map(
        (r) => `
          <button type="button" class="recipe-card" data-family-recipe="${r.id}">
            <p class="recipe-output">${formatIdLabel(r.output)} ×${r.quantity}</p>
            <div class="recipe-meta">${r.requires_prior_interaction ? 'Requires prior axe stripping' : 'Direct from base block'}</div>
          </button>
        `
      )
      .join('');

    const mechanicsHtml = (fam.mechanical_uses || [])
      .map(
        (m) => `
          <div class="info-cell">
            <span class="info-label">${formatIdLabel(m.type)}</span>
            <div class="info-value">${m.interaction} → ${m.result}</div>
          </div>
        `
      )
      .join('');

    this.outlet.innerHTML = `
      <div class="ency-view">
        <button type="button" class="detail-back-btn" id="detail-back-btn">← BACK TO WOOD &amp; LOGS</button>

        <!-- Header Section -->
        <header class="detail-header-card">
          <div class="detail-header-visual">
            <img class="detail-header-img" src="${fam.atlas_image || `assets/logs/${fam.family_id}.png`}" alt="${fam.name}" />
          </div>
          <div>
            <p class="section-kicker">${fam.dimension.toUpperCase()} • ${formatIdLabel(fam.category)} • JAVA 26.3</p>
            <h1 class="section-title" style="margin-bottom:8px;">${fam.name}</h1>
            <p class="section-desc">${fam.appearance?.description || ''}</p>
          </div>
        </header>

        <!-- 3D Viewer & Active Identifiers -->
        <div class="detail-hero">
          <div class="viewer-panel">
            <div class="viewer-canvas-wrap" id="block-3d-canvas">
              <img id="block-3d-fallback" class="viewer-fallback-img" src="${fam.atlas_image || `assets/logs/${fam.family_id}.png`}" alt="${fam.name}" hidden />
              <span class="viewer-zoom-badge" id="viewer-zoom-badge">115%</span>
              <span class="viewer-hint-badge">DRAG OR TOUCH TO ROTATE • SCROLL TO ZOOM</span>
            </div>
            <div class="viewer-toolbar">
              <div class="viewer-btn-group">
                <button type="button" class="viewer-btn" id="btn-rot-left" title="Rotate Left">↺ ROT</button>
                <button type="button" class="viewer-btn" id="btn-rot-right" title="Rotate Right">↻ ROT</button>
                <button type="button" class="viewer-btn" id="btn-zoom-in">+ ZOOM</button>
                <button type="button" class="viewer-btn" id="btn-zoom-out">− ZOOM</button>
                <button type="button" class="viewer-btn" id="btn-reset">RESET</button>
              </div>
              <div class="viewer-btn-group">
                <button type="button" class="viewer-btn is-active" id="btn-autorotate">AUTO</button>
                <button type="button" class="viewer-btn" data-angle="iso">ISO</button>
                <button type="button" class="viewer-btn" data-angle="top">TOP</button>
                <button type="button" class="viewer-btn" data-angle="side">SIDE</button>
              </div>
            </div>
          </div>

          <div class="panel-box">
            <h2 class="panel-heading">Block Overview &amp; Identifiers</h2>
            <div class="info-grid">
              <div class="info-cell"><span class="info-label">Selected Variant</span><div class="info-value" id="selected-variant-name">${fam.blocks.base.display_name}</div></div>
              <div class="info-cell"><span class="info-label">Minecraft Block ID</span><div class="info-value" id="selected-variant-id">${fam.blocks.base.id}</div></div>
              <div class="info-cell"><span class="info-label">Wood Family</span><div class="info-value">${fam.name}</div></div>
              <div class="info-cell"><span class="info-label">Generation Context</span><div class="info-value">${formatIdLabel(gen.generation_context)}</div></div>
            </div>
            <div class="info-grid" style="margin-top:12px;">
              <div class="info-cell"><span class="info-label">Block States (Axis)</span><div class="info-value" id="selected-variant-states">${fam.blocks.base.states?.axis ? fam.blocks.base.states.axis.join(', ') : 'x, y, z'}</div></div>
              <div class="info-cell"><span class="info-label">Block Tags</span><div class="info-value" id="selected-variant-tags">${(fam.blocks.base.tags || []).join(', ')}</div></div>
            </div>
          </div>
        </div>

        <!-- 5-Variant Explorer -->
        <section class="variants-section">
          <h2 class="panel-heading">Variant Explorer (Select to Inspect in 3D)</h2>
          <div class="variants-strip">${variantsHtml}</div>
        </section>

        <!-- Separate Structured Information Sections -->
        <div class="detail-sections-grid">
          <section class="panel-box">
            <h2 class="panel-heading">Properties &amp; Mining Information</h2>
            <div class="info-grid">
              <div class="info-cell"><span class="info-label">Hardness</span><div class="info-value">${props.hardness}</div></div>
              <div class="info-cell"><span class="info-label">Best Mining Tool</span><div class="info-value">${formatIdLabel(props.best_tool)}</div></div>
              <div class="info-cell"><span class="info-label">Flammable</span><div class="info-value">${props.flammable ? 'Yes' : 'No (Non-flammable)'}</div></div>
              <div class="info-cell"><span class="info-label">Note Block</span><div class="info-value">${fam.note_block_instrument || 'Bass'}</div></div>
            </div>
          </section>

          <section class="panel-box">
            <h2 class="panel-heading">Drops &amp; Fuel Behaviour</h2>
            <div class="info-grid">
              <div class="info-cell"><span class="info-label">Drops</span><div class="info-value">${props.drops}</div></div>
              <div class="info-cell"><span class="info-label">Furnace Fuel</span><div class="info-value">${props.furnace_fuel?.usable ? `${props.furnace_fuel.smelts_items} items` : 'Not usable as fuel'}</div></div>
              <div class="info-cell"><span class="info-label">Charcoal Smelting</span><div class="info-value">${props.charcoal_smelting?.available ? 'Yes (1 Charcoal)' : 'Not eligible'}</div></div>
              <div class="info-cell"><span class="info-label">Cocoa Pod Support</span><div class="info-value">${fam.cocoa_pod_support ? 'Supported' : 'Not supported'}</div></div>
            </div>
          </section>

          <section class="panel-box">
            <h2 class="panel-heading">Natural Generation, Biomes &amp; Dimensions</h2>
            <div class="info-grid">
              <div class="info-cell"><span class="info-label">Dimension</span><div class="info-value">${formatIdLabel(fam.dimension)}</div></div>
              <div class="info-cell"><span class="info-label">Structures</span><div class="info-value">${(gen.additional_structure_generation || []).length ? gen.additional_structure_generation.map(formatIdLabel).join(', ') : 'None listed'}</div></div>
            </div>
            <div class="info-cell" style="margin-top:12px;">
              <span class="info-label">Primary Biomes</span>
              <div class="info-value">${(gen.biomes || []).map(formatIdLabel).join(', ')}</div>
            </div>
          </section>

          <section class="panel-box">
            <h2 class="panel-heading">Mechanical Interactions</h2>
            <div class="info-grid">${mechanicsHtml || '<div class="info-cell"><span class="info-label">Mechanics</span><div class="info-value">Standard block behaviour</div></div>'}</div>
          </section>
        </div>

        <section class="panel-box" style="margin-bottom:24px;">
          <h2 class="panel-heading">Crafting Recipes (Click for 3×3 Crafting Grid)</h2>
          <div class="recipe-grid">${recipesHtml}</div>
        </section>

        <section class="panel-box">
          <h2 class="panel-heading">Processing &amp; Downstream From Planks</h2>
          <p class="section-desc" style="margin-bottom:12px;">${fam.downstream_from_planks?.note || ''}</p>
          <div class="info-value">
            ${[...(fam.downstream_from_planks?.wood_set_items || []), ...(fam.downstream_from_planks?.vehicles || [])]
              .map(formatIdLabel)
              .join(' • ')}
          </div>
        </section>
      </div>
    `;

    document.getElementById('detail-back-btn')?.addEventListener('click', () => {
      this.sound.playClick();
      this.navigate('wood-logs');
    });

    const canvasHost = document.getElementById('block-3d-canvas');
    const fallbackImg = document.getElementById('block-3d-fallback');
    const zoomBadge = document.getElementById('viewer-zoom-badge');
    this.viewer3D = new BlockViewer3D(canvasHost, {
      fallbackImgEl: fallbackImg,
      onZoomChange: (pct) => {
        if (zoomBadge) zoomBadge.textContent = `${pct}%`;
      },
    });
    this.viewer3D.setBlock(fam.family_id, 'base', fam.atlas_image || `assets/logs/${fam.family_id}.png`);

    document.getElementById('btn-rot-left')?.addEventListener('click', () => { this.sound.playClick(); this.viewer3D.rotateBy(-0.55, 0); });
    document.getElementById('btn-rot-right')?.addEventListener('click', () => { this.sound.playClick(); this.viewer3D.rotateBy(0.55, 0); });
    document.getElementById('btn-zoom-in')?.addEventListener('click', () => { this.sound.playClick(); this.viewer3D.zoomIn(); });
    document.getElementById('btn-zoom-out')?.addEventListener('click', () => { this.sound.playClick(); this.viewer3D.zoomOut(); });
    document.getElementById('btn-reset')?.addEventListener('click', () => { this.sound.playClick(); this.viewer3D.resetView(); });

    const autoBtn = document.getElementById('btn-autorotate');
    autoBtn?.addEventListener('click', () => {
      this.sound.playClick();
      const next = !this.viewer3D.autoRotate;
      this.viewer3D.setAutoRotate(next);
      autoBtn.classList.toggle('is-active', next);
    });

    this.outlet.querySelectorAll('[data-angle]').forEach((b) => {
      b.addEventListener('click', () => { this.sound.playClick(); this.viewer3D.setAngle(b.dataset.angle); });
    });

    this.outlet.querySelectorAll('[data-variant-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playSelect();
        const vk = btn.dataset.variantKey;
        const v = fam.blocks[vk];
        if (!v) return;
        this.outlet.querySelectorAll('[data-variant-key]').forEach((x) => x.classList.remove('is-active'));
        btn.classList.add('is-active');
        document.getElementById('selected-variant-name').textContent = v.display_name;
        document.getElementById('selected-variant-id').textContent = v.id;
        document.getElementById('selected-variant-states').textContent = v.states?.axis ? v.states.axis.join(', ') : 'None';
        document.getElementById('selected-variant-tags').textContent = (v.tags || fam.blocks.base.tags || []).join(', ');
        this.viewer3D.setBlock(fam.family_id, vk, fam.atlas_image || `assets/logs/${fam.family_id}.png`);
      });
    });

    this.outlet.querySelectorAll('[data-family-recipe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        const rid = btn.dataset.familyRecipe;
        const rec = (fam.direct_recipe_uses || []).find((r) => r.id === rid);
        if (rec) this.recipeModal.open({ ...rec, family_name: fam.name });
      });
    });
  }

  async _renderRecipeExplorer() {
    this._renderBreadcrumbs([
      { label: 'HOME', action: () => this.navigate('index') },
      { label: 'CRAFTING & MECHANICS' },
    ]);
    if (!this.recipesData) this.recipesData = await this.api.getRecipes();

    const groups = [
      { key: 'direct_crafting', label: 'A. Direct Crafting' },
      { key: 'stripped_recipe', label: 'B. Stripped Recipes' },
      { key: 'shared_recipe', label: 'C. Shared Recipes' },
      { key: 'processing', label: 'D. Smelting / Fuel' },
      { key: 'downstream', label: 'F. Downstream Planks' },
    ];

    this.outlet.innerHTML = `
      <div class="ency-view">
        <div class="section-head">
          <p class="section-kicker">MINECRAFT JAVA 26.3 • RECIPE SYSTEM</p>
          <h1 class="section-title">CRAFTING &amp; RECIPE EXPLORER</h1>
          <p class="section-desc">
            Direct log/stem recipes are separated from stripped-block recipes, furnace smelting, non-crafting mechanics, and downstream plank recipes.
          </p>
        </div>
        <div class="filter-tabs" id="recipe-group-tabs">
          ${groups.map((g, i) => `<button type="button" class="ency-nav-btn ${i === 0 ? 'is-active' : ''}" data-rgroup="${g.key}">${g.label}</button>`).join('')}
        </div>
        <div id="recipe-explorer-body"></div>
      </div>
    `;

    const renderGroup = (key) => {
      const body = document.getElementById('recipe-explorer-body');
      if (key === 'shared_recipe') {
        const list = this.recipesData.shared_recipes || [];
        body.innerHTML = `<div class="recipe-grid">${list
          .map(
            (r) => `
          <button type="button" class="recipe-card" data-open-shared="${r.id}">
            <p class="recipe-output">${formatIdLabel(r.output)} ×${r.quantity}</p>
            <div class="recipe-meta">${r.direct_from_log ? 'Direct from Log/Stem' : 'Requires Stripped Block'}</div>
          </button>`
          )
          .join('')}</div>`;
        body.querySelectorAll('[data-open-shared]').forEach((b) => {
          b.addEventListener('click', () => {
            this.sound.playClick();
            const rec = list.find((x) => x.id === b.dataset.openShared);
            if (rec) this.recipeModal.open(rec);
          });
        });
        return;
      }

      if (key === 'downstream') {
        body.innerHTML = `<div class="recipe-grid">${this.families
          .map(
            (f) => `
          <div class="panel-box">
            <h3 class="panel-heading">${f.name} Planks Downstream</h3>
            <div class="recipe-meta">${[...(f.downstream_from_planks?.wood_set_items || []), ...(f.downstream_from_planks?.vehicles || [])].map(formatIdLabel).join(', ')}</div>
          </div>`
          )
          .join('')}</div>`;
        return;
      }

      const filtered = (this.recipesData.items || []).filter((r) => r.recipe_group === key);
      body.innerHTML = `<div class="recipe-grid">${filtered
        .map(
          (r) => `
        <button type="button" class="recipe-card" data-open-rec="${r.recipe_id}">
          <p class="recipe-output">${formatIdLabel(r.output)} ×${r.quantity}</p>
          <div class="recipe-meta">${r.family_name} • ${r.available === false ? 'Unavailable (Nether Stem)' : r.method || 'crafting'}</div>
        </button>`
        )
        .join('')}</div>`;
      body.querySelectorAll('[data-open-rec]').forEach((b) => {
        b.addEventListener('click', () => {
          this.sound.playClick();
          const rec = filtered.find((x) => x.recipe_id === b.dataset.openRec);
          if (rec) this.recipeModal.open(rec);
        });
      });
    };

    renderGroup('direct_crafting');
    this.outlet.querySelectorAll('[data-rgroup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this.outlet.querySelectorAll('[data-rgroup]').forEach((x) => x.classList.remove('is-active'));
        btn.classList.add('is-active');
        renderGroup(btn.dataset.rgroup);
      });
    });
  }

  async _renderBiomes() {
    this._renderBreadcrumbs([
      { label: 'HOME', action: () => this.navigate('index') },
      { label: 'BIOMES & DIMENSIONS' },
    ]);
    if (!this.biomes.length) this.biomes = await this.api.getBiomes();
    this.outlet.innerHTML = `
      <div class="ency-view">
        <div class="section-head">
          <p class="section-kicker">WORLD GENERATION • JAVA 26.3</p>
          <h1 class="section-title">BIOMES &amp; DIMENSIONS</h1>
          <p class="section-desc">Verified Overworld and Nether biomes where each wood and stem family generates naturally.</p>
        </div>
        <div class="recipe-grid">
          ${this.biomes
            .map(
              (b) => `
            <div class="panel-box">
              <span class="tag-pill ${b.dimension === 'nether' ? 'tag-pill--nether' : 'tag-pill--overworld'}">${b.dimension}</span>
              <h3 class="family-card-name" style="margin-top:10px;">${formatIdLabel(b.biome_id)}</h3>
              <p class="recipe-meta">Families: ${b.families.map(formatIdLabel).join(', ')}</p>
              <p class="recipe-meta" style="margin-top:6px;">Context: ${b.generation_contexts.map(formatIdLabel).join(', ')}</p>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  async _renderMechanics() {
    this._renderBreadcrumbs([
      { label: 'HOME', action: () => this.navigate('index') },
      { label: 'SPECIAL MECHANICS' },
    ]);
    if (!this.mechanicsData) this.mechanicsData = await this.api.getMechanics();
    this.outlet.innerHTML = `
      <div class="ency-view">
        <div class="section-head">
          <p class="section-kicker">NON-CRAFTING INTERACTIONS</p>
          <h1 class="section-title">SPECIAL MECHANICS</h1>
          <p class="section-desc">Block interactions and world mechanics verified in Minecraft Java Edition 26.3.</p>
        </div>
        <div class="panel-box" style="margin-bottom:20px;">
          <h2 class="panel-heading">Core Rules</h2>
          ${(this.mechanicsData.notes || []).map((n) => `<p class="recipe-meta" style="margin:6px 0;">• ${n}</p>`).join('')}
        </div>
        <div class="recipe-grid">
          ${(this.mechanicsData.items || [])
            .map(
              (m) => `
            <div class="panel-box">
              <span class="tag-pill tag-pill--overworld">${m.family_name}</span>
              <h3 class="family-card-name" style="margin-top:10px;">${formatIdLabel(m.type)}</h3>
              <p class="recipe-meta">${m.interaction}</p>
              <p class="recipe-meta" style="color:#7ef05c;margin-top:6px;">${m.result}</p>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  async _renderSearch() {
    this._renderBreadcrumbs([
      { label: 'HOME', action: () => this.navigate('index') },
      { label: 'SEARCH' },
    ]);
    this.outlet.innerHTML = `
      <div class="ency-view">
        <div class="section-head">
          <p class="section-kicker">DATABASE QUERY</p>
          <h1 class="section-title">SEARCH &amp; FILTERS</h1>
          <p class="section-desc">Search across all 12 wood families, 60 block variants, Minecraft IDs, biomes, dimensions, and recipes.</p>
        </div>
        <div class="search-bar-row">
          <input id="search-q" type="search" class="search-input" placeholder="Search Oak, stripped_cherry_log, nether..." />
          <select id="filter-dim" class="filter-select">
            <option value="">All Dimensions</option>
            <option value="overworld">Overworld</option>
            <option value="nether">Nether</option>
          </select>
          <select id="filter-stripped" class="filter-select">
            <option value="">All States</option>
            <option value="false">Unstripped</option>
            <option value="true">Stripped</option>
          </select>
          <select id="filter-fuel" class="filter-select">
            <option value="">Any Fuel</option>
            <option value="true">Fuel Eligible</option>
            <option value="false">Non-Fuel</option>
          </select>
        </div>
        <div id="search-results" class="recipe-grid"></div>
      </div>
    `;

    const runSearch = async () => {
      const q = document.getElementById('search-q')?.value || '';
      const dimension = document.getElementById('filter-dim')?.value || '';
      const stripped = document.getElementById('filter-stripped')?.value || '';
      const fuel = document.getElementById('filter-fuel')?.value || '';
      const res = await this.api.search({ q, dimension, stripped, fuel });
      const box = document.getElementById('search-results');
      if (!res.variants.length) {
        box.innerHTML = `<p class="section-desc">No matching blocks found.</p>`;
        return;
      }
      box.innerHTML = res.variants
        .map(
          (v) => `
        <button type="button" class="recipe-card" data-jump-family="${v.family_id}">
          <p class="recipe-output">${v.display_name}</p>
          <div class="recipe-meta" style="color:#52e5ff;">${v.block_id}</div>
          <div class="recipe-meta" style="margin-top:6px;">${v.family_name} • ${v.dimension} • ${v.fuel_usable ? 'Fuel: 1.5 items' : 'Non-fuel'}</div>
        </button>`
        )
        .join('');
      box.querySelectorAll('[data-jump-family]').forEach((b) => {
        b.addEventListener('click', () => {
          this.sound.playSelect();
          this.navigate('detail', b.dataset.jumpFamily);
        });
      });
    };

    ['search-q', 'filter-dim', 'filter-stripped', 'filter-fuel'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', runSearch);
      document.getElementById(id)?.addEventListener('change', runSearch);
    });
    await runSearch();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new EncyclopediaApp();
});
