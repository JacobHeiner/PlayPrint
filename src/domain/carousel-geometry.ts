// Some existing rails snap to their first cover two pixels inside the padding.
export const carouselEdgePx = 3;

export function wheelDestination(left: number, width: number, scrollWidth: number, event: {
  deltaX: number; deltaY: number; deltaMode: number; ctrlKey?: boolean; shiftKey?: boolean;
}) {
  const max = Math.max(0, scrollWidth - width);
  if (event.deltaX || !event.deltaY || event.ctrlKey || event.shiftKey || max <= 2) return null;
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1);
  if (!Number.isFinite(delta) || (delta < 0 ? left <= carouselEdgePx : left >= max - carouselEdgePx)) return null;
  return Math.max(0,Math.min(max,left + delta));
}

export function carouselDragDirection(dx: number, dy: number) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= 8) return 'wait';
  return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
}
