export function paintedBottomDock(bounds, viewportHeight) {
    return bounds && bounds.height > 0 && bounds.width > bounds.height && Math.abs(bounds.bottom - viewportHeight) <= 2
        ? bounds : null;
}
