// Turning pasted text and spreadsheets into participants: { name, bibNumber }.

const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g; // WhatsApp sprinkles these around
const BIB = '[A-Za-z]{0,4}-?\\d+[A-Za-z]?';
const BIB_ONLY = new RegExp(`^${BIB}$`);
const BIB_THEN_NAME = new RegExp(`^(${BIB})(?:\\s*[-–:,;|]\\s*|\\s+)(.+)$`);
const HAS_WORD = /\p{L}{2}/u;

// Some raw exports repeat the column label inside every cell ("Nama BIB: Reginaldo").
const LABEL_PREFIX = /^\s*(nama\s*bib|bib\s*name|no\.?\s*bib|nomor\s*bib|bib\s*no|bib\s*number|nama)\s*[:-]\s*/i;
export const stripLabel = (value) => String(value ?? '').trim().replace(LABEL_PREFIX, '').trim();

const clean = (value) => stripLabel(value).replace(/\s+/g, ' ');

const parseLine = (raw, useBib) => {
  const cells = raw.replace(INVISIBLE, '').split('\t').map((c) => c.trim()).filter(Boolean);

  // Copied from a spreadsheet: several cells on one line.
  if (cells.length > 1) {
    const nameAt = cells.findIndex((c) => HAS_WORD.test(c) && !BIB_ONLY.test(c));
    if (nameAt === -1) return { name: clean(cells.join(' ')), bibNumber: '' };
    const bib = useBib ? cells.slice(0, nameAt).reverse().find((c) => BIB_ONLY.test(c)) : '';
    return { name: clean(cells[nameAt]), bibNumber: bib || '' };
  }

  // One entry per line, possibly with a bullet or a list number ("1. Budi").
  const line = (cells[0] || '').replace(/^[-–•*]\s*/, '').replace(/^\d+[.)]\s*(?=\S)/, '');
  if (useBib) {
    const match = line.match(BIB_THEN_NAME);
    return match ? { bibNumber: match[1], name: clean(match[2]) } : { bibNumber: '', name: clean(line) };
  }
  return { name: clean(line.replace(/^\d+\s*[-:]?\s+(?=\p{L})/u, '')), bibNumber: '' };
};

export const parseNameList = (text, useBib) => text
  .split(/\r?\n/)
  .map((line) => parseLine(line, useBib))
  .filter((p) => /[\p{L}\d]/u.test(p.name));

const keyOf = (p) => `${p.bibNumber || ''}|${p.name}`.toLowerCase();

// Splits a list into entries that are new and entries that already exist (or repeat in the list).
export const splitDuplicates = (people, existing) => {
  const seen = new Set(existing.map(keyOf));
  const fresh = [];
  const duplicates = [];
  for (const person of people) {
    const key = keyOf(person);
    (seen.has(key) ? duplicates : fresh).push(person);
    seen.add(key);
  }
  return { fresh, duplicates };
};

export const toParticipants = (people) => {
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return people.map(({ name, bibNumber }, i) => ({ id: `p-${stamp}-${i}`, name, bibNumber: bibNumber || '', isPresent: true }));
};

/* ===== Spreadsheets ===== */

const BIB_HEADERS = [/nomor\s*bib/, /no\.?\s*bib/, /bib\s*no/, /bib\s*num/, /^bib$/, /race\s*number/, /no\s*peserta/];
const NAME_HEADERS = [/nama\s*bib/, /bib\s*name/, /nama\s*peserta/, /nama\s*lengkap/, /^nama$/, /^name$/, /nama/, /nick\s*name/, /^peserta$/];
const OTHER_HEADERS = [/^no\.?$/, /^nomor$/, /instansi|alamat|email|e-mail|telepon|telp|hp|whatsapp|kategori|category|gender|kelamin|umur|ukuran|size|waktu|timestamp|kota/];

const headerText = (cell) => String(cell ?? '').toLowerCase().trim();
const findHeader = (headers, patterns) => {
  for (const pattern of patterns) {
    const index = headers.findIndex((h) => pattern.test(headerText(h)));
    if (index !== -1) return index;
  }
  return -1;
};

const hasContent = (cell) => cell !== '' && cell !== null && cell !== undefined;

// [{ name, rows }] for every non-empty sheet of a .csv, .xlsx or .xls file.
export const readSheets = async (file) => {
  const extension = file.name.split('.').pop().toLowerCase();
  let sheets;
  if (extension === 'csv') {
    const { default: Papa } = await import('papaparse');
    const rows = await new Promise((complete, error) => {
      Papa.parse(file, { complete: (result) => complete(result.data), error });
    });
    sheets = [{ name: file.name, rows }];
  } else {
    const XLSX = await import('xlsx');
    const book = XLSX.read(await file.arrayBuffer());
    sheets = book.SheetNames.map((name) => ({ name, rows: XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1 }) }));
  }
  return sheets
    .map((s) => ({ ...s, rows: s.rows.map((row) => Array.from(row)).filter((row) => row.some(hasContent)) }))
    .filter((s) => s.rows.length > 0);
};

// Best guess for which columns to use; the user can correct all of it in the import dialog.
export const guessColumns = ({ rows }) => {
  const [first] = rows;
  const width = Math.max(...rows.slice(0, 50).map((row) => row.length));
  const hasHeader = rows.length > 1 && findHeader(first, [...BIB_HEADERS, ...NAME_HEADERS, ...OTHER_HEADERS]) !== -1;
  if (hasHeader) {
    const nameIndex = findHeader(first, NAME_HEADERS);
    return { width, hasHeader, nameIndex: nameIndex === -1 && width === 1 ? 0 : nameIndex, bibIndex: findHeader(first, BIB_HEADERS) };
  }
  // No titles: the name column is the one that mostly contains words, the BIB column the codes.
  const sample = rows.slice(0, 50);
  const share = (index, test) => sample.filter((row) => test(String(row[index] ?? '').trim())).length / sample.length;
  const columns = Array.from({ length: width }, (_, i) => i);
  const nameIndex = columns.find((i) => share(i, (v) => HAS_WORD.test(v) && !BIB_ONLY.test(v)) > 0.6) ?? (width === 1 ? 0 : -1);
  const bibIndex = columns.findLast((i) => i < nameIndex && share(i, (v) => BIB_ONLY.test(v)) > 0.8) ?? -1;
  return { width, hasHeader, nameIndex, bibIndex };
};

export const columnLabel = (sheet, index) => {
  const title = sheet.hasHeader ? String(sheet.rows[0][index] ?? '').trim() : '';
  const example = String(sheet.rows[sheet.hasHeader ? 1 : 0]?.[index] ?? '').trim().slice(0, 24);
  return `${title || `Kolom ${index + 1}`}${example ? ` (${example})` : ''}`;
};

export const peopleFromSheet = (sheet, useBib) => {
  if (sheet.nameIndex === -1) return [];
  return sheet.rows
    .slice(sheet.hasHeader ? 1 : 0)
    .map((row) => ({
      name: clean(String(row[sheet.nameIndex] ?? '').replace(INVISIBLE, '')),
      bibNumber: useBib && sheet.bibIndex !== -1 ? stripLabel(row[sheet.bibIndex]) : '',
    }))
    .filter((p) => p.name);
};
