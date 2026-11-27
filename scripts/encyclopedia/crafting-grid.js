/**
 * RecipeModal
 * Expanded Minecraft-style 3x3 crafting / smelting recipe viewer.
 */
export class RecipeModal {
  constructor() {
    this.backdrop = document.getElementById('recipe-modal');
    this.titleEl = document.getElementById('recipe-modal-title');
    this.methodEl = document.getElementById('recipe-modal-method');
    this.gridEl = document.getElementById('recipe-modal-grid');
    this.outputEl = document.getElementById('recipe-modal-output');
    this.noteEl = document.getElementById('recipe-modal-note');
    this.closeBtn = document.getElementById('recipe-modal-close');

    if (!this.backdrop) return;

    this.closeBtn?.addEventListener('click', () => this.close());
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.backdrop.hidden) this.close();
    });
  }

  _shortLabel(id) {
    return (id || '')
      .replace(/^#?minecraft:/, '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  _buildSlots(recipe) {
    const slots = Array(9).fill(null);
    const id = (recipe.recipe_id || recipe.id || '').toLowerCase();
    const ings = recipe.ingredients || [];

    if (id.includes('planks')) {
      slots[4] = { label: this._shortLabel(ings[0]?.id), qty: 1 };
    } else if (id.includes('wood') || id.includes('hyphae')) {
      const lbl = this._shortLabel(ings[0]?.id);
      [0, 1, 3, 4].forEach((idx) => (slots[idx] = { label: lbl, qty: 1 }));
    } else if (id.includes('campfire')) {
      const logIng = ings[2]?.accepted_family_input_ids?.[0] || ings[2]?.id || 'Log';
      const centerIng = ings[1]?.id || 'Coal';
      [1, 3, 5].forEach((idx) => (slots[idx] = { label: 'Stick', qty: 1 }));
      slots[4] = { label: this._shortLabel(centerIng), qty: 1 };
      [6, 7, 8].forEach((idx) => (slots[idx] = { label: this._shortLabel(logIng), qty: 1 }));
    } else if (id.includes('smoker')) {
      const logIng = ings[1]?.accepted_family_input_ids?.[0] || ings[1]?.id || 'Log';
      slots[4] = { label: 'Furnace', qty: 1 };
      [1, 3, 5, 7].forEach((idx) => (slots[idx] = { label: this._shortLabel(logIng), qty: 1 }));
    } else if (id.includes('hanging_sign')) {
      const logIng = ings[1]?.id || 'Stripped Log';
      [0, 2].forEach((idx) => (slots[idx] = { label: 'Iron Chain', qty: 1 }));
      [3, 4, 5, 6, 7, 8].forEach((idx) => (slots[idx] = { label: this._shortLabel(logIng), qty: 1 }));
    } else if (id.includes('shelf')) {
      const logIng = ings[0]?.id || 'Stripped Log';
      [0, 1, 2, 6, 7, 8].forEach((idx) => (slots[idx] = { label: this._shortLabel(logIng), qty: 1 }));
    } else if (id.includes('creaking_heart')) {
      slots[1] = { label: 'Pale Oak Log', qty: 1 };
      slots[4] = { label: 'Resin Block', qty: 1 };
      slots[7] = { label: 'Pale Oak Log', qty: 1 };
    } else {
      ings.forEach((ing, i) => {
        if (i < 9) slots[i] = { label: this._shortLabel(ing.id), qty: ing.quantity };
      });
    }
    return slots;
  }

  open(recipe) {
    if (!this.backdrop || !recipe) return;

    this.titleEl.textContent = this._shortLabel(recipe.output);
    const methodLabel = recipe.method === 'smelting' ? 'Furnace Smelting' : 'Crafting Table';
    const stripTag = recipe.requires_prior_interaction ? ' • Requires Prior Axe Stripping' : '';
    this.methodEl.textContent = `${recipe.family_name ? recipe.family_name + ' • ' : ''}${methodLabel}${stripTag}`;

    this.gridEl.innerHTML = '';
    const slots = this._buildSlots(recipe);
    slots.forEach((slot) => {
      const cell = document.createElement('div');
      cell.className = `mc-slot ${slot ? 'is-filled' : ''}`;
      if (slot) {
        cell.innerHTML = `<span class="mc-slot-label">${slot.label}</span><span class="mc-slot-qty">×${slot.qty}</span>`;
      }
      this.gridEl.appendChild(cell);
    });

    this.outputEl.innerHTML = `
      <span class="mc-slot-label">${this._shortLabel(recipe.output)}</span>
      <span class="mc-slot-qty">×${recipe.quantity}</span>
    `;

    const parts = [];
    if (recipe.pattern) parts.push(`Pattern: ${recipe.pattern}.`);
    if (recipe.requires_prior_interaction) parts.push('Requires stripping the base block with an axe first.');
    if (recipe.available === false) parts.push('Not available for Nether stems (non-flammable).');
    this.noteEl.textContent = parts.join(' ');

    this.backdrop.hidden = false;
  }

  close() {
    if (this.backdrop) this.backdrop.hidden = true;
  }
}
