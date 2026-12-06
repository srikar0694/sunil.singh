// Generates soft, layered landscape art as an SVG data URI. Used only when a
// tile has no photo yet, so the layout reads like a real gallery.

const TONES = {
  forest: ['#0f1a14', '#1f3a2a', '#3f6b4b', '#9cb88a', '#e9e2c7'],
  sea: ['#07141c', '#123247', '#2c6a86', '#8cc2cf', '#eef1e6'],
  dawn: ['#1a1016', '#4a2230', '#a8493f', '#e8a15f', '#f6e2bd'],
  dune: ['#1d140c', '#4a2f17', '#a0652e', '#ddb072', '#f5e6c8'],
  turf: ['#0d1610', '#1c3b24', '#3e7a3c', '#b3c978', '#f1edd4'],
  ember: ['#140c0a', '#3b1a12', '#8f3a1f', '#e07a3c', '#f7d9b0'],
  spice: ['#160d08', '#45200f', '#9a4a1b', '#d99a3e', '#f4e1b8'],
  steel: ['#0b0e12', '#1f2731', '#45566a', '#9aa9b8', '#e6e9ec'],
};

const rng = (seed) => {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
};

const ridge = (r, w, h, base, amp, steps) => {
  let d = `M0 ${h} L0 ${base}`;
  for (let i = 1; i <= steps; i++) {
    const x = (w / steps) * i;
    const y = base - r() * amp + amp / 2;
    const cx = x - w / steps / 2;
    d += ` Q${cx.toFixed(1)} ${(y - r() * amp * 0.6).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d} L${w} ${h} Z`;
};

const cache = new Map();

export const placeholderArt = (seed, tone = 'dune', ratio = 1.5) => {
  const key = `${seed}|${tone}|${ratio}`;
  if (cache.has(key)) return cache.get(key);
  const c = TONES[tone] || TONES.dune;
  const r = rng(key);
  const w = 1200;
  const h = Math.round(w / ratio);
  const sunX = 200 + r() * 800;
  const sunY = h * (0.2 + r() * 0.25);
  const layers = [0, 1, 2, 3]
    .map((i) => {
      const base = h * (0.45 + i * 0.14);
      return `<path d="${ridge(r, w, h, base, h * (0.22 - i * 0.04), 5 + i * 2)}" fill="${c[3 - i] || c[0]}" opacity="${0.55 + i * 0.15}"/>`;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[1]}"/><stop offset=".65" stop-color="${c[3]}"/><stop offset="1" stop-color="${c[4]}"/></linearGradient>
<radialGradient id="g"><stop offset="0" stop-color="${c[4]}" stop-opacity=".95"/><stop offset="1" stop-color="${c[4]}" stop-opacity="0"/></radialGradient>
<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .18 0"/></filter></defs>
<rect width="${w}" height="${h}" fill="url(#s)"/><circle cx="${sunX}" cy="${sunY}" r="${h * 0.45}" fill="url(#g)"/><circle cx="${sunX}" cy="${sunY}" r="${h * 0.06}" fill="${c[4]}"/>
${layers}<rect width="${w}" height="${h}" filter="url(#n)"/></svg>`;
  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, uri);
  return uri;
};
