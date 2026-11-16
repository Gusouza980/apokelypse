/* ============ skin-sprites.js — geometria de skins con folha propia ============
 * Pokémon cuya skin no reutiliza G.SPRITE_META (p. ej. Giratina Halloween en
 * forma Origen). Misma idea que G.MEGA_SPRITE: solo afecta al compañero con la skin.
 */
G.SKIN_SPRITE = {
  487: {
    s: 2,
    sh: 1,
    hv: 0,
    vs: 0.5,
    a: {
      Idle: { w: 146, h: 100, n: 8, r: 8, ax: 73, ay: 95, d: [9, 9, 9, 9, 9, 9, 9, 9] },
      Walk: { w: 146, h: 96, n: 8, r: 8, ax: 73, ay: 91, d: [5, 5, 5, 5, 5, 5, 5, 5] },
      Attack: { w: 216, h: 126, n: 12, r: 8, ax: 108, ay: 112, d: [6, 5, 4, 3, 3, 3, 3, 4, 4, 5, 5, 8] },
      Shoot: { w: 164, h: 116, n: 11, r: 8, ax: 82, ay: 108, d: [8, 6, 4, 4, 4, 4, 4, 4, 4, 6, 8] },
      Charge: { w: 150, h: 98, n: 10, r: 8, ax: 75, ay: 92, d: [6, 6, 6, 6, 6, 6, 6, 6, 6, 6] },
      Hurt: { w: 156, h: 104, n: 2, r: 8, ax: 78, ay: 96, d: [6, 10] },
      Faint: { w: 174, h: 108, n: 6, r: 8, ax: 87, ay: 96, d: [8, 8, 8, 8, 10, 60] }
    }
  }
};