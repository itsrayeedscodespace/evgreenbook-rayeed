import fs from 'node:fs/promises';
import path from 'node:path';
import { parseCsv, toCsv } from './lib.mjs';

const reviewPath = path.join(process.cwd(), 'data/output/atlanta_black_owned_businesses.geocode-review.csv');
const headers = ['id','name','input_address','status','matched_address','latitude','longitude','confidence','approve','notes'];
const rows = parseCsv(await fs.readFile(reviewPath, 'utf8'), reviewPath);
let approved = 0;
for (const row of rows) {
  if (row.status === 'MATCH') { row.approve = 'YES'; approved++; }
}
await fs.writeFile(reviewPath, toCsv(rows, headers), 'utf8');
console.log(JSON.stringify({ approved, unchanged:rows.length - approved, reviewPath }, null, 2));
