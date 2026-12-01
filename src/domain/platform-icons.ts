export interface PlatformReference {
  name: string;
  id?: number;
}

interface PlatformIcon {
  name: string;
  asset?: string;
  mark?: string;
}

type Entry = [number, string, string?, string?, string[]?];

const entries: Entry[] = [
  [18, 'Nintendo Entertainment System', , 'NES', ['NES', 'Nintendo Entertainment System (NES)']],
  [19, 'Super Nintendo Entertainment System', , 'SNES', ['SNES', 'Super Nintendo']],
  [4, 'Nintendo 64', 'n64', , ['N64']],
  [21, 'Nintendo GameCube', 'gamecube', , ['GameCube', 'NGC']],
  [5, 'Wii', 'wii', , ['Nintendo Wii']],
  [41, 'Wii U', 'wii-u', , ['Nintendo Wii U']],
  [130, 'Nintendo Switch', 'switch', , ['Switch']],
  [508, 'Nintendo Switch 2', 'switch', '2', ['Switch 2']],
  [33, 'Game Boy', , 'GB', ['Nintendo Game Boy']],
  [22, 'Game Boy Color', , 'GBC', ['Nintendo Game Boy Color']],
  [24, 'Game Boy Advance', , 'GBA', ['Nintendo Game Boy Advance']],
  [20, 'Nintendo DS', , 'DS', ['NDS']],
  [159, 'Nintendo DSi', , 'DSi', ['DSi']],
  [37, 'Nintendo 3DS', '3ds', , ['3DS']],
  [137, 'New Nintendo 3DS', '3ds', 'New'],
  [7, 'PlayStation', 'ps', , ['PS1', 'PSX', 'Sony PlayStation']],
  [8, 'PlayStation 2', 'ps2', , ['PS2']],
  [9, 'PlayStation 3', 'ps3', , ['PS3']],
  [48, 'PlayStation 4', 'ps4', , ['PS4']],
  [167, 'PlayStation 5', 'ps5', , ['PS5']],
  [38, 'PlayStation Portable', , 'PSP', ['Sony PSP']],
  [46, 'PlayStation Vita', 'vita', , ['PS Vita', 'PSVita']],
  [11, 'Xbox', 'xbox', , ['Original Xbox', 'Microsoft Xbox']],
  [12, 'Xbox 360', 'xbox', '360'],
  [49, 'Xbox One', 'xbox', 'One'],
  [169, 'Xbox Series X|S', 'xbox', 'X|S', ['Xbox Series XS', 'Xbox Series X', 'Xbox Series S']],
  [64, 'Sega Master System', , 'SMS', ['Master System', 'Sega Master System/Mark III']],
  [29, 'Sega Mega Drive/Genesis', , 'MD', ['Genesis', 'Mega Drive', 'Sega Genesis', 'Sega Mega Drive']],
  [35, 'Sega Game Gear', , 'GG', ['Game Gear']],
  [32, 'Sega Saturn', , 'Saturn', ['Saturn']],
  [23, 'Dreamcast', 'dreamcast', , ['Sega Dreamcast']],
  [6, 'PC (Microsoft Windows)', 'windows', , ['Windows', 'Windows PC', 'Microsoft Windows', 'PC']],
  [14, 'macOS', 'apple', , ['Mac', 'Mac OS', 'OS X', 'Mac OS X', 'Apple Macintosh']],
  [3, 'Linux', 'linux', , ['GNU/Linux']],
  [34, 'Android', 'android'],
  [39, 'iOS', 'apple', 'iOS', ['iPhone', 'iPad']],
  [384, 'Meta Quest', 'meta', , ['Oculus Quest']],
  [386, 'Meta Quest 2', 'meta', '2', ['Oculus Quest 2']],
  [471, 'Meta Quest 3', 'meta', '3'],
  [165, 'PlayStation VR', 'ps', 'VR', ['PSVR']],
  [390, 'PlayStation VR2', 'ps', 'VR2', ['PSVR2', 'PlayStation VR 2']],
  [59, 'Atari 2600', 'atari', '2600', ['Atari VCS']],
  [60, 'Atari 7800', 'atari', '7800'],
  [15, 'Commodore 64', 'commodore', '64', ['C64', 'Commodore C64/128/MAX']],
  [80, 'Neo Geo AES', , 'AES', ['Neo Geo', 'SNK Neo Geo']],
  [79, 'Neo Geo MVS', , 'MVS'],
  [136, 'Neo Geo CD', , 'NGCD'],
  [52, 'Arcade', 'arcade'],
  [82, 'Web Browser', 'web', , ['Browser', 'Web']],
  [13, 'DOS', , 'DOS', ['MS-DOS']],
  [78, 'Sega CD', , 'SCD', ['Mega CD', 'Sega Mega CD']],
];

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
const byId = new Map<number, PlatformIcon>();
const byName = new Map<string, PlatformIcon>();

for (const [id, name, asset, mark, aliases = []] of entries) {
  const icon = { name, asset, mark };
  byId.set(id, icon);
  for (const alias of [name, ...aliases]) byName.set(normalize(alias), icon);
}

export function platformIcons(platforms: readonly (string | PlatformReference)[]) {
  const found = new Map<string, PlatformIcon>();
  for (const platform of platforms) {
    const { name, id } = typeof platform === 'string' ? { name: platform, id: undefined } : platform;
    if (typeof name !== 'string' || !name.trim()) continue;
    const key = normalize(name);
    if (key === 'steam' || key === 'steamdeck') continue;
    const icon = (id === undefined ? undefined : byId.get(id)) ??
      byName.get(key) ?? { name: name.trim(), asset: 'controller' };
    const identity = (icon.asset === 'controller' ? key || name.trim() : icon.name);
    if (!found.has(identity)) found.set(identity, icon);
  }
  return [...found.values()];
}
