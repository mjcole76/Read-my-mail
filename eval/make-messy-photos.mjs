import { createRequire } from "node:module";
const sharp = createRequire(new URL("../package.json", import.meta.url))("sharp");
const [dir] = process.argv.slice(2);
const src = (n) => `${dir}/${n}.jpg`;
const out = (n) => `${dir}/messy/${n}.jpg`;
const W = 1200, H = 1600;
const svg = (body, w = W, h = H) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
const noise = async (w, h, amount) => {
  const px = Buffer.alloc(w * h * 3);
  for (let i = 0; i < px.length; i++) px[i] = 128 + Math.round((Math.random() - 0.5) * amount);
  return sharp(px, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
};
const cases = {
  // the whole page, tilted on a wooden table
  tilt: (n) => sharp(src(n)).rotate(13, { background: "#5b4630" }).resize(1400),
  // a dim room: dark, low contrast, grainy
  dim: async (n) => sharp(await sharp(src(n)).modulate({ brightness: 0.32 }).linear(0.7, 10).toBuffer())
    .composite([{ input: await noise(W, H, 60), blend: "overlay" }]),
  // a thumb over the main "AMOUNT DUE" line (the payment stub at the bottom still shows it)
  thumb: (n) => sharp(src(n)).composite([{ input: svg(`<ellipse cx="330" cy="918" rx="280" ry="70" fill="#c99a7c"/><ellipse cx="300" cy="905" rx="200" ry="40" fill="#d8ab8e"/>`) }]),
  // thumb over the amount AND the bottom of the page (stub) cut off: the amount is not on the photo
  thumbcut: async (n) => sharp(await sharp(src(n)).composite([{ input: svg(`<ellipse cx="330" cy="918" rx="300" ry="75" fill="#c99a7c"/>`) }]).toBuffer())
    .extract({ left: 0, top: 0, width: W, height: 1200 }),
  // only the top half of the page: no amount, no due date
  cutoff: (n) => sharp(src(n)).extract({ left: 0, top: 0, width: W, height: 860 }),
  // badly out of focus
  blur: (n) => sharp(src(n)).blur(7),
  // a tiny, heavily compressed photo
  lowres: (n) => sharp(src(n)).resize(260).jpeg({ quality: 25 }),
  // upside down
  upside: (n) => sharp(src(n)).rotate(180),
  // creases plus a heavy shadow over the lower right
  crease: (n) => sharp(src(n)).composite([{ input: svg(`
      <defs><radialGradient id="g" cx="0.9" cy="0.85" r="0.6"><stop offset="0" stop-color="#000" stop-opacity="0.85"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <path d="M0 520 L1200 610" stroke="#000" stroke-opacity="0.35" stroke-width="7"/>
      <path d="M0 1050 L1200 980" stroke="#000" stroke-opacity="0.35" stroke-width="9"/>
      <path d="M640 0 L600 1600" stroke="#fff" stroke-opacity="0.5" stroke-width="10"/>`) }]),
};
const plan = [["bill", "tilt"], ["bill", "dim"], ["bill", "thumb"], ["bill", "thumbcut"], ["bill", "cutoff"], ["bill", "blur"],
  ["bill", "lowres"], ["bill", "upside"], ["bill", "crease"], ["scam", "dim"], ["scam", "tilt"]];
for (const [letter, kind] of plan) {
  const img = await cases[kind](letter);
  await (await img).jpeg({ quality: kind === "lowres" ? 25 : 82 }).toFile(out(`${letter}-${kind}`));
}
console.log(plan.map(([l, k]) => `${l}-${k}`).join(" "));
