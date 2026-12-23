import { createRng } from "../rng";

// Reuse each stand of wild grain or rock face as a single SVG symbol.
// Its leaves, facets and flowers are grouped into a few color layers.
function meadow(n: number) {
  const { sample } = createRng(n + 2481);
  let clay = "",
    soil = "",
    stems = "",
    gold = "",
    flowers = "",
    glints = "";
  const tufts = 3 + (n % 4);
  for (let k = 0; k < tufts; k++) {
    // Scatter roots across the diamond. The crowns grow up toward the sun.
    const u = sample() * 2 - 1,
      v = sample() * 2 - 1;
    const x = Math.round((u + v) * 32);
    const y = Math.round((u - v) * 16);
    if (k === 1 || sample() > 0.78) {
      clay += `M${x - 14} ${y}q5-7 13-7l10 3 6 6-8 1-8 4-10-2Z`;
      soil += `M${x - 7} ${y}l7-3 7 3-10 3Z`;
    }
    const count = Math.floor(2 + sample() * 6);
    for (let j = 0; j < count; j++) {
      const left = x + Math.round(sample() * 19 - 9),
        top = y + Math.round(sample() * 11 - 5);
      const h = Math.round(6 + sample() * 10);
      stems += `M${left} ${top}l-5-${h - 2} 6 ${h - 6} 4-6-3 10Z`;
      gold += `M${left} ${top - 2}l-4-${h} 4 3 2 ${h - 4}Z`;
      if (sample() > 0.67) glints += `M${left - 4} ${top - h - 3}l2-4 3 7-3 2Z`;
    }
    if (sample() > 0.55) {
      flowers += `M${x + 11} ${y}l3-4 4 2-1 5-5 1ZM${x + 2} ${y + 4}l4-2 2 4-5 2Z`;
      glints += `M${x + 8} ${y + 6}l3-2 2 4-4 1Z`;
    }
  }
  return [
    ["#bc9558", clay],
    ["#9c7248", soil],
    ["#757f33", stems],
    ["#ffcc59", gold],
    ["#df653a", flowers],
    ["#fff1a0", glints],
  ];
}

function stone(n: number, ridge: boolean) {
  const { sample } = createRng(n + 625);
  let shade = "",
    dark = "",
    slope = "",
    sun = "",
    pale = "",
    vein = "",
    glint = "";
  const count = ridge ? 3 : 2 + Math.floor(sample() * 3);
  const dominant = Math.floor(sample() * count);
  for (let k = 0; k < count; k++) {
    const main = k === dominant;
    const x = Math.round((k - (count - 1) / 2) * (ridge ? 39 : 28) + sample() * 14 - 7);
    const w = Math.round((ridge ? 31 : 16) + (main ? 10 : 0) + sample() * 8);
    const y = Math.round(Math.min(9, 43 - Math.abs(x) * 0.5 - w * 0.6) - sample() * 9);
    const h = Math.round((ridge ? (main ? 70 : 25) : main ? 21 : 8) + sample() * (ridge ? 46 : 17));
    const dx = Math.round((sample() - 0.54) * w);
    const cap = Math.round(2 + sample() * w * 0.54);
    const point = (u: number, v: number) => Math.round(x + u) + " " + Math.round(y + v);
    const foot = point(-w, 1),
      left = point(-w * 0.68, -h * 0.5),
      peak = point(dx, -h),
      high = point(dx + cap, -h * 0.91),
      right = point(w * 0.7, -h * 0.47),
      toe = point(w, 2),
      base = point(0, w * 0.35),
      spine = point(dx - cap * 0.22, -h * 0.63);
    shade += `M${foot}L${point(w * 0.1, -w * 0.31)} ${point(w * 1.14, 2)} ${point(8, w * 0.49)} ${point(-w * 0.62, w * 0.33)}Z`;
    dark += `M${foot}L${left} ${peak} ${high} ${right} ${toe} ${base} ${point(-w * 0.52, w * 0.2)}Z`;
    slope += `M${high}L${right} ${point(w * 0.89, 0)} ${point(w * 0.47, -h * 0.19)} ${point(w * 0.32, -h * 0.11)} ${spine}Z`;
    sun += `M${foot}L${left} ${peak} ${spine} ${point(dx + 0.18 * w, -h * 0.37)} ${point(-w * 0.2, -h * 0.16)} ${point(-w * 0.24, w * 0.19)}Z`;
    pale += `M${left}L${peak} ${high} ${spine} ${point(-w * 0.4, -h * 0.61)}Z`;
    if (!ridge) {
      vein += `M${point(dx - 5, -h * 0.79)}l5-3 7 5-3 4-3-3-6 2ZM${point(-w * 0.51, -h * 0.3)}l5-5 7 3-4 6-7-1Z`;
      glint += `M${point(dx - 4, -h * 0.87)}l4-2 3 3-4 2Z`;
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.round(sample() * 99 - 49),
      y = Math.round(15 + sample() * 9 - Math.abs(x) * 0.32);
    const r = Math.round(3 + sample() * 6);
    dark += `M${x - r} ${y}l${r} -${r} ${r} ${r} -${r} 3Z`;
    pale += `M${x - r} ${y}l${r} -${r} 3 4Z`;
  }
  return [
    ["#576549", shade],
    ["#414e53", dark],
    ["#626d70", slope],
    ["#919893", sun],
    ["var(--stone-light,#d3c9b0)", pale],
    ["#d97837", vein],
    ["#ffe69a", glint],
  ].filter(([, d]) => d);
}

function woodland(n: number) {
  const { sample } = createRng(183 + n * 179);
  const count = n % 4 === 0 ? 2 : n % 4 === 1 ? 4 : 3;
  const slender = sample();
  const trees = Array.from({ length: count }, (_, i) => {
    const x = Math.round(((i - (count - 1) / 2) * 112) / count + sample() * 20 - 10);
    const y = Math.round((sample() - 0.46) * (45 - Math.abs(x) * 0.54));
    const scale = (0.57 + sample() * 0.69).toFixed(2);
    return { y, href: sample() < slender ? "fir" : "tree", at: `translate(${x} ${y}) scale(${scale})` };
  });
  return trees.sort((a, b) => a.y - b.y);
}

export const terrainArt = Array.from({ length: 8 }, (_, n) => ({
  n,
  grove: woodland(n),
  loam: meadow(n),
  ore: stone(n, false),
  ridge: stone(n, true),
}));
