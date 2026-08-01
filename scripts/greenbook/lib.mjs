import { createHash } from 'node:crypto';

export const HEADERS = ['id','name','address','city','state','zip','category','website','ownership_status','verification_source','latitude','longitude'];

export function parseCsv(text, source = 'CSV') {
  const rows = []; let row = []; let field = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (quoted) throw new Error(`${source}: unterminated quoted field`);
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  const headers = rows.shift()?.map(x => x.trim().replace(/^\uFEFF/, '')) ?? [];
  if (!headers.length) throw new Error(`${source}: missing header row`);
  return rows.filter(r => r.some(Boolean)).map((originalValues, index) => {
    let values = originalValues; let repair = '';
    // A common malformed export leaves a comma-containing business name unquoted.
    // Repair only the unambiguous case where all surplus cells occur before the address.
    if (values.length > headers.length && headers[0] === 'name' && headers[1] === 'address') {
      const surplus = values.length - headers.length;
      const candidateAddress = values[surplus + 1];
      if (/^\d+\s/.test(candidateAddress)) {
        values = [values.slice(0, surplus + 1).join(', '), ...values.slice(surplus + 1)];
        repair = `Joined ${surplus + 1} unquoted name fragments`;
      }
    }
    // Some appended batches use the documented seven-column compact schema:
    // name,address,city,state,zip,category,ownership_status.
    if (values.length === 7 && headers.join(',') === 'name,address,city,state,zip,category,website,ownership_status,verification_source,latitude,longitude') {
      values = [...values.slice(0, 6), '', values[6], '', '', ''];
      repair = 'Expanded compact 7-column row to the 11-column schema';
    }
    if (values.length !== headers.length) throw new Error(`${source}:${index + 2}: expected ${headers.length} columns, found ${values.length}`);
    const result = Object.fromEntries(headers.map((h, i) => [h, values[i].trim()]));
    if (repair) result.__csv_repair = repair;
    return result;
  });
}

export function csvCell(value) {
  const s = value == null ? '' : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
export function toCsv(rows, headers = HEADERS) {
  return [headers.join(','), ...rows.map(r => headers.map(h => csvCell(r[h])).join(','))].join('\r\n') + '\r\n';
}
export function keyText(value) { return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
export function stableId(row) {
  const seed = `${keyText(row.name)}|${keyText(row.address || row.city)}|${keyText(row.state)}`;
  return `atl_${createHash('sha256').update(seed).digest('hex').slice(0, 16)}`;
}
