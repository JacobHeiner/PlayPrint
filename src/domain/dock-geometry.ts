interface DockBounds { width: number; height: number; top: number; bottom: number }

export function paintedBottomDock(bounds: DockBounds | null | undefined, viewportHeight: number) {
  return bounds && bounds.height > 0 && bounds.width > bounds.height && Math.abs(bounds.bottom - viewportHeight) <= 2
    ? bounds : null;
}
