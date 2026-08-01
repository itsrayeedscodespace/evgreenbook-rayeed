import fs from 'node:fs/promises';
import path from 'node:path';
import { HEADERS, keyText, parseCsv, stableId, toCsv } from './lib.mjs';

const root = process.cwd();
const source = path.join(root, 'data/import/atlanta_black_owned_businesses.csv');
const batchDir = path.join(root, 'data/import/batches');
const outDir = path.join(root, 'data/output');
const categories = new Map(Object.entries({
  cafe:'Coffee Shop', 'coffee shop':'Coffee Shop', 'coffee and tea':'Coffee Shop',
  barber:'Barbershop', barbershop:'Barbershop', 'hair care':'Hair Salon',
  boutique:'Retail', 'fashion brand':'Retail', 'african retail':'Retail', 'african imports':'Retail', 'plant shop':'Retail',
  'boutique marketplace':'Marketplace', 'entrepreneur marketplace':'Marketplace', 'community marketplace':'Marketplace',
  'historic church':'Church', 'art gallery':'Art Gallery'
}));

function cleanText(value) {
  let text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (/[ÃÂâ]/.test(text)) {
    const repaired = Buffer.from(text, 'latin1').toString('utf8');
    if (!repaired.includes('\uFFFD')) text = repaired;
  }
  return text;
}
function normalize(row) {
  const out = Object.fromEntries(HEADERS.map(h => [h, cleanText(row[h])]));
  out.state = out.state.toUpperCase();
  out.zip = out.zip.match(/^\d{5}/)?.[0] ?? out.zip;
  out.category = categories.get(keyText(out.category)) ?? out.category;
  if (keyText(out.address) === keyText(out.city)) out.address = '';
  for (const k of ['latitude','longitude']) if (out[k] && !Number.isFinite(Number(out[k]))) throw new Error(`${out.name}: invalid ${k} '${out[k]}'`);
  if (!out.name || !out.city || !out.state || !out.category) throw new Error(`Required value missing: ${JSON.stringify(out)}`);
  return out;
}
function merge(a, b) {
  const result = { ...a };
  for (const h of HEADERS) if (!result[h] && b[h]) result[h] = b[h];
  if (b.verification_source && !keyText(result.verification_source).includes(keyText(b.verification_source))) {
    result.verification_source = [result.verification_source, b.verification_source].filter(Boolean).join(' / ');
  }
  return result;
}

const inputs = [{ file: source, label: 'original' }];
for (const name of (await fs.readdir(batchDir)).filter(x => x.endsWith('.csv')).sort()) inputs.push({ file: path.join(batchDir, name), label: name });
const accepted = []; const review = []; const exact = new Map(); const nameCity = new Map();
for (const input of inputs) {
  const rows = parseCsv(await fs.readFile(input.file, 'utf8'), input.file);
  rows.forEach((raw, i) => {
    const row = normalize(raw); const exactKey = `${keyText(row.name)}|${keyText(row.address)}|${keyText(row.city)}`; const looseKey = `${keyText(row.name)}|${keyText(row.city)}`;
    let index = exact.get(exactKey);
    if (index == null && (!row.address || nameCity.has(looseKey))) index = nameCity.get(looseKey);
    if (index != null) {
      accepted[index] = merge(accepted[index], row);
      review.push({ action:'MERGED_DUPLICATE', name:row.name, source:input.label, source_row:i + 2, matched_id:accepted[index].id, reason:'Same normalized name and address/city' });
    } else {
      row.id = stableId(row); index = accepted.push(row) - 1; exact.set(exactKey, index); if (!nameCity.has(looseKey)) nameCity.set(looseKey, index);
      review.push({ action:raw.__csv_repair ? 'KEPT_REPAIRED' : 'KEPT', name:row.name, source:input.label, source_row:i + 2, matched_id:row.id, reason:raw.__csv_repair || '' });
    }
  });
}
accepted.sort((a,b) => a.name.localeCompare(b.name));
await fs.mkdir(outDir, { recursive:true });
await fs.writeFile(path.join(outDir, 'atlanta_black_owned_businesses.cleaned.csv'), toCsv(accepted), 'utf8');
await fs.writeFile(path.join(outDir, 'atlanta_black_owned_businesses.review.csv'), toCsv(review, ['action','name','source','source_row','matched_id','reason']), 'utf8');
await fs.writeFile(path.join(outDir, 'atlanta_black_owned_businesses.firestore.json'), JSON.stringify(accepted, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ inputRows:review.length, outputRows:accepted.length, duplicatesMerged:review.filter(x=>x.action==='MERGED_DUPLICATE').length, outputDir:outDir }, null, 2));
