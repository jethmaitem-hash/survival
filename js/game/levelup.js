'use strict';
// =====================================================================
// LEVEL-UP CHOICES — rolls 3 options (stat upgrades with rarity, new
// armory weapons, weapon levels, weapon evolutions) and applies them.
// =====================================================================
Object.assign(Game.prototype, {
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
      for (const id of Save.data.unlockedWeapons) {
        if (p.armory.some((w) => w.id === id || WEAPONS[w.id].base === id)) continue;
        const ref = Save.data.refine[id] || 'common';
        let r = this.rollUpRarity(minR);
        if (RARITY_ORDER.indexOf(r) < RARITY_ORDER.indexOf(ref)) r = ref;
        pool.push({ w: p.armory.length === 0 && this.player.level <= 3 ? 30 : 9, c: { type: 'weapon', id, rarity: r } });
      }
    }
    // weapon level-ups
    for (const w of p.armory) if (w.level < MAX_WEAPON_LEVEL) pool.push({ w: 10, c: { type: 'wlevel', w } });
    // stat upgrades
    for (const id in UPGRADES) {
      const U = UPGRADES[id], have = p.upgrades[id] || 0;
      if (have >= U.max) continue;
      // bias toward evolution recipes of owned weapons
      const recipe = p.armory.some((w) => WEAPONS[w.id].evo && WEAPONS[w.id].evo.need === id && w.level >= 5);
      pool.push({ w: recipe ? 14 : 6, c: { type: 'up', id, rarity: this.rollUpRarity(minR) } });
    }
    while (out.length < 3 && pool.length) {
      const i = weightedPick(pool.map((_, j) => j), (j) => pool[j].w);
      const c = pool.splice(i, 1)[0].c;
      const key = c.type + (c.id || (c.w && c.w.id));
      if (used.has(key)) continue;
      used.add(key); out.push(c);
    }
    while (out.length < 3) out.push(out.some((c) => c.type === 'heal') ? { type: 'coins', amount: 25 + this.wave * 10 } : { type: 'heal' });
    return out.slice(0, Math.max(3, out.length));
  },
  choiceInfo(c) {
    const p = this.player;
    switch (c.type) {
      case 'up': { const U = UPGRADES[c.id], have = p.upgrades[c.id] || 0; return { title: U.name, desc: upgradeText(c.id, c.rarity), icon: U.icon, color: RARITY[c.rarity].color, rarity: c.rarity, tag: U.cat, lvl: `${have} → ${have + 1} / ${U.max}` }; }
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
        const U = UPGRADES[c.id], v = upgradeValue(c.id, c.rarity);
        p.upgrades[c.id] = (p.upgrades[c.id] || 0) + 1;
        p.runMods[U.stat] = (p.runMods[U.stat] || 0) + v;
        if (U.extra) for (const k in U.extra) p.runMods[k] = (p.runMods[k] || 0) + U.extra[k] * UP_RARITY_MULT[c.rarity];
        this.recomputeStats();
        if (U.heal) this.healPlayer(p.stats.maxHp * 0.15, true);
        if (c.id === 'shield') p.shield = Math.max(p.shield, p.stats.maxShield);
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
