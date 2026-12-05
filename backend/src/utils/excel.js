import ExcelJS from 'exceljs';

const HEADER_FILL = null;
const HEADER_TEXT = 'FFDCD3C1';
const BORDER_COLOR = 'FFDCD3C1';
const HEADER_PLAIN_TEXT = 'FF1B1B1B';

export function createWorkbook() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SIBAYAR';
  workbook.created = new Date();
  return workbook;
}

export function addSheet(workbook, { name, columns, rows = [], emptyMessage = null, headerFill = HEADER_FILL }) {
  const worksheet = workbook.addWorksheet(name, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  worksheet.columns = columns.map((column) => ({
    header: column.header,
    key: column.key,
    width: column.width || 18,
    style: column.numFmt ? { numFmt: column.numFmt } : undefined,
  }));

  rows.forEach((row) => worksheet.addRow(row));

  const headerRow = worksheet.getRow(1);
  headerRow.height = 24;
  headerRow.font = { bold: true, color: { argb: headerFill ? HEADER_TEXT : HEADER_PLAIN_TEXT } };
  if (headerFill) {
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: headerFill },
    };
  }
  headerRow.alignment = { vertical: 'middle' };

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    row.alignment = { vertical: 'middle' };
    row.eachCell((cell) => {
      cell.border = { bottom: { style: 'hair', color: { argb: BORDER_COLOR } } };
    });
  });

  if (columns.length > 0) {
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: columns.length },
    };
  }

  if (rows.length === 0 && emptyMessage) {
    const row = worksheet.addRow([emptyMessage]);
    row.font = { italic: true, color: { argb: 'FF7A7A7A' } };
  }

  return worksheet;
}

export function addInstructions(workbook, lines, title = 'Petunjuk') {
  const worksheet = workbook.addWorksheet(title);
  worksheet.getColumn(1).width = 100;
  lines.forEach((line, index) => {
    const row = worksheet.addRow([line]);
    row.alignment = { wrapText: true, vertical: 'top' };
    if (index === 0) row.font = { bold: true, size: 13 };
  });
  return worksheet;
}

export async function sendWorkbook(workbook, res, filename) {
  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.byteLength);
  res.send(Buffer.from(buffer));
}

function cellText(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    if (Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join('');
    }
    if (value.text !== undefined) return String(value.text);
    if (value.result !== undefined) return String(value.result);
    if (value.hyperlink !== undefined) return String(value.hyperlink);
    return '';
  }
  return String(value);
}

export function normalizeHeader(value) {
  return cellText(value).toLowerCase().replace(/[^a-z0-9]/g, '');
}

export async function readSheetRows(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return { headers: [], rows: [] };

  const headerRow = worksheet.getRow(1);
  const headers = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, columnNumber) => {
    headers[columnNumber] = normalizeHeader(cell.value);
  });

  const rows = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const values = {};
    let hasValue = false;
    headers.forEach((header, columnNumber) => {
      if (!header) return;
      const text = cellText(row.getCell(columnNumber).value).trim();
      values[header] = text;
      if (text) hasValue = true;
    });
    if (hasValue) rows.push({ rowNumber, values });
  });

  return { headers: headers.filter(Boolean), rows };
}

export function pick(values, keys) {
  for (const key of keys) {
    if (values[key] !== undefined && values[key] !== '') return values[key];
  }
  return '';
}
