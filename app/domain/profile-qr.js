import qrcode from 'qrcode-generator';
export function profileLink(uid) {
    const url = new URL('https://jacobheiner.github.io/PlayPrint/');
    url.searchParams.set('profile', uid);
    return url.href;
}
export function profileUidFromSearch(search) {
    const uid = new URLSearchParams(search).get('profile') || '';
    return /^[A-Za-z0-9_-]{1,128}$/.test(uid) ? uid : '';
}
export function profileQrSvg(url, darkColor = '#101010') {
    const code = qrcode(0, 'H');
    code.addData(url, 'Byte');
    code.make();
    const count = code.getModuleCount(), quiet = 4, size = count + quiet * 2;
    const ink = /^#[0-9a-f]{6}$/i.test(darkColor) ? darkColor : '#101010';
    const modules = [];
    for (let row = 0; row < count; row++)
        for (let col = 0; col < count; col++) {
            if (code.isDark(row, col))
                modules.push(`<rect x="${col + quiet}" y="${row + quiet}" width="1" height="1" rx="0.18"/>`);
        }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="geometricPrecision"><rect width="${size}" height="${size}" fill="#fff"/><g fill="${ink}">${modules.join('')}</g></svg>`;
}
