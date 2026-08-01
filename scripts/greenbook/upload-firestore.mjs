import fs from 'node:fs/promises';
import path from 'node:path';
import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const commit = process.argv.includes('--commit');
const collectionName = process.env.GREENBOOK_COLLECTION || 'businesses';
// Keep this aligned with firebase.json and the mobile client, which both use
// the project's default Firestore database.
const databaseId = process.env.FIRESTORE_DATABASE_ID || '(default)';
const projectId = process.env.GOOGLE_CLOUD_PROJECT;
if (!projectId) throw new Error('Set GOOGLE_CLOUD_PROJECT to your Firebase project ID.');
const data = JSON.parse(await fs.readFile(path.join(process.cwd(), 'data/output/atlanta_black_owned_businesses.firestore.json'), 'utf8'));
console.log(`${commit ? 'COMMIT' : 'DRY RUN'}: ${data.length} documents -> ${projectId}/${databaseId}/${collectionName}`);
if (!commit) { console.log('No writes made. Re-run with --commit after reviewing the CSV/XLSX outputs.'); process.exit(0); }
const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
const credential = credentialsPath ? cert(JSON.parse(await fs.readFile(credentialsPath, 'utf8'))) : applicationDefault();
const app = getApps()[0] ?? initializeApp({ credential, projectId }); const db = getFirestore(app, databaseId);
let written = 0;
for (let start = 0; start < data.length; start += 400) {
  const batch = db.batch();
  for (const row of data.slice(start, start + 400)) {
    const payload = Object.fromEntries(Object.entries(row).filter(([,v]) => v !== ''));
    payload.updated_at = FieldValue.serverTimestamp(); payload.import_source = 'atlanta_black_owned_businesses.cleaned.csv';
    batch.set(db.collection(collectionName).doc(row.id), payload, { merge:true });
  }
  await batch.commit(); written += Math.min(400, data.length - start); console.log(`Written ${written}/${data.length}`);
}
console.log(`Upload complete: ${written} documents.`);
