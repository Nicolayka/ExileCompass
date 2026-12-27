// Merge overlapping groups around their mean anchor, keeping the original row order.
export function rangeCenters(anchors: number[], pitch: number, height: number): number[] {
  const groups: { start: number; count: number; top: number }[] = [];
  anchors.forEach((y, index) => {
    let group = { start: index, count: 1, top: y - (index + 0.5) * pitch };
    while (groups.length && groups.at(-1)!.top > group.top) {
      const prev = groups.pop()!;
      const count = prev.count + group.count;
      group = { start: prev.start, count, top: (prev.top * prev.count + group.top * group.count) / count };
    }
    groups.push(group);
  });
  return groups.flatMap(({ start, count, top }) => {
    const offset = Math.max(0, Math.min(top, height - anchors.length * pitch));
    return Array.from({ length: count }, (_, i) => offset + (start + i + 0.5) * pitch);
  });
}

export function watchPriceRanges(panel: HTMLElement) {
  const layer = panel.closest('.stage') ?? panel;
  function place() {
    const boxes = layer.querySelectorAll<HTMLElement>('.price-range-flyout');
    if (!boxes.length) return;
    const frame = panel.getBoundingClientRect();
    const viewport = panel.querySelector('.price-panel-body')?.getBoundingClientRect();
    const details = panel.querySelector('.price-item-details')?.getBoundingClientRect();
    const top = Math.max(frame.top, viewport?.top ?? frame.top, details?.top ?? frame.top);
    const bottom = Math.max(top, Math.min(frame.bottom, viewport?.bottom ?? frame.bottom, details?.bottom ?? frame.bottom));
    const visible = Array.from(boxes).map((box, index) => {
      const row = panel.querySelector<HTMLElement>(`[data-stat-row="${box.dataset.rangeRow}"]`);
      const anchor = row?.getBoundingClientRect();
      // Keep every selected editor available while the item scrolls or reflows.
      const raw = anchor?.height ? anchor.top + anchor.height / 2 : top + (index + 1) * 36;
      const y = Math.max(top, Math.min(bottom, raw));
      box.toggleAttribute('data-offscreen', !anchor?.height || raw !== y);
      box.title = row?.querySelector('.price-property-text')?.textContent ?? row?.textContent ?? '';
      return { box, y, raw };
    }).sort((a, b) => a.raw - b.raw);
    const freeRight = window.innerWidth - frame.right;
    const side = freeRight >= 120 ? 'right' : frame.left >= 120 ? 'left' : 'inside';
    const width = Math.min(200, side === 'right' ? freeRight : side === 'left' ? frame.left : frame.width - 16);
    const link = width < 180 ? 8 : 22;
    const pitch = Math.min(36, window.innerHeight / visible.length);
    const centers = rangeCenters(visible.map(item => item.y), pitch, window.innerHeight);
    visible.forEach(({ box, y }, i) => {
      const center = centers[i]!;
      const delta = box.hasAttribute('data-offscreen') ? 0 : y - center;
      box.dataset.side = side;
      box.style.width = width + 'px';
      box.toggleAttribute('data-compact', width < 180);
      const x = side === 'right' ? frame.right - 1 : side === 'left' ? frame.left - width + 1 : frame.right - width - 8;
      box.style.left = Math.max(0, x) + 'px';
      box.style.top = center + 'px';
      box.style.setProperty('--range-offset', delta + 'px');
      box.style.setProperty('--link-length', Math.hypot(link, delta) + 'px');
      box.style.setProperty('--link-angle', Math.atan2(-delta, link) + 'rad');
      box.style.visibility = 'visible';
    });
  }
  let pending = 0;
  function refresh() {
    place();
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(place);
  }
  const resize = new ResizeObserver(place);
  resize.observe(panel);
  const changes = new MutationObserver(place);
  changes.observe(panel, { attributes: true, attributeFilter: ['style'] });
  const body = panel.querySelector('.price-panel-body');
  if (body) {
    resize.observe(body);
    changes.observe(body, { childList: true, subtree: true, characterData: true });
  }
  const editors = new MutationObserver(refresh);
  editors.observe(layer, { childList: true });
  panel.addEventListener('price-range-mounted', refresh);
  panel.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
  place();
  return () => {
    cancelAnimationFrame(pending);
    resize.disconnect();
    editors.disconnect();
    changes.disconnect();
    panel.removeEventListener('price-range-mounted', refresh);
    panel.removeEventListener('scroll', place, true);
    window.removeEventListener('resize', place);
  };
}
