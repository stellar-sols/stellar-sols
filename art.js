// Poster art, drawn from a post's or project's slug: the same slug always gives the same
// picture, and a new slug gives a new one. In config.json or a post's front matter:
//   "art"      picks the kind of picture (a name from the list at the bottom)
//   "artSeed"  redraws it: try any word or number until you like the result
//   "image"    uses your own picture instead
import { esc, safeUrl } from './site.js';

const N = 'var(--navy)', C = 'var(--cream)', O = 'var(--orange)';
const SCHEMES = [[O, N, C], [O, C, N], [N, O, C], [N, C, O], [C, N, O], [C, O, N]];

function randomFrom(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  const next = () => {
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  return { next, int, pick: list => list[int(0, list.length - 1)] };
}

const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const times = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const polar = (x, y, r, deg) => [x + r * Math.cos(deg * Math.PI / 180), y + r * Math.sin(deg * Math.PI / 180)].map(v => +v.toFixed(1));
let clips = 0;

// Each kind draws on a 600 by 450 canvas. The outer edges may be cropped, so the subject stays central.
const KINDS = {
  horizon({ int }, [bg, a, b]) {
    const x = int(230, 370), y = int(265, 325), n = int(3, 5), r = int(185, 245);
    return times(n, i => circle(x, y, Math.round(r * (1 - i / (n + 0.4))), [a, bg, b, a, bg][i]))
      + rect(0, y, 600, 450 - y, b)
      + times(int(2, 3), i => rect(x - 230 + i * 50, y + 18 + i * 25, 460 - i * 100, 9 + i * 2, i % 2 ? bg : a));
  },
  stack({ int, pick }, [bg, a, b]) {
    const n = int(2, 4), turn = pick([-1, 1]) * int(9, 15), lean = int(-4, 4);
    const sheet = 'M205 95h146l44 44v216H205z';
    const mark = pick([
      circle(300, 205, 46, a) + rect(252, 276, 100, 13, a) + rect(252, 302, 66, 13, a),
      times(4, i => rect(240 + i * 32, 300 - [60, 105, 80, 140][i], 22, [60, 105, 80, 140][i], a)) + rect(236, 308, 130, 10, a),
      circle(300, 235, 66, a) + circle(300, 235, 44, b) + circle(300, 235, 22, a),
      `<path d="M234 260a66 66 0 0 1 132 0z" fill="${a}"/>` + rect(234, 276, 132, 14, a),
      times(5, i => rect(236, 170 + i * 30, [128, 90, 110, 60, 100][i], 14, a))
    ]);
    return circle(300, 225, int(178, 200), a)
      + times(n, i => {
        const back = n - 1 - i;
        return `<path d="${sheet}" transform="rotate(${lean + back * turn} ${turn < 0 ? 230 : 370} 380)" fill="${back % 2 ? bg : b}" stroke="${a}" stroke-width="10"/>`;
      })
      + `<g transform="rotate(${lean} ${turn < 0 ? 230 : 370} 380)">${mark}</g>`;
  },
  orbits({ int, next }, [bg, a, b]) {
    const x = int(260, 340), y = int(205, 245), n = int(3, 5), r = int(170, 205), step = r / (n * 2 - 0.6);
    return times(n * 2 - 1, i => circle(x, y, Math.round(r - i * step), i % 2 ? bg : (i / 2) % 2 ? b : a))
      + times(int(1, 3), i => {
        const [mx, my] = polar(x, y, r - step * (0.5 + 2 * (i % n)), int(0, 359));
        return circle(mx, my, Math.round(16 + next() * 20), i % 2 ? a : b, `stroke="${bg}" stroke-width="9"`);
      });
  },
  grid({ int }, [bg, a, b]) {
    const x = int(210, 390), y = int(205, 255), r = int(105, 160), slices = int(0, 4);
    return circle(x, y, r, a)
      + times(slices, i => rect(x - r, y - 22 - i * 27, r * 2, 13 - i * 2, bg))
      + rect(0, y, 600, 450 - y, bg)
      + `<path d="M0 ${y}H600${times(17, i => `M${x} ${y}L${x + (i - 8) * 150} 450`)}${times(5, i => `M0 ${Math.round(y + (450 - y) * ((i + 1) / 5.6) ** 1.9)}H600`)}" stroke="${b}" stroke-width="4" fill="none"/>`;
  },
  burst({ int }, [bg, a, b]) {
    const x = int(220, 380), y = int(180, 300), n = int(7, 14), start = int(0, 90), r = int(75, 115);
    const half = 90 / n;
    return times(n, i => {
      const at = start + i * 360 / n;
      return `<path d="M${x} ${y}L${polar(x, y, 700, at - half)}L${polar(x, y, 700, at + half)}z" fill="${a}"/>`;
    }) + circle(x, y, r + 22, bg) + circle(x, y, r, b) + circle(x, y, Math.round(r * 0.62), bg) + circle(x, y, Math.round(r * 0.34), a);
  },
  planet({ int, next }, [bg, a, b]) {
    const id = `art-clip-${++clips}`, r = int(110, 145), tilt = int(-28, 28), rx = r + int(75, 100), ry = int(26, 46);
    const ring = sweep => `<path d="M${300 - rx} 225A${rx} ${ry} 0 0 ${sweep} ${300 + rx} 225" fill="none" stroke="${b}" stroke-width="15"/>`;
    let y = 225 - r + int(12, 34);
    const bands = times(int(2, 4), () => {
      const h = int(12, 30), band = rect(300 - r, y, r * 2, h, bg);
      y += h + int(20, 44);
      return band;
    });
    return times(int(14, 26), () => circle(int(0, 600), int(0, 450), (2 + next() * 3).toFixed(1), a))
      + `<g transform="rotate(${tilt} 300 225)">${ring(1)}${circle(300, 225, r + 9, bg)}${circle(300, 225, r, a)}
        <clipPath id="${id}"><circle cx="300" cy="225" r="${r}"/></clipPath><g clip-path="url(#${id})">${bands}</g>${ring(0)}</g>`;
  },
  tiles({ int, pick }, [bg, a, b]) {
    return times(12, i => {
      const x = (i % 4) * 150, y = Math.floor(i / 4) * 150;
      const [ground, shape] = pick([[bg, a], [bg, b], [a, b], [b, a], [a, bg]]);
      const other = [bg, a, b].find(c => c !== ground && c !== shape);
      const form = pick([
        `<path d="M0 0H150A150 150 0 0 1 0 150z" fill="${shape}"/><path d="M0 0H75A75 75 0 0 1 0 75z" fill="${other}"/>`,
        `<path d="M0 0H150A150 150 0 0 1 0 150z" fill="${shape}"/>`,
        `<path d="M0 0A75 75 0 0 0 150 0zM0 75A75 75 0 0 0 150 75z" fill="${shape}"/>`,
        circle(75, 75, 56, shape) + circle(75, 75, 24, other),
        `<path d="M0 0H150L0 150z" fill="${shape}"/>`
      ]);
      return `<g transform="translate(${x} ${y})">${rect(0, 0, 151, 151, ground)}<g transform="rotate(${int(0, 3) * 90} 75 75)">${form}</g></g>`;
    });
  },
  towers({ int, pick }, [bg, a, b]) {
    const n = int(6, 9), w = 600 / n, r = int(55, 95);
    return circle(int(170, 430), int(120, 165), r, b)
      + times(n, i => {
        const h = int(110, 300), x = i * w, top = 450 - h, fill = i % 2 ? a : b;
        const cap = pick([
          `M${x} ${top}h${w}V450h${-w}z`,
          `M${x} ${top + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V450h${-w}z`,
          `M${x} ${top + w * 0.6}L${x + w} ${top}V450h${-w}z`
        ]);
        return `<path d="${cap}" fill="${fill}" stroke="${bg}" stroke-width="8"/>`
          + times(int(0, 3), j => rect(x + w * 0.3, top + w * 0.8 + j * 34, w * 0.4, 13, bg));
      });
  },
  branches({ int, next }, [bg, a, b]) {
    const y = int(195, 255), n = int(4, 6);
    let up = next() < 0.5;
    return times(n, i => {
      const x = 70 + i * (340 / n), rise = (up ? -1 : 1) * int(70, 150), end = x + int(130, 200);
      up = !up;
      return `<path d="M${x} ${y}C${x + 60} ${y} ${x + 50} ${y + rise} ${end} ${y + rise}" fill="none" stroke="${a}" stroke-width="${int(9, 15)}"/>${circle(end, y + rise, int(15, 27), b)}`;
    }) + rect(0, y - 11, 600, 22, a) + circle(int(465, 510), y, int(34, 48), b, `stroke="${bg}" stroke-width="10"`);
  }
};
export const ART = Object.keys(KINDS);

export function poster(item) {
  if (item.image) return `<img src="${esc(safeUrl(item.image))}" alt="${esc(item.imageAlt || '')}" loading="lazy">`;
  const random = randomFrom(item.artSeed || item.slug);
  const chance = random.pick(ART);
  const kind = ART.includes(item.art) ? item.art : chance;
  const colours = random.pick(SCHEMES);
  return `<svg viewBox="0 0 600 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${rect(0, 0, 600, 450, colours[0])}${KINDS[kind](random, colours)}</svg>`;
}
