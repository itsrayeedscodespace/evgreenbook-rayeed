import ExcelJS from 'exceljs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseCsv } from './lib.mjs';

const outDir = path.join(process.cwd(), 'data/output');
const cleaned = parseCsv(await fs.readFile(path.join(outDir, 'atlanta_black_owned_businesses.cleaned.csv'), 'utf8'));
const review = parseCsv(await fs.readFile(path.join(outDir, 'atlanta_black_owned_businesses.review.csv'), 'utf8'));
const wb = new ExcelJS.Workbook(); wb.creator = 'Greenbook data preparation'; wb.created = new Date();
for (const [name, rows] of [['Cleaned Businesses', cleaned], ['Cleanup Log', review]]) {
  const ws = wb.addWorksheet(name, { views:[{ state:'frozen', ySplit:1 }] });
  ws.columns = Object.keys(rows[0] ?? {}).map(key => ({ header:key, key, width:Math.min(42, Math.max(12, key.length + 2)) }));
  ws.addRows(rows); ws.autoFilter = { from:{ row:1, column:1 }, to:{ row:Math.max(1, ws.rowCount), column:ws.columnCount } };
  ws.getRow(1).font = { bold:true, color:{ argb:'FFFFFFFF' } }; ws.getRow(1).fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FF1B5E20' } };
  ws.getRow(1).alignment = { vertical:'middle' }; ws.getRow(1).height = 24;
  ws.eachRow((row, rowNumber) => { if (rowNumber > 1 && rowNumber % 2 === 0) row.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFF1F8E9' } }; });
  ws.columns.forEach(column => { let max = String(column.header).length; column.eachCell?.({ includeEmpty:false }, cell => { max = Math.max(max, String(cell.value ?? '').length); }); column.width = Math.min(42, Math.max(12, max + 2)); });
}
await wb.xlsx.writeFile(path.join(outDir, 'atlanta_black_owned_businesses.review.xlsx'));
console.log(`Created ${path.join(outDir, 'atlanta_black_owned_businesses.review.xlsx')}`);
