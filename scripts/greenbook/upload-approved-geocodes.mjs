import fs from 'node:fs/promises';
import path from 'node:path';
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { parseCsv } from './lib.mjs';

const commit = process.argv.includes('--commit');
const reviewPath = path.join(process.cwd(), 'data/output/atlanta_black_owned_businesses.geocode-review.csv');
const collectionName = process.env.GREENBOOK_COLLECTION || 'businesses';
const databaseId = process.env.FIRESTORE_DATABASE_ID || '(default)';
const projectId = process.env.GOOGLE_CLOUD_PROJECT;
if (!projectId) throw new Error('Set GOOGLE_CLOUD_PROJECT to your Firebase project ID.');
const rows = parseCsv(await fs.readFile(reviewPath, 'utf8'), reviewPath);
const approved = rows.filter((row) => row.status === 'MATCH' && row.approve.toUpperCase() === 'YES');

for (const row of approved) {
  const latitude = Number(row.latitude); const longitude = Number(row.longitude);
  if (!row.id || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error(`Invalid approved coordinates for ${row.id || row.name}`);
  }
}
console.log(`${commit ? 'COMMIT' : 'DRY RUN'}: ${approved.length} approved coordinate updates -> ${projectId}/${databaseId}/${collectionName}`);
if (!commit) { console.log('No writes made. Re-run with --commit to update only these approved documents.'); process.exit(0); }

const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
const credential = credentialsPath ? cert(JSON.parse(await fs.readFile(credentialsPath, 'utf8'))) : applicationDefault();
const app = getApps()[0] ?? initializeApp({ credential, projectId });
const db = getFirestore(app, databaseId);
let written = 0;
for (let start = 0; start < approved.length; start += 400) {
  const batch = db.batch();
  for (const row of approved.slice(start, start + 400)) {
    batch.update(db.collection(collectionName).doc(row.id), {
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      geocode_matched_address: row.matched_address,
      geocode_confidence: row.confidence ? Number(row.confidence) : null,
      geocode_provider: 'OpenRouteService',
      geocoded_at: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
  written += Math.min(400, approved.length - start);
  console.log(`Written ${written}/${approved.length}`);
}
console.log(`Coordinate upload complete: ${written} documents.`);
