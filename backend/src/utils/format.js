export function formatReceiptNumber(prefix, year, sequence) {
  return `${prefix}.${year}.${String(sequence).padStart(3, '0')}`;
}

export function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r;]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function toCsv(headers, rows) {
  const head = headers.map((header) => csvEscape(header.label)).join(',');
  const body = rows
    .map((row) => headers.map((header) => csvEscape(row[header.key])).join(','))
    .join('\n');
  return `${head}\n${body}`;
}
