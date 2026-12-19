/**
 * Makes the printable QR cards in public/fireflies/cards/: one PDF per occasion
 * (page 1: four table cards, page 2: a sign), its preview picture, and the share
 * image of the cards page. Run it after changing the words or the look:
 *
 *   node scripts/print-cards.mjs
 *
 * Needs Google Chrome (CHROME overrides its path). The site build doesn't run it:
 * the files it writes are committed.
 *
 * A printed card can't be changed, so the address in its QR code
 * (/fireflies/join/?ct=<token>) must keep working for as long as the site does.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

const PUBLIC = fileURLToPath(new URL('../public/fireflies/', import.meta.url));
const OUT = join(PUBLIC, 'cards');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const JOIN_URL = 'https://totmina.com/fireflies/join/';

const OCCASIONS = [
  {
    slug: 'wedding',
    title: 'Wedding time capsule cards and sign',
    overline: 'Our wedding',
    headline: 'Leave us a message for our first anniversary',
    body: 'Your advice, a photo from today or a few words in your own voice. It stays sealed until our box opens.',
    ink: '#8a5a2b', tint: '#f7efe4',
  },
  {
    slug: 'baby',
    title: 'Baby time capsule cards and sign',
    overline: 'For the baby',
    headline: 'Write a letter to open years from now',
    body: 'A wish, a photo or a few words in your own voice. It stays sealed until the box opens.',
    ink: '#2f6f78', tint: '#e6f2f2',
  },
  {
    slug: 'birthday',
    title: 'Birthday memory cards and sign',
    overline: 'Happy birthday',
    headline: 'Share a favourite memory',
    body: 'A story, a photo or a few words in your own voice. It stays sealed until the box opens.',
    ink: '#a33d4e', tint: '#fbeaec',
  },
  {
    slug: 'new-year',
    title: 'New Year time capsule cards and sign',
    overline: 'New Year',
    headline: 'Seal a memory of this year',
    body: 'A photo, a prediction or a few words in your own voice. It stays sealed until the box opens.',
    ink: '#2d3f7a', tint: '#e9ecf7',
  },
];

// The wedding cards page's own QR library, loaded as the browser script it is.
const sandbox = {};
runInNewContext(readFileSync(join(PUBLIC, 'wedding/cards/qrcode.js'), 'utf8'), sandbox);

function qrSvg(slug) {
  const qr = sandbox.qrcode(0, 'M');
  qr.addData(`${JOIN_URL}?ct=web-card-${slug}`);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

const asset = (path) => pathToFileURL(join(PUBLIC, 'invite', path)).href;

const FONTS = `
  @font-face { font-family: "Fraunces"; src: url("${asset('fonts/Fraunces-Regular.woff2')}"); }
  @font-face { font-family: "Figtree"; src: url("${asset('fonts/Figtree-Regular.woff2')}"); font-weight: 400; }
  @font-face { font-family: "Figtree"; src: url("${asset('fonts/Figtree-SemiBold.woff2')}"); font-weight: 600; }
  * { box-sizing: border-box; margin: 0; }
  body { font-family: "Figtree", sans-serif; }`;

// 210 x 279 mm is the width of A4 and the height of US Letter, so it fits both unscaled.
const printCss = ({ ink, tint }) => `${FONTS}
  @page { size: 210mm 279mm; margin: 0; }
  body { color: #2b2b2b; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { width: 210mm; height: 279mm; overflow: hidden; break-after: page; }
  .page:last-child { break-after: auto; }
  .sheet { display: grid; grid-template: repeat(2, 139.5mm) / repeat(2, 105mm); }
  /* Sizes are in em, so the sign is the card at twice the size. */
  .piece { font-size: 10pt; padding: 1.7em 2.2em; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
  .sheet .piece { outline: 0.2mm dashed #bdbdbd; outline-offset: -0.1mm; }
  .sign .piece { height: 100%; font-size: 20pt; }
  .overline { font-size: .85em; font-weight: 600; letter-spacing: .18em; text-transform: uppercase; color: ${ink}; }
  h1 { font-family: "Fraunces", serif; font-weight: 400; font-size: 1.9em; line-height: 1.12; margin: .25em 0 .35em; text-wrap: balance; }
  .body { line-height: 1.35; text-wrap: balance; }
  .qr { width: 11.2em; height: 11.2em; margin: .9em 0 .6em; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .steps { font-size: .95em; font-weight: 600; line-height: 1.35; text-wrap: balance; }
  .fill { width: 100%; margin-top: .8em; padding: .6em .8em .7em; border-radius: .7em; background: ${tint}; }
  .fill p { font-size: .8em; font-weight: 600; color: ${ink}; }
  .code { display: flex; justify-content: center; gap: .3em; margin: .3em 0 .7em; }
  .code i { width: 1.9em; height: 2.1em; background: #fff; border: .07em solid ${ink}; border-radius: .25em; }
  .day { display: flex; align-items: flex-end; gap: .5em; }
  .day span { flex: 1; border-bottom: .07em solid ${ink}; height: 1.3em; }
  .brand { margin-top: .8em; font-size: .75em; color: #6b6b6b; }`;

const piece = (occasion) => `<div class="piece">
  <p class="overline">${occasion.overline}</p>
  <h1>${occasion.headline}</h1>
  <p class="body">${occasion.body}</p>
  <div class="qr">${qrSvg(occasion.slug)}</div>
  <p class="steps">Scan with your iPhone camera, type the box code, and get the free app.</p>
  <div class="fill">
    <p>Box code</p>
    <div class="code">${'<i></i>'.repeat(8)}</div>
    <div class="day"><p>Opens on</p><span></span></div>
  </div>
  <p class="brand">Box of Fireflies</p>
</div>`;

const html = (title, css, body) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${body}</body></html>`;

const cardSheet = (occasion) => `<section class="page sheet">${piece(occasion).repeat(4)}</section>`;
const sign = (occasion) => `<section class="page sign">${piece(occasion)}</section>`;

const shareCss = `${FONTS}
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; color: #fff4d6; background: radial-gradient(ellipse at 50% 0%, #14303a 0%, #0b1a20 55%, #07121a 100%); }
  .words { position: absolute; left: 64px; top: 176px; width: 560px; }
  .words p { font-weight: 600; font-size: 24px; color: #a9b8b6; }
  .words .eyebrow { letter-spacing: 3px; text-transform: uppercase; color: #ffd166; }
  .words h1 { font-family: "Fraunces", serif; font-weight: 400; font-size: 56px; line-height: 1.08; margin: 16px 0 24px; }
  img { position: absolute; width: 300px; border-radius: 10px; box-shadow: 0 12px 40px rgba(0, 0, 0, .5); }
  .back { left: 840px; top: 70px; transform: rotate(7deg); }
  .front { left: 670px; top: 130px; transform: rotate(-5deg); }`;

const work = mkdtempSync(join(tmpdir(), 'print-cards-'));

function chrome(name, page, ...args) {
  const file = join(work, `${name}.html`);
  writeFileSync(file, page);
  execFileSync(CHROME, ['--headless=new', '--disable-features=MacAppCodeSignClone', '--hide-scrollbars', ...args, pathToFileURL(file).href], { stdio: 'ignore' });
}

try {
  mkdirSync(OUT, { recursive: true });
  for (const occasion of OCCASIONS) {
    const css = printCss(occasion);
    const name = `${occasion.slug}-time-capsule-cards`;
    chrome(name, html(occasion.title, css, cardSheet(occasion) + sign(occasion)), '--no-pdf-header-footer', `--print-to-pdf=${join(OUT, `${name}.pdf`)}`);
    // 397 x 527 CSS px is one table card (105 x 139.5 mm).
    const preview = `${css} .piece { width: 397px; height: 527px; background: #fff; }`;
    chrome(`${name}-preview`, html(occasion.title, preview, piece(occasion)), '--window-size=397,527', '--force-device-scale-factor=2', `--screenshot=${join(OUT, `${occasion.slug}.png`)}`);
  }
  const picture = (slug, place) => `<img class="${place}" src="${pathToFileURL(join(OUT, `${slug}.png`)).href}">`;
  const words = '<div class="words"><p class="eyebrow">Free to print</p><h1>Time capsule QR cards and signs</h1><p>Box of Fireflies</p></div>';
  chrome('share', html('Share image', shareCss, words + picture('new-year', 'back') + picture('wedding', 'front')), '--window-size=1200,630', `--screenshot=${join(OUT, 'share.png')}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
