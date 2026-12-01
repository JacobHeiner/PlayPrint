export function fitTitleFontSize(base: number, availableWidth: number, widestWord: number) {
  let size = base;
  while (size > 12 && widestWord * (size / base) > availableWidth) size -= 0.5;
  return Math.max(12, size);
}
