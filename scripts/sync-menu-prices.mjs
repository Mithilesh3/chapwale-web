// One-time menu price sync (owner-approved decision: keep the prices customers currently pay).
//
// Until now the website showed hard-coded Half/Full prices for 38 dishes, while Firestore held
// prices exactly 20% higher. The website now reads prices from Firestore only, so this script
// writes the current website prices into `menuItems` before the new code goes live.
//
// Usage (from the project root, with .env.local containing FIREBASE_ADMIN_*):
//   node scripts/sync-menu-prices.mjs            # dry run: shows what would change, writes nothing
//   node scripts/sync-menu-prices.mjs --apply    # writes the changes
//
// Only halfPrice, fullPrice, price, variants and updatedAt are changed, and only for dishes
// listed below. Running it twice is safe (already-correct dishes are skipped).

import fs from "node:fs";
import crypto from "node:crypto";

const CURRENT_SITE_PRICES = {
  "malai-chaap": { half: 149.5, full: 276 },
  "chatpata-chaap": { half: 138, full: 253 },
  "afghani-chaap": { half: 149.5, full: 276 },
  "kfc-latpata-chaap": { half: 161, full: 287.5 },
  "achari-chaap": { half: 138, full: 264.5 },
  "latpata-nagin-chaap": { half: 149.5, full: 264.5 },
  "amritsari-chaap": { half: 138, full: 264.5 },
  "jagga-daku-chaap": { half: 138, full: 264.5 },
  "chilli-chaap": { half: 138, full: 253 },
  "kfc-chaap": { half: 149.5, full: 253 },
  "paneer-tikka": { half: 138, full: 264.5 },
  "paneer-malai-tikka": { half: 149.5, full: 287.5 },
  "paneer-achari-tikka": { half: 138, full: 264.5 },
  "paneer-hariyali-tikka": { half: 149.5, full: 287.5 },
  "paneer-chilli-fry": { half: 138, full: 207 },
  "mushroom-chilli": { half: 149.5, full: 218.5 },
  "potato-chilli": { half: 126.5, full: 195.5 },
  "crispy-baby-corn-chilli": { half: 149.5, full: 241.5 },
  "honey-chilli-potato": { half: 80.5, full: 138 },
  "crispy-corn-chilli": { half: 126.5, full: 218.5 },
  "paneer-65": { half: 138, full: 253 },
  "paneer-kurkure": { half: 149.5, full: 287.5 },
  "veg-manchurian": { half: 103.5, full: 184 },
  "paneer-manchurian": { half: 126.5, full: 207 },
  "veg-chaap-rogan-josh": { half: 184, full: 345 },
  "kadhai-chaap": { half: 184, full: 345 },
  "chaap-do-pyaza": { half: 184, full: 345 },
  "soya-chaap-keema": { half: 184, full: 345 },
  "mix-veg-noodles": { half: 103.5, full: 195.5 },
  "paneer-noodles": { half: 92, full: 172.5 },
  "veg-noodles": { half: 69, full: 138 },
  "veg-hakka-noodles": { half: 103.5, full: 184 },
  "veg-chilli-garlic-noodles": { half: 92, full: 161 },
  "chaap-dum-biryani": { half: 138, full: 264.5 },
  "veg-fried-rice": { half: 69, full: 126.5 },
  "mix-veg-fried-rice": { half: 92, full: 172.5 },
  "paneer-fried-rice": { half: 92, full: 149.5 },
  "veg-chilli-garlic-rice": { half: 80.5, full: 172.5 },
};

const apply = process.argv.includes("--apply");

const env = {};
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = line.match(/^([A-Z_]+)=(.*)$/);
  if (match) env[match[1]] = match[2].replace(/^"|"$/g, "");
}

const projectId = env.FIREBASE_ADMIN_PROJECT_ID;
const privateKey = (env.FIREBASE_ADMIN_PRIVATE_KEY ?? "").split(String.fromCharCode(92) + "n").join("\n");
if (!projectId || !env.FIREBASE_ADMIN_CLIENT_EMAIL || !privateKey) {
  console.error("Missing FIREBASE_ADMIN_* values in .env.local");
  process.exit(1);
}

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
  iss: env.FIREBASE_ADMIN_CLIENT_EMAIL,
  scope: "https://www.googleapis.com/auth/datastore",
  aud: "https://oauth2.googleapis.com/token",
  iat: now,
  exp: now + 900,
})}`;
const assertion = `${unsigned}.${crypto.sign("RSA-SHA256", Buffer.from(unsigned), privateKey).toString("base64url")}`;
const token = await (
  await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  })
).json();
if (!token.access_token) {
  console.error("Could not authenticate with Firebase:", token.error);
  process.exit(1);
}

const headers = { Authorization: `Bearer ${token.access_token}`, "Content-Type": "application/json" };
const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
const slug = (name) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const num = (value) => Number(value?.doubleValue ?? value?.integerValue ?? 0);

const list = await (await fetch(`${base}/menuItems?pageSize=300`, { headers })).json();
const writes = [];
const seen = new Set();

for (const docRow of list.documents ?? []) {
  const fields = docRow.fields ?? {};
  const name = fields.name?.stringValue ?? "";
  const target = CURRENT_SITE_PRICES[slug(name)];
  if (!target) continue;
  seen.add(slug(name));

  const half = num(fields.halfPrice);
  const full = num(fields.fullPrice);
  if (Math.abs(half - target.half) < 0.005 && Math.abs(full - target.full) < 0.005) {
    console.log(`  ok        ${name}: already ₹${target.half} / ₹${target.full}`);
    continue;
  }

  const variants = (fields.variants?.arrayValue?.values ?? []).map((variant, index) => {
    const variantFields = { ...(variant.mapValue?.fields ?? {}) };
    variantFields.price = { doubleValue: index === 0 ? target.half : target.full };
    return { mapValue: { fields: variantFields } };
  });

  console.log(`  ${apply ? "update" : "would set"} ${name}: ₹${half} / ₹${full}  ->  ₹${target.half} / ₹${target.full}`);

  writes.push({
    update: {
      name: docRow.name,
      fields: {
        halfPrice: { doubleValue: target.half },
        fullPrice: { doubleValue: target.full },
        price: { doubleValue: Math.min(target.half, target.full) },
        variants: { arrayValue: { values: variants } },
      },
    },
    updateMask: { fieldPaths: ["halfPrice", "fullPrice", "price", "variants"] },
    updateTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }],
    currentDocument: { exists: true },
  });
}

const missing = Object.keys(CURRENT_SITE_PRICES).filter((key) => !seen.has(key));
if (missing.length > 0) {
  console.log(`\nNot found in Firestore (skipped): ${missing.join(", ")}`);
}

if (writes.length === 0) {
  console.log("\nNothing to change.");
  process.exit(0);
}

if (!apply) {
  console.log(`\nDry run: ${writes.length} dish(es) would be updated. Re-run with --apply to write.`);
  process.exit(0);
}

const response = await fetch(`${base}:commit`, { method: "POST", headers, body: JSON.stringify({ writes }) });
if (!response.ok) {
  console.error("Update failed:", await response.text());
  process.exit(1);
}
console.log(`\nUpdated ${writes.length} dish(es).`);
