// The 36 tile pictures, drawn for this game on a 100 x 100 grid.
// Each has its own silhouette and colour so it can be told apart at phone size.

const RED = '#d5303e', ORANGE = '#e8730c', GOLD = '#c99400', GREEN = '#1f8f4e';
const TEAL = '#0b8f9c', BLUE = '#2563d9', PURPLE = '#7b3fc4', PINK = '#d6338a';
const BROWN = '#8a5226', INK = '#2c3347';

export interface Face { name: string; color: string; art: string }

const f = (name: string, color: string, art: string): Face => ({ name, color, art });
const p = (d: string) => `<path d="${d}"/>`;
const line = (d: string, w = 10) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const around = (n: number, each: (angle: number) => string) =>
  Array.from({ length: n }, (_, i) => each((360 / n) * i)).join('');

export const FACES: Face[] = [
  f('moon', PURPLE, p('M62 10A41 41 0 1 0 90 68 33 33 0 0 1 62 10z')),
  f('sun', ORANGE, dot(50, 50, 21) + around(8, a => `<rect x="45" y="4" width="10" height="19" rx="5" transform="rotate(${a} 50 50)"/>`)),
  f('star', GOLD, p('M50 6l13 28 31 4-23 21 6 31-27-16-27 16 6-31L6 38l31-4z')),
  f('heart', RED, p('M50 90C22 70 7 53 7 35 7 22 17 13 29 13c9 0 16 5 21 13 5-8 12-13 21-13 12 0 22 9 22 22 0 18-15 35-43 55z')),
  f('leaf', GREEN, p('M88 10C44 10 14 30 16 62c0 8 3 14 6 18L10 92l6 5 13-13c33 12 62-12 59-74z') + '<path d="M26 76C42 54 56 42 70 32" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>'),
  f('drop', BLUE, p('M50 6C66 30 82 47 82 63a32 32 0 0 1-64 0C18 47 34 30 50 6z')),
  f('flame', RED, p('M54 4c4 20 28 30 28 56a32 32 0 0 1-64 0c0-14 7-23 14-30 1 9 5 14 11 16C40 30 44 15 54 4z') + '<path d="M51 54c10 10 15 15 15 24a16 14 0 0 1-32 0c0-9 8-14 17-24z" fill="#ffc83d"/>'),
  f('bolt', GOLD, p('M58 4L18 56h26l-8 40 46-58H54z')),
  f('mountain', TEAL, p('M4 86L36 24l16 28 12-18 32 52z') + '<path d="M36 24l10 18-8-3-6 6-6-3z" fill="#fff"/>'),
  f('waves', BLUE, line('M10 30q10-14 20 0t20 0 20 0 20 0') + line('M10 54q10-14 20 0t20 0 20 0 20 0') + line('M10 78q10-14 20 0t20 0 20 0 20 0')),
  f('fish', ORANGE, p('M8 50c14-26 44-34 64-10l22-18v56L72 60C52 84 22 76 8 50z') + '<circle cx="28" cy="44" r="6" fill="#fff"/>'),
  f('key', GOLD, '<path fill-rule="evenodd" d="M30 26a24 24 0 1 1 0 48 24 24 0 0 1 0-48zm0 15a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/>' + p('M50 43h44v14H88v16H76V57H66v12H54V57h-4z')),
  f('bell', PURPLE, p('M50 8c6 0 9 4 9 8 14 5 19 17 19 30 0 17 6 23 12 27v6H10v-6c6-4 12-10 12-27 0-13 5-25 19-30 0-4 3-8 9-8z') + dot(50, 87, 9)),
  f('anchor', INK, dot(50, 17, 11) + line('M50 28v60M30 42h40') + line('M14 58c2 20 18 31 36 31s34-11 36-31')),
  f('snowflake', TEAL, around(3, a => `<g transform="rotate(${a} 50 50)">${line('M50 8v84M36 17l14 12 14-12M36 83l14-12 14 12', 8)}</g>`)),
  f('flower', PINK, around(6, a => `<ellipse cx="50" cy="24" rx="14" ry="20" transform="rotate(${a} 50 50)"/>`) + '<circle cx="50" cy="50" r="14" fill="#ffc83d"/>'),
  f('pine', GREEN, p('M50 4l26 30H64l22 28H68l22 20H10l22-20H14l22-28H24z') + '<rect x="43" y="80" width="14" height="16" fill="#8a5226"/>'),
  f('cup', BROWN, p('M14 38h60v22c0 18-12 30-30 30S14 78 14 60z') + line('M74 46c20-2 20 26-4 24', 8) + line('M30 8q-8 10 0 18M54 8q-8 10 0 18', 7)),
  f('crown', GOLD, p('M10 26l22 20 18-32 18 32 22-20-8 50H18z') + '<rect x="18" y="80" width="64" height="11" rx="4"/>'),
  f('cactus', GREEN, '<rect x="37" y="10" width="26" height="76" rx="13"/>' + line('M22 36v12q0 10 14 10M78 26v10q0 10-14 10', 14) + '<rect x="20" y="82" width="60" height="12" rx="4" fill="#8a5226"/>'),
  f('mushroom', RED, p('M8 52C8 26 27 10 50 10s42 16 42 42z') + '<path d="M36 52h28l4 30c0 12-36 12-36 0z" fill="#8a5226"/><g fill="#fff"><circle cx="32" cy="34" r="7"/><circle cx="57" cy="23" r="6"/><circle cx="70" cy="41" r="7"/></g>'),
  f('cat', INK, p('M16 8l22 18c8-2 16-2 24 0L84 8l4 40c2 26-16 44-38 44S10 74 12 48z') + '<g fill="#ffc83d"><ellipse cx="35" cy="53" rx="7" ry="9"/><ellipse cx="65" cy="53" rx="7" ry="9"/></g><path d="M44 70h12l-6 7z" fill="#ff8fa8"/>'),
  f('butterfly', PURPLE, p('M47 48C36 14 6 8 6 30c0 16 12 24 26 24-16 2-22 14-16 26 8 15 28 4 31-18zM53 48c11-34 41-40 41-18 0 16-12 24-26 24 16 2 22 14 16 26-8 15-28 4-31-18z') + '<rect x="45" y="26" width="10" height="62" rx="5" fill="#2c3347"/>'),
  f('umbrella', PINK, p('M6 52C8 26 27 12 50 12s42 14 44 40c-7-9-22-9-29 0-7-9-23-9-30 0-7-9-22-9-29 0z') + line('M50 48v34c0 12-18 12-18 0', 8)),
  f('sailboat', BLUE, p('M48 6v58H12zM56 22l30 42H56z') + '<path d="M8 72h84L76 92H24z" fill="#8a5226"/>'),
  f('apple', RED, p('M50 30c12-12 40-8 40 22 0 26-18 44-28 44-6 0-7-4-12-4s-6 4-12 4c-10 0-28-18-28-44 0-30 28-34 40-22z') + '<path d="M50 28c0-14 8-22 22-22 0 14-10 22-22 22z" fill="#1f8f4e"/>'),
  f('cherries', PINK, '<g fill="none" stroke="#1f8f4e" stroke-width="7" stroke-linecap="round"><path d="M30 60C34 36 48 20 70 8M68 66C60 40 62 24 70 8"/></g>' + dot(28, 72, 19) + dot(70, 76, 19)),
  f('clover', GREEN, dot(50, 27, 19) + dot(27, 57, 19) + dot(73, 57, 19) + p('M45 50h10c0 20 4 32 13 44H32c9-12 13-24 13-44z')),
  f('gem', TEAL, p('M26 14h48l20 26-44 52L6 40z') + '<path d="M6 40h88M26 14l10 26 14 52 14-52 10-26M36 40l14-26 14 26" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>'),
  f('hourglass', BROWN, '<rect x="18" y="6" width="64" height="12" rx="5"/><rect x="18" y="82" width="64" height="12" rx="5"/>' + p('M27 18h46c0 18-10 24-16 32 6 8 16 14 16 32H27c0-18 10-24 16-32-6-8-16-14-16-32z')),
  f('eye', BLUE, '<path fill-rule="evenodd" d="M4 50C16 28 32 18 50 18s34 10 46 32C84 72 68 82 50 82S16 72 4 50zm46-22a22 22 0 1 0 0 44 22 22 0 0 0 0-44z"/>' + dot(50, 50, 11)),
  f('planet', ORANGE, dot(50, 50, 27) + '<ellipse cx="50" cy="52" rx="46" ry="13" fill="none" stroke="#7b3fc4" stroke-width="7" transform="rotate(-20 50 50)"/>'),
  f('house', BROWN, p('M50 8l46 40H82v44H60V66H40v26H18V48H4z')),
  f('note', INK, dot(28, 76, 16) + dot(72, 66, 16) + p('M34 76V22l54-12v56H78V28L44 36v40z')),
  f('spiral', PINK, line('M50 50c0-8 12-8 12 2 0 16-26 18-26-2 0-24 42-28 42 2 0 36-62 40-62-2 0-30 28-38 44-34', 10)),
  f('target', RED, '<g fill="none" stroke="currentColor" stroke-width="10"><circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="20"/></g>' + dot(50, 50, 7)),
];
