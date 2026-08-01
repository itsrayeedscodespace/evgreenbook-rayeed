import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import { toCsv } from './lib.mjs';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });
dotenv.config({ path: path.join(process.cwd(), '.env') });

const root = process.cwd();
const outputDir = path.join(root, 'data/output');
const inputPath = path.join(outputDir, 'atlanta_black_owned_businesses.firestore.json');
const cachePath = path.join(outputDir, 'atlanta_black_owned_businesses.geocode-cache.json');
const reviewPath = path.join(outputDir, 'atlanta_black_owned_businesses.geocode-review.csv');
const candidatesPath = path.join(outputDir, 'atlanta_black_owned_businesses.geocode-candidates.json');
const apiKey = process.env.EXPO_PUBLIC_OPEN_ROUTE;
const limitArg = process.argv.find((value) => value.startsWith('--limit='));
const requestLimit = limitArg ? Number(limitArg.split('=')[1]) : Number.POSITIVE_INFINITY;
const delayArg = process.argv.find((value) => value.startsWith('--delay-ms='));
const delayMs = delayArg ? Math.max(250, Number(delayArg.split('=')[1])) : 1100;
const retryErrors = process.argv.includes('--retry-errors');

if (!apiKey) throw new Error('EXPO_PUBLIC_OPEN_ROUTE is missing from .env.local or .env');
if (!(requestLimit > 0)) throw new Error('--limit must be a positive number');

const businesses = JSON.parse(await fs.readFile(inputPath, 'utf8'));
let cache = {};
try { cache = JSON.parse(await fs.readFile(cachePath, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const queryFor = (business) => [business.address, business.city, business.state, business.zip].filter(Boolean).join(', ');

async function save() {
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(cachePath, JSON.stringify(cache, null, 2) + '\n', 'utf8');
  const review = businesses.map((business) => {
    const result = cache[business.id];
    const noAddress = !business.address || /^(atlanta|online|mobile service|multiple(?: atlanta)? locations|west end)$/i.test(business.address);
    return {
      id: business.id,
      name: business.name,
      input_address: queryFor(business),
      status: result?.status ?? (noAddress ? 'MANUAL_REQUIRED' : 'PENDING'),
      matched_address: result?.matchedAddress ?? '',
      latitude: result?.latitude ?? '',
      longitude: result?.longitude ?? '',
      confidence: result?.confidence ?? '',
      approve: '',
      notes: result?.message ?? (noAddress ? 'Address is not specific enough for automatic geocoding' : ''),
    };
  });
  await fs.writeFile(reviewPath, toCsv(review, ['id','name','input_address','status','matched_address','latitude','longitude','confidence','approve','notes']), 'utf8');
  const candidates = review.filter((row) => row.status === 'MATCH').map((row) => ({ id: row.id, latitude: Number(row.latitude), longitude: Number(row.longitude), matched_address: row.matched_address, confidence: row.confidence }));
  await fs.writeFile(candidatesPath, JSON.stringify(candidates, null, 2) + '\n', 'utf8');
}

let requested = 0;
for (const business of businesses) {
  const cached = cache[business.id];
  if ((cached && !(retryErrors && cached.status === 'ERROR')) || requested >= requestLimit) continue;
  const query = queryFor(business);
  if (!business.address || /^(atlanta|online|mobile service|multiple(?: atlanta)? locations|west end)$/i.test(business.address)) continue;
  const url = new URL('https://api.openrouteservice.org/geocode/search');
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('text', query);
  url.searchParams.set('boundary.country', 'USA');
  url.searchParams.set('size', '1');
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (response.status === 429) {
      await save();
      console.warn('OpenRouteService quota reached. Progress is saved; rerun the same command later.');
      break;
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`);
    const body = await response.json();
    const feature = body.features?.[0];
    const [longitude, latitude] = feature?.geometry?.coordinates ?? [];
    cache[business.id] = Number.isFinite(latitude) && Number.isFinite(longitude)
      ? { status:'MATCH', latitude, longitude, matchedAddress:feature.properties?.label ?? '', confidence:feature.properties?.confidence ?? '', query, checkedAt:new Date().toISOString() }
      : { status:'NO_MATCH', query, message:'No geocoding result', checkedAt:new Date().toISOString() };
  } catch (error) {
    cache[business.id] = { status:'ERROR', query, message:error instanceof Error ? error.message : String(error), checkedAt:new Date().toISOString() };
  }
  requested++;
  await save();
  console.log(`${requested}: ${business.name} -> ${cache[business.id].status}`);
  await wait(delayMs);
}

await save();
const completed = Object.keys(cache).length;
const matches = Object.values(cache).filter((result) => result.status === 'MATCH').length;
console.log(JSON.stringify({ total:businesses.length, cached:completed, matches, requestsThisRun:requested, reviewPath, candidatesPath }, null, 2));
