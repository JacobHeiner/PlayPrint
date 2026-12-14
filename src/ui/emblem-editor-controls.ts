// Interface controls use Lucide artwork; see docs/LICENSE-LUCIDE.txt.
// Emblem artwork itself is intentionally separate from this control set.
const layers = '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83zM2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>';
const arrows = {
  backward: '<path d="M12 5v14m7-7-7 7-7-7"/>',
  forward: '<path d="m5 12 7-7 7 7m-7 7V5"/>',
};
export const emblemRotationArrow = 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8m0-5v5h-5';
export function emblemControlIcon(name: 'add' | 'delete' | 'backward' | 'forward') {
  const paths = name === 'add' ? '<path d="M5 12h14M12 5v14"/>' :
    name === 'delete' ? '<path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-6 5v6m4-6v6"/>' :
      '<g transform="translate(0 3) scale(.72)">' + layers + '</g><g transform="translate(13 4) scale(.46)">' + arrows[name] + '</g>';
  return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-width="2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
}
