// A shared perimeter is used for both variants. The optional interior path is
// stroked when outlined and cut out with even-odd fill when filled. Stable IDs
// are independent of the legacy artwork and append-only.
const circle = (x: number, y: number, r: number) => `M${x-r} ${y}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 -${r*2} 0Z`;
const basic = [
  [300, 'Circle', circle(12,12,8.5)],
  [301, 'Square', 'M6 4h12q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V6q0-2 2-2Z'],
  [302, 'Triangle', 'M12 4 21 20H3Z'],
  [303, 'Diamond', 'M12 3 21 12 12 21 3 12Z'],
  [304, 'Hexagon', 'M7 4h10l4.5 8-4.5 8H7l-4.5-8Z'],
  [305, 'Star', 'm12 3 2.7 5.6 6.2 1-4.5 4.5 1 6.2-5.4-3-5.4 3 1-6.2-4.5-4.5 6.2-1Z'],
  [306, 'Heart', 'M12 20.5 4.6 13.2C-1 7.6 7 1 12 7c5-6 13 0.6 7.4 6.2Z'],
  [307, 'Cross', 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5Z'],
] as const;
const game = [
  [308, 'Crossed swords', 'm3 3 5 1 4 5 4-5 5-1-1 5-5 4 3 3 1-1 2 2-2 2 2 2-2 1-2-2-2 2-2-2 1-1-3-3-3 3 1 1-2 2-2-2-2 2-2-1 2-2-2-2 2-2 1 1 3-3-5-4Z'],
  [309, 'Shield', 'm12 3 8 3v6q0 5-8 9-8-4-8-9V6Z', 'M7.5 12l1.5-1.4 2 2 4.4-4.4 1.5 1.6-5.9 5.9Z'],
  [310, 'Game controller', 'M7 6h10c2.5 0 4 4 4.5 8.5.8 4.8-2.5 5-4.5 2.5l-2-2h-6l-2 2c-2 2.5-5.3 2.3-4.5-2.5C3 10 4.5 6 7 6Z', 'M6 9.5h3v3H6Z'+circle(15.2,10,1.1)+circle(18,12,1.1)],
  [311, 'Robot', 'M11 5V3h2v2h4q2 0 2 2v3h2v5h-2v3q0 2-2 2H7q-2 0-2-2v-3H3v-5h2V7q0-2 2-2Z', circle(9,10,1.05)+circle(15,10,1.05)+'M9 15h6v1.8H9Z'],
  [312, 'Ghost', 'M4 20v-9a8 8 0 0 1 16 0v9l-4-2.5-4 2.5-4-2.5Z', circle(9,11,1.15)+circle(15,11,1.15)],
  [313, 'Crown', 'm3 6 5 4 4-6 4 6 5-4-2 13H5Z', 'M7 14.5h10v1.5H7Z'],
  [314, 'Skull', 'M6 17a9 9 0 1 1 12 0v4H6Z', circle(8.5,10.5,1.65)+circle(15.5,10.5,1.65)+'M12 13l1.2 2.5h-2.4Z'],
  [315, 'Gem', 'M3 9l5-5h8l5 5-9 12Z', 'M8 9h8l-4 7Z'],
  [316, 'Axe', 'm3 19 10-10-2-2 4-4 6 6-2 5-4-3L5 21Z', 'M15 6l3 3-1 2-3-3Z'],
  [317, 'Puzzle piece', 'M4 5h5a3 3 0 1 1 6 0h5v5a3 3 0 1 0 0 6v4h-5a3 3 0 1 0-6 0H4Z'],
  [318, 'Trophy', 'M7 3h10v2h4v3q0 4-4.7 5A5 5 0 0 1 13 16v3h4v2H7v-2h4v-3a5 5 0 0 1-3.3-3Q3 12 3 8V5h4Z', 'M5 7h2v3.5Q5 10 5 8Zm12 0h2v1q0 2-2 2.5Z'],
  [319, 'Target', circle(12,12,9), circle(12,12,5.5)+circle(12,12,2)],
] as const;
const nature = [
  [320, 'Rocket', 'M8 10Q12 3 21 3q0 9-7 13l-1 3-5 2v-5H3l2-5Z', circle(15,9,1.8), 'm5 18-2 3'],
  [321, 'Ringed planet', circle(12,12,7.5), '', 'M4.5 10c-8 8 2 9 11 3 8-5 9-8 4-7'],
  [322, 'Moon', 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z'],
  [323, 'Sun', circle(12,12,4.7), '', 'M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4'],
  [324, 'Flame', 'M12 3c2 5.6 8 7.5 8 12a8 8 0 0 1-16 0c0-3.3 2.7-5.3 4.5-8 0 3 1.3 4.5 2.5 5.5 1.2-3 1.2-5.5 1-9.5Z', 'M12 13.2c1 2 3 2.7 3 4.1a3 3 0 0 1-6 0c0-1.6 2-2.7 3-4.1Z'],
  [325, 'Lightning bolt', 'm14 3-9 11h6l-1 7 9-12h-6Z'],
  [326, 'Mountain', 'M3 20 9 5l5 9 3-5 4 11Z', 'M7.5 12l1.6-3 1.8 3-1.8-.6Z'],
  [327, 'Pine tree', 'm12 3 5 6h-2l4 5h-2l4 5h-8v2h-2v-2H3l4-5H5l4-5H7Z'],
  [328, 'Cat', 'm4 4 5 4h6l5-4v11q-8 10-16 0Z', circle(8.5,12.5,1.15)+circle(15.5,12.5,1.15)+'M10.5 16h3L12 18Z'],
  [329, 'Bird', 'm3 19 4-8 4 2 2-6c1.3-4 6.7-4 8 0l1 1.6-2.5 1.3C18.1 17 12.5 20 3 19Z', circle(17.6,7.5,1.05)],
  [330, 'Fish', 'M3 12q7-10 14 0l4-4.5v9l-4-4.5Q10 22 3 12Z', circle(8,12,1.2)],
  [331, 'Paw print', 'M5.3 18c0-1.7 2.7-3.4 4.3-5.4 1-1.2 3.8-1.2 4.8 0 1.6 2 4.3 3.7 4.3 5.4 0 3.6-3.4 3.2-6.7 2.4-3.3.8-6.7 1.2-6.7-2.4Z'+circle(4,10,1.45)+circle(9,6,1.6)+circle(15,6,1.6)+circle(20,10,1.45)],
] as const;
const misc = [
  [332, 'Compass', circle(12,12,9), 'M17 7l-3 7-7 3 3-7Z'],
  [333, 'Hourglass', 'M6 3h12v3q0 3-4.2 6 4.2 3 4.2 6v3H6v-3q0-3 4.2-6Q6 9 6 6Z', 'M8.5 5.2h7q-.3 2-3.5 4-3.2-2-3.5-4Zm0 13.7 3.5-3.1 3.5 3.1Z'],
  [334, 'Key', 'M15.5 3a5.5 5.5 0 1 1-2 10.6l-2 2H9.2v2.3H7v2.2H3.8v-4L10 10a5.5 5.5 0 0 1 5.5-7Z', circle(16,8,1.6)],
  [335, 'Musical note', 'M8 5l13-2v13.5q0 3.4-4.2 3.4-2.9 0-2.9-2.1 0-2.5 4.9-3.1V8L10.3 9.4v8.4q0 3.4-4.2 3.4-2.9 0-2.9-2.1 0-2.5 4.8-3.1Z'],
] as const;
type Shape = readonly [number, string, string, string?, string?];
const groups: readonly (readonly [string, readonly Shape[]])[] = [
  ['Basic Shapes', basic], ['Gaming and Fantasy', game], ['Nature and Space', nature], ['Miscellaneous', misc],
];
export const canonicalGhostId = 312;
export const emblemShapeGroups = groups.map(([name, shapes]) => ({
  name, shapes: shapes.map(([id, name]) => ({id, name})),
}));
export const vectors = new Map<number, Shape>(groups.flatMap(group => group[1].map(shape => [shape[0], shape])));
