// Screen-space placement keeps labels above cars and clear of one another.
const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
export function layoutNameplates(plates, width, height, gap = 8, blockedRects = []) {
  const result = new Map(), occupied = [];
  const cars = plates.map(p => p.bounds).filter(Boolean);
  const blocked = (blockedRects || []).filter(Boolean);
  const obstacles = [...cars, ...blocked];
  const ordered = [...plates].sort((a,b) => a.bounds.top - b.bounds.top);
  for (const p of ordered) {
    const w = Math.min(p.labelWidth, width - 12), h = p.labelHeight;
    if (w <= 0 || h <= 0 || !p.bounds) continue;
    const left = Math.max(6, Math.min(width - w - 6, p.x - w / 2));
    let bottom = p.bounds.top - gap;
    let rect = { left, right: left + w, top: bottom - h, bottom };
    for (let tries = 0; tries < (plates.length + blocked.length) * 2 + 2; tries++) {
      const collision = [...obstacles, ...occupied].find(other => overlaps(rect, other));
      if (!collision) break;
      bottom = collision.top - gap;
      rect = { left, right: left + w, top: bottom - h, bottom };
    }
    if (p.bounds.top - rect.bottom > gap + 56 || rect.top < 6 || rect.bottom > height - 6 || [...obstacles, ...occupied].some(other => overlaps(rect, other))) continue;
    result.set(p.id, rect); occupied.push(rect);
  }
  return result;
}
