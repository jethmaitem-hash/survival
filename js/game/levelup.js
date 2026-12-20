'use strict';
// =====================================================================
// LEVEL-UP CHOICES — rolls 3 options (stat upgrades with rarity, new
// armory weapons, weapon levels, weapon evolutions) and applies them.
// =====================================================================
// How strongly each archetype is drawn to an upgrade (1 = neutral)
const ARCH_UPGRADE_BIAS = {
  warrior: { maxhp: 1.8, armor: 1.8, regen: 1.5, lifesteal: 1.5, dmg: 1.4, critdmg: 1.2, resist: 1.3, shield: 1.2, crit: 0.7, cdr: 0.8 },
  archer: { atkspd: 1.8, crit: 1.5, critdmg: 1.2, proj: 1.6, pierce: 1.6, range: 1.5, speed: 1.3, armor: 0.7, regen: 0.8 },
  mage: { cdr: 1.8, ultcharge: 1.6, dmg: 1.3, explrad: 1.4, expldmg: 1.4, burn: 1.4, freeze: 1.4, shield: 1.3, armor: 0.7, lifesteal: 0.7 },
  assassin: { crit: 1.8, critdmg: 1.8, dodge: 1.6, speed: 1.4, dashcd: 1.6, dashdist: 1.3, poison: 1.5, lifesteal: 1.2, armor: 0.6, regen: 0.8 },
};
// Upgrades that may keep stacking past their cap at half strength ("Limit Break")
// (diminishing: each extra rank is weaker than the last; attack speed and armor never break their caps)
const LIMIT_BREAK = new Set(['dmg', 'critdmg', 'maxhp', 'regen', 'expldmg', 'xp', 'gold']);
function limitBreakMult(beyond) { return 0.5 / (1 + beyond * 0.25); }
// In-run ability upgrades (5 ranks each)
const ABILITY_UPS = {
  abil: { max: 5, mods: { abilityDmg: 0.2, abilityCdr: 0.06, abilityArea: 0.08 }, text: '+20% ability damage · -6% cooldown · +8% area' },
  ultup: { max: 5, mods: { ultDmg: 0.25, ultCharge: 0.15, ultArea: 0.1 }, text: '+25% ultimate damage · +15% charge rate · +10% area' },
};
const ABILITY_BIAS = { warrior: 1, archer: 1, mage: 1.5, assassin: 1.2 };
const PROJ_KINDS = new Set(['bullet', 'shotgun', 'rocket', 'grenade', 'meteor', 'laser']);
Object.assign(Game.prototype, {
  // can this upgrade do anything for the current build?
  upgradeUseful(id) {
    const p = this.player, atkProj = p.attack.kind === 'proj', ws = p.armory.map((w) => WEAPONS[w.id]);
    const pool = ws; // only weapons you actually hold count
    switch (id) {
      case 'proj': return atkProj || pool.some((D) => PROJ_KINDS.has(D.kind) || D.kind === 'orbit');
      case 'pierce': return atkProj || pool.some((D) => D.kind === 'bullet' || D.kind === 'shotgun');
      case 'expldmg': case 'explrad': return pool.some((D) => D.explode);
      default: return true;
    }
  },
  rollUpRarity(minR) {
    const luck = this.player.stats.rareDrop;
    const w = { common: 62, rare: 26 + luck * 20, epic: 9 + luck * 10, legendary: 2.5 + luck * 4 };
    const ids = RARITY_ORDER.slice(RARITY_ORDER.indexOf(minR || 'common'));
    return weightedPick(ids, (r) => w[r]);
  },
  rollChoices(kind) {
    const p = this.player, out = [], used = new Set();
    const minR = kind === 'legend' ? 'legendary' : kind === 'chest' ? 'rare' : 'common';
    // weapon evolutions are always offered when ready
    for (const w of p.armory) if (!w.evolved && this.canEvolveWeapon(w)) { out.push({ type: 'wevo', w }); used.add('evo' + w.id); }
    const pool = [];
    // new armory weapons (max 4)
    if (p.armory.length < 4 && kind !== 'legend') {
      for (const id of weaponsForArch(p.cls.arch)) {
        if (!Save.data.unlockedWeapons.includes(id)) continue;
        if (p.armory.some((w) => w.id === id || WEAPONS[w.id].base === id)) continue;
        const ref = Save.data.refine[id] || 'common';
        let r = this.rollUpRarity(minR);
        if (RARITY_ORDER.indexOf(r) < RARITY_ORDER.indexOf(ref)) r = ref;
        pool.push({ w: p.armory.length === 0 && this.player.level <= 3 ? 30 : 9, c: { type: 'weapon', id, rarity: r } });
      }
    }
    // weapon level-ups
    for (const w of p.armory) if (w.level < MAX_WEAPON_LEVEL) pool.push({ w: 10, c: { type: 'wlevel', w } });
    // ability / ultimate mastery (follows whatever abilities your current class has)
    if (kind !== 'legend') for (const k in ABILITY_UPS) {
      const have = (p.abilUps && p.abilUps[k]) || 0;
      if (have < ABILITY_UPS[k].max) pool.push({ w: 7 * (ABILITY_BIAS[p.cls.arch] || 1), c: { type: k, rarity: 'epic' } });
    }
    // stat upgrades
    for (const id in UPGRADES) {
      const U = UPGRADES[id], have = p.upgrades[id] || 0;
      if (!this.upgradeUseful(id)) continue;
      const bias = (ARCH_UPGRADE_BIAS[p.cls.arch] || {})[id] || 1;
      if (have >= U.max) { if (LIMIT_BREAK.has(id)) pool.push({ w: 3 * bias, c: { type: 'up', id, rarity: this.rollUpRarity(minR), lb: true } }); continue; }
      // bias toward evolution recipes of owned weapons
      const recipe = p.armory.some((w) => WEAPONS[w.id].evo && WEAPONS[w.id].evo.need === id && w.level >= 5);
      pool.push({ w: (recipe ? 14 : 6) * bias, c: { type: 'up', id, rarity: this.rollUpRarity(minR) } });
    }
    while (out.length < 3 && pool.length) {
      const i = weightedPick(pool.map((_, j) => j), (j) => pool[j].w);
      const c = pool.splice(i, 1)[0].c;
      const key = c.type + (c.id || (c.w && c.w.id) || '');
      if (used.has(key)) continue;
      used.add(key); out.push(c);
    }
    while (out.length < 3) out.push(out.some((c) => c.type === 'heal') ? { type: 'coins', amount: 25 + this.wave * 10 } : { type: 'heal' });
    return out.slice(0, Math.max(3, out.length));
  },
  choiceInfo(c) {
    const p = this.player;
    switch (c.type) {
      case 'up': {
        const U = UPGRADES[c.id], have = p.upgrades[c.id] || 0;
        if (c.lb) { const v = upgradeValue(c.id, c.rarity) * limitBreakMult(have - U.max); return { title: 'Limit Break: ' + U.name, desc: U.fmt === 'pct' ? `${U.label} +${Math.round(v * 100)}% (no cap)` : `${U.label} +${+v.toFixed(2)} (no cap)`, icon: U.icon, color: RARITY[c.rarity].color, rarity: c.rarity, tag: 'Limit Break', lvl: `+${have - U.max + 1} beyond max` }; }
        return { title: U.name, desc: upgradeText(c.id, c.rarity), icon: U.icon, color: RARITY[c.rarity].color, rarity: c.rarity, tag: U.cat, lvl: `${have} → ${have + 1} / ${U.max}` };
      }
      case 'abil': case 'ultup': {
        const Ab = ABILITIES[c.type === 'abil' ? p.cls.active : p.cls.ult], have = (p.abilUps && p.abilUps[c.type]) || 0;
        return { title: `${Ab.name} Mastery`, desc: ABILITY_UPS[c.type].text, icon: c.type === 'abil' ? 'ability' : 'ult', color: Ab.color, rarity: 'epic', tag: c.type === 'abil' ? 'Ability Upgrade' : 'Ultimate Upgrade', lvl: `${have} → ${have + 1} / ${ABILITY_UPS[c.type].max}` };
      }
      case 'weapon': { const W = WEAPONS[c.id]; return { title: W.name, desc: W.desc, icon: 'w:' + c.id, color: RARITY[c.rarity].color, rarity: c.rarity, tag: 'New Weapon', lvl: 'NEW' }; }
      case 'wlevel': { const W = WEAPONS[c.w.id]; return { title: W.name, desc: WEAPON_LEVELS[c.w.level + 1].t, icon: 'w:' + c.w.id, color: RARITY[c.w.rarity].color, rarity: c.w.rarity, tag: 'Weapon Upgrade', lvl: `Lv ${c.w.level} → ${c.w.level + 1}` }; }
      case 'wevo': { const into = WEAPONS[WEAPONS[c.w.id].evo.into]; return { title: into.name, desc: 'EVOLUTION! ' + into.desc, icon: 'w:' + into.id, color: '#ff9a20', rarity: 'legendary', tag: 'Weapon Evolution', lvl: 'EVOLVE', evo: true }; }
      case 'heal': return { title: 'Second Wind', desc: 'Restore 40% of your HP', icon: 'heal', color: '#ff6080', rarity: 'common', tag: 'Recovery', lvl: '' };
      case 'coins': return { title: 'Treasure', desc: `+${c.amount} coins`, icon: 'gold', color: '#ffd84a', rarity: 'common', tag: 'Loot', lvl: '' };
    }
    return { title: '?', desc: '', icon: 'star', color: '#fff', rarity: 'common' };
  },
  applyChoice(c) {
    const p = this.player;
    switch (c.type) {
      case 'up': {
        const U = UPGRADES[c.id], v = upgradeValue(c.id, c.rarity) * (c.lb ? limitBreakMult((p.upgrades[c.id] || 0) - U.max) : 1);
        p.upgrades[c.id] = (p.upgrades[c.id] || 0) + 1;
        p.runMods[U.stat] = (p.runMods[U.stat] || 0) + v;
        if (U.extra) for (const k in U.extra) p.runMods[k] = (p.runMods[k] || 0) + U.extra[k] * UP_RARITY_MULT[c.rarity];
        this.recomputeStats();
        if (U.heal) this.healPlayer(p.stats.maxHp * 0.15, true);
        if (c.id === 'shield') p.shield = Math.max(p.shield, p.stats.maxShield);
        break;
      }
      case 'abil': case 'ultup': {
        p.abilUps = p.abilUps || {}; p.abilUps[c.type] = (p.abilUps[c.type] || 0) + 1;
        for (const [k, v] of Object.entries(ABILITY_UPS[c.type].mods)) p.runMods[k] = (p.runMods[k] || 0) + v;
        this.recomputeStats();
        if (c.type === 'abil') p.abilityCd = 0; else p.ult = Math.min(100, p.ult + 15);
        break;
      }
      case 'weapon': this.addArmoryWeapon(c.id, c.rarity); break;
      case 'wlevel': c.w.level++; this.notify(`${WEAPONS[c.w.id].name} Lv ${c.w.level}`, RARITY[c.w.rarity].color, 'w:' + c.w.id); break;
      case 'wevo': this.evolveWeapon(c.w); break;
      case 'heal': this.healPlayer(p.stats.maxHp * 0.4); break;
      case 'coins': this.coins += c.amount; break;
    }
    AudioSys.play(c.type === 'wevo' ? 'evolve' : 'buy');
  },
});
