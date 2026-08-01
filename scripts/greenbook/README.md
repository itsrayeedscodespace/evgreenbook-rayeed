# Greenbook business-data pipeline

1. Put new batches in `data/import/batches/` using the source CSV's headers.
2. Run `npm run data:prepare`.
3. Review both files in `data/output/`:
   - `atlanta_black_owned_businesses.cleaned.csv`
   - `atlanta_black_owned_businesses.review.xlsx`
4. Geocode locally with `npm run data:geocode`. The command resumes from `data/output/atlanta_black_owned_businesses.geocode-cache.json`. Use `-- --limit=10` for a small batch. Review `atlanta_black_owned_businesses.geocode-review.csv`; geocoding never uploads to Firestore.
   - To approve every automatic match: `npm run data:approve-geocodes`.
   - Dry-run approved coordinate updates: `npm run data:upload-geocodes`.
   - Upload only approved coordinates: `npm run data:upload-geocodes -- --commit`.
5. Test the uploader without writes: `npm run data:upload`.
6. Set `GOOGLE_APPLICATION_CREDENTIALS` to an authorized service-account JSON file. Optionally set `FIRESTORE_DATABASE_ID` and `GREENBOOK_COLLECTION` (defaults to `(default)` and `businesses`). Keep `FIRESTORE_DATABASE_ID` aligned with `firebase.json` and the database used by the mobile client.
7. Upload only after review: `npm run data:upload -- --commit`.

The source CSV is read-only. Generated files go to `data/output/`. Uploads use stable document IDs and merge semantics, so repeating an approved upload is idempotent.
