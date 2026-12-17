import type { EmblemLayer } from '../domain/models.js';

type Point = { x: number; y: number };
type Mode = 'move' | 'resize' | 'rotate' | 'pinch';
type Selected = { index: number; layer: EmblemLayer };
type Options = {
  coordinateTarget?: Element;
  current: () => Selected | null;
  select: (index: number | null) => void;
  change: (index: number, delta: Partial<EmblemLayer>) => void;
};

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const angle = (point: Point, center: Point) =>
  Math.atan2(point.y - center.y, point.x - center.x) * 180 / Math.PI;
const degrees = (value: number) => ((value % 360) + 360) % 360;

/** Convert a pointer gesture into a draft change in 0–100 canvas coordinates. */
export function emblemGestureDelta(mode: Mode, layer: EmblemLayer, start: Point, point: Point,
  secondStart?: Point, second?: Point): Partial<EmblemLayer> {
  const center = { x: 50 + layer.x, y: 50 + layer.y };
  if (mode === 'move') return { x: layer.x + point.x - start.x, y: layer.y + point.y - start.y };
  if (mode === 'rotate') {
    if (distance(point, center) < 0.75) return {};
    return { rotation: degrees(layer.rotation + angle(point, center) - angle(start, center)) };
  }
  const pinching = mode === 'pinch' && secondStart && second;
  const before = pinching ? distance(start, secondStart) : distance(start, center);
  const after = pinching ? distance(point, second) : distance(point, center);
  return before < 0.75 ? {} : { scale: layer.scale * after / before };
}

export function attachEmblemGestures(root: HTMLElement, opts: Options) {
  const pointers = new Map<number, { point: Point; isTouch: boolean }>();
  let gesture: { selected: Selected; mode: Mode; starts: Point[]; moved: boolean } | undefined;
  let viewport: DOMRect;
  const oldTouchAction = root.style.touchAction;
  root.style.touchAction = 'none';

  const position = (e: PointerEvent): Point => ({
    x: 100 * (e.clientX - viewport.left) / viewport.width,
    y: 100 * (e.clientY - viewport.top) / viewport.height,
  });

  function arm(mode: Mode) {
    const selected = opts.current();
    gesture = selected ? {
      selected: { index: selected.index, layer: { ...selected.layer } },
      mode, starts: [...pointers.values()].map(item => item.point), moved: false,
    } : undefined;
  }

  function down(event: PointerEvent) {
    if (event.button !== 0 || pointers.size >= 2 || pointers.has(event.pointerId)) return;
    const isTouch = event.pointerType === 'touch';
    if (pointers.size && (!isTouch || ![...pointers.values()][0]?.isTouch)) return;
    if (!pointers.size) {
      viewport = (opts.coordinateTarget ?? root).getBoundingClientRect();
      if (!viewport.width || !viewport.height) return;
      const target = event.target as Element | null;
      const handle = target?.closest('[data-emblem-handle]')?.getAttribute('data-emblem-handle');
      const hit = target?.closest('[data-emblem-hit]')?.getAttribute('data-emblem-hit');
      if (handle !== 'resize' && handle !== 'rotate') {
        if (hit == null) opts.select(null);
        else if (!opts.current()) opts.select(Number(hit));
      }
      pointers.set(event.pointerId, { point: position(event), isTouch });
      arm(handle === 'rotate' || handle === 'resize' ? handle : 'move');
    } else {
      pointers.set(event.pointerId, { point: position(event), isTouch });
      arm('pinch');
    }
    // Keep events on the inert editing surface even when a finger leaves it.
    root.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function move(event: PointerEvent) {
    const record = pointers.get(event.pointerId);
    if (!record) return;
    record.point = position(event);
    if (!gesture || opts.current()?.index !== gesture.selected.index) return;
    const [first, second] = [...pointers.values()];
    const [start, secondStart] = gesture.starts;
    if (!gesture.moved && gesture.mode !== 'pinch' && distance(first.point, start) < 0.8) return;
    gesture.moved = true;
    const delta = emblemGestureDelta(gesture.mode, gesture.selected.layer, start, first.point, secondStart, second?.point);
    if (Object.keys(delta).length) opts.change(gesture.selected.index, delta);
    event.preventDefault();
  }

  function end(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    // Do not drag with the remaining finger after a pinch. Lifting it resets
    // the interaction. This also avoids jumps or stale edits on cancellation.
    gesture = undefined;
  }

  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  root.addEventListener('lostpointercapture', end);
  return () => {
    root.removeEventListener('pointerdown', down);
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerup', end);
    root.removeEventListener('pointercancel', end);
    root.removeEventListener('lostpointercapture', end);
    for (const id of pointers.keys()) if (root.hasPointerCapture(id)) root.releasePointerCapture(id);
    pointers.clear();
    root.style.touchAction = oldTouchAction;
  };
}
