// Generates abstract, original pitch illustrations used ONLY by the development demo data.
// Output: public/demo/pitches/<slug>-<n>.svg
import { mkdirSync, writeFileSync } from "node:fs";

const pitches = [
  { slug: "anfa-arena-pitch-1", turf: "#2f7d3a", edge: "#1b4721", sky: "#f6e7b4" },
  { slug: "anfa-arena-pitch-2", turf: "#357f45", edge: "#1b4721", sky: "#f2dfa6" },
  { slug: "maarif-five-pitch-a", turf: "#2c7440", edge: "#17391d", sky: "#f9ecc3" },
  { slug: "sidi-maarouf-park-pitch-1", turf: "#3a8a3f", edge: "#1e4a22", sky: "#f4e3ac" },
  { slug: "corniche-foot-pitch-1", turf: "#2a7a50", edge: "#173d2a", sky: "#e9e3b8" },
  { slug: "californie-goal-house-pitch-1", turf: "#33803a", edge: "#1b4721", sky: "#f7e8b8" },
  { slug: "bouskoura-green-pitch-1", turf: "#3b8b3c", edge: "#20502a", sky: "#f3e2a8" },
  { slug: "ain-sebaa-yard-pitch-1", turf: "#2e7a3e", edge: "#1a4420", sky: "#f5e6b3" },
];

const W = 1200, H = 800;

function stripes(color, n = 10, x0 = 140, y0 = 110, w = 920, h = 580, opacity = 0.12) {
  const sw = w / n;
  let out = "";
  for (let i = 0; i < n; i += 2) out += `<rect x="${x0 + i * sw}" y="${y0}" width="${sw}" height="${h}" fill="${color}" opacity="${opacity}"/>`;
  return out;
}

function lines(stroke = "#fdf8e3") {
  const s = `stroke="${stroke}" stroke-width="5" fill="none" opacity="0.92"`;
  return `<rect x="140" y="110" width="920" height="580" ${s}/>
<line x1="600" y1="110" x2="600" y2="690" ${s}/>
<circle cx="600" cy="400" r="80" ${s}/><circle cx="600" cy="400" r="6" fill="${stroke}"/>
<rect x="140" y="270" width="110" height="260" ${s}/><rect x="950" y="270" width="110" height="260" ${s}/>
<rect x="140" y="340" width="40" height="120" ${s}/><rect x="1020" y="340" width="40" height="120" ${s}/>`;
}

function zellige(id, color) {
  return `<pattern id="${id}" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M24 2 46 24 24 46 2 24Z" fill="none" stroke="${color}" stroke-width="1.5" opacity="0.35"/><path d="M24 12 36 24 24 36 12 24Z" fill="none" stroke="${color}" stroke-width="1" opacity="0.25"/></pattern>`;
}

function dayTop(p) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Illustration of a five-a-side pitch seen from above">
<defs>${zellige("z", p.edge)}</defs>
<rect width="${W}" height="${H}" fill="${p.sky}"/><rect width="${W}" height="${H}" fill="url(#z)"/>
<rect x="110" y="80" width="980" height="640" rx="28" fill="${p.edge}"/>
<rect x="140" y="110" width="920" height="580" rx="10" fill="${p.turf}"/>
${stripes("#0b2a10")}
${lines()}
<g fill="#b8232b"><circle cx="1130" cy="60" r="10"/></g>
</svg>`;
}

function night(p) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Illustration of a floodlit five-a-side pitch at night">
<defs>
<radialGradient id="g1" cx="0" cy="0" r="1"><stop offset="0" stop-color="#fff3b0" stop-opacity="0.85"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></radialGradient>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d2312"/><stop offset="1" stop-color="${p.edge}"/></linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<rect x="110" y="80" width="980" height="640" rx="28" fill="#0f2c15"/>
<rect x="140" y="110" width="920" height="580" rx="10" fill="${p.turf}" opacity="0.78"/>
${stripes("#04140a", 10, 140, 110, 920, 580, 0.25)}
${lines("#f1ecd0")}
<circle cx="150" cy="100" r="260" fill="url(#g1)"/><circle cx="1050" cy="100" r="260" fill="url(#g1)"/>
<circle cx="150" cy="700" r="260" fill="url(#g1)" opacity="0.7"/><circle cx="1050" cy="700" r="260" fill="url(#g1)" opacity="0.7"/>
<g fill="#fff6c8"><circle cx="150" cy="100" r="9"/><circle cx="1050" cy="100" r="9"/><circle cx="150" cy="700" r="9"/><circle cx="1050" cy="700" r="9"/></g>
</svg>`;
}

function goalEnd(p) {
  let rows = "";
  for (let i = 0; i < 8; i++) {
    const y = 420 + i * 48;
    rows += `<rect x="0" y="${y}" width="${W}" height="48" fill="${i % 2 ? p.turf : "#25693a"}"/>`;
  }
  let net = "";
  for (let x = 380; x <= 820; x += 22) net += `<line x1="${x}" y1="250" x2="${x}" y2="420" stroke="#fdf8e3" stroke-width="1.5" opacity="0.5"/>`;
  for (let y = 250; y <= 420; y += 22) net += `<line x1="380" y1="${y}" x2="820" y2="${y}" stroke="#fdf8e3" stroke-width="1.5" opacity="0.5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Illustration of a goal at the end of a five-a-side pitch">
<defs>${zellige("z", p.edge)}<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky}"/><stop offset="1" stop-color="#fbf5e0"/></linearGradient></defs>
<rect width="${W}" height="420" fill="url(#sky)"/><rect width="${W}" height="420" fill="url(#z)" opacity="0.7"/>
<rect x="0" y="360" width="${W}" height="60" fill="${p.edge}"/>
${rows}
${net}
<rect x="370" y="240" width="460" height="12" rx="4" fill="#fdf8e3"/><rect x="370" y="240" width="12" height="180" rx="4" fill="#fdf8e3"/><rect x="818" y="240" width="12" height="180" rx="4" fill="#fdf8e3"/>
<ellipse cx="600" cy="560" rx="34" ry="12" fill="#0b2a10" opacity="0.25"/><circle cx="600" cy="540" r="26" fill="#fdf8e3" stroke="#1b4721" stroke-width="3"/>
<path d="M600 520l12 9-4 14h-16l-4-14z" fill="#1b4721"/>
</svg>`;
}

mkdirSync("public/demo/pitches", { recursive: true });
for (const p of pitches) {
  writeFileSync(`public/demo/pitches/${p.slug}-1.svg`, dayTop(p));
  writeFileSync(`public/demo/pitches/${p.slug}-2.svg`, night(p));
  writeFileSync(`public/demo/pitches/${p.slug}-3.svg`, goalEnd(p));
}
console.log(`Generated ${pitches.length * 3} images`);
