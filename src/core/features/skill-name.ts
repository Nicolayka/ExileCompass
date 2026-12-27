import type { SkillPixels } from './skill-icon-scan';

/** Locate the turquoise title independently of tooltip position and width. */
export function skillNameRegion(image: SkillPixels) {
  const { width, height, data } = image;
  const mask = new Uint8Array(width * height);
  for (let pixel = 0; pixel < mask.length; pixel++) {
    const i = pixel * 4;
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    mask[pixel] = Number(g > 85 && b > 75 && g > r * 1.25 && b > r * 1.2 && Math.abs(g - b) < 65);
  }
  // Remove large cyan artwork such as the mana globe before grouping title glyphs.
  const glyphs = new Uint8Array(mask.length);
  for (let seed = 0; seed < mask.length; seed++) {
    if (!mask[seed]) continue;
    const component = [seed]; mask[seed] = 0;
    let left = seed % width, right = left, top = Math.floor(seed / width), bottom = top;
    for (let cursor = 0; cursor < component.length; cursor++) {
      const pixel = component[cursor]!, x = pixel % width, y = Math.floor(pixel / width);
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const next = ny * width + nx;
        if (mask[next]) { mask[next] = 0; component.push(next); }
      }
    }
    if (component.length >= 2 && right - left < 45 && bottom - top < 45) {
      for (const pixel of component) glyphs[pixel] = 1;
    }
  }
  const rows: { y: number; left: number; right: number; count: number }[] = [];
  for (let y = 0; y < height; y++) {
    let left = width, right = 0, count = 0;
    for (let x = 0; x < width; x++) {
      if (glyphs[y * width + x]) { left = Math.min(left, x); right = x; count++; }
    }
    if (count >= 5) rows.push({ y, left, right, count });
  }
  const bands: typeof rows[] = [];
  for (const row of rows) {
    const band = bands[bands.length - 1];
    if (band && row.y - band[band.length - 1]!.y <= 2) band.push(row);
    else bands.push([row]);
  }
  const candidates = bands.flatMap(band => {
    const top = band[0]!.y, bottom = band[band.length - 1]!.y;
    const left = Math.min(...band.map(row => row.left)), right = Math.max(...band.map(row => row.right));
    const h = bottom - top + 1, w = right - left + 1;
    if (h < 7 || h > 45 || w < h * 2 || w > width * .75) return [];
    let dark = 0;
    for (let x = left; x <= right; x++) {
      const i = (Math.max(0, top - 4) * width + x) * 4;
      if (Math.max(data[i]!, data[i + 1]!, data[i + 2]!) < 85) dark++;
    }
    if (dark / w < .8) return [];
    return [{ x: Math.max(0, left - 4), y: Math.max(0, top - 4),
      width: Math.min(width, right + 5) - Math.max(0, left - 4),
      height: Math.min(height, bottom + 5) - Math.max(0, top - 4) }];
  });
  return candidates.length === 1 ? candidates[0]! : null;
}
