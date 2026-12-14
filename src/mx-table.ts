/**
 * Hyperstack `.mx` Table Codec Primitive
 *
 * Domain-agnostic single-line `.mx` table parser & serializer matching HMLR's
 * `crates/hmlr-core/src/parser_mx.rs` (`MXParser::split_table_row`) grammar:
 * - Single-line rows (`| col1 | col2 |`)
 * - Escaped pipes (`\|` -> `|`) and escaped newlines (`\n` -> newline)
 * - Flat `parent` / `slot` / `layerz` + `@pin(x, y, layerz)` spatial coordinate helpers
 */

export interface MxPinCoords {
  x: number;
  y: number;
  layerz: number;
}

export interface MxTableData {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * Splits a single `.mx` table row on unescaped `|` delimiters and unescapes
 * `\|` -> `|`, `\n` -> newline, and `\\` -> `\`.
 */
export function splitMxTableRow(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed) return [];

  let start = 0;
  let end = trimmed.length;

  if (trimmed.startsWith('|')) {
    start = 1;
  }

  // Strip trailing unescaped '|'
  if (end > start && trimmed[end - 1] === '|') {
    let backslashes = 0;
    let idx = end - 2;
    while (idx >= start && trimmed[idx] === '\\') {
      backslashes++;
      idx--;
    }
    if (backslashes % 2 === 0) {
      end--;
    }
  }

  const cells: string[] = [];
  let current = '';

  for (let i = start; i < end; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && i + 1 < end) {
      const next = trimmed[i + 1];
      if (next === '|') {
        current += '|';
        i++;
        continue;
      }
      if (next === 'n') {
        current += '\n';
        i++;
        continue;
      }
      if (next === '\\') {
        current += '\\';
        i++;
        continue;
      }
    }
    if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  cells.push(current.trim());
  return cells;
}

/**
 * Escapes a single cell value for single-line `.mx` table storage.
 */
export function escapeMxCell(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Formats an array of cell values into a single-line `.mx` table row.
 */
export function formatMxTableRow(cells: string[]): string {
  return `| ${cells.map(escapeMxCell).join(' | ')} |`;
}

/**
 * Checks whether a line is a Markdown/MX table separator row (e.g. `| --- | :---: |`).
 */
export function isMxSeparatorRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c.trim()));
}

/**
 * Parses a `.mx` table block into headers and row objects.
 */
export function parseMxTable(input: string): MxTableData {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'));

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = splitMxTableRow(lines[0]);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitMxTableRow(lines[i]);
    if (i === 1 && isMxSeparatorRow(cells)) {
      continue;
    }
    const row: Record<string, string> = {};
    for (let col = 0; col < headers.length; col++) {
      row[headers[col]] = cells[col] ?? '';
    }
    rows.push(row);
  }

  return { headers, rows };
}

/**
 * Serializes headers and row records into a canonical single-line-per-row `.mx` table.
 */
export function serializeMxTable(headers: string[], rows: Record<string, string>[]): string {
  if (headers.length === 0) return '';
  const headerLine = formatMxTableRow(headers);
  const sepLine = `| ${headers.map(() => '---').join(' | ')} |`;
  const dataLines = rows.map((row) =>
    formatMxTableRow(headers.map((h) => row[h] ?? ''))
  );
  return [headerLine, sepLine, ...dataLines].join('\n');
}

/**
 * Parses `@pin(x, y, layerz)` spatial coordinate directive.
 */
export function parsePinDirective(raw: string): MxPinCoords | null {
  const m = raw.trim().match(/^@pin\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*(?:,\s*(-?\d+))?\s*\)$/);
  if (!m) return null;
  return {
    x: Number(m[1]),
    y: Number(m[2]),
    layerz: m[3] !== undefined ? Number(m[3]) : 0,
  };
}

/**
 * Formats spatial coordinates into `@pin(x, y, layerz)`.
 */
export function formatPinDirective(x: number, y: number, layerz: number = 0): string {
  return `@pin(${x}, ${y}, ${layerz})`;
}

/** Coerces a scalar value in `.mx` / `.fx` text without eval(). */
export function parseMxScalar(raw: string): any {
  const v = raw.trim();
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null') return null;
  if (/^-?(0|[1-9]\d*)(?:\.\d+)?$/.test(v)) return Number(v);
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) return v.slice(1, -1);
  return v;
}

/**
 * Parses either a JSON array or a `.mx` document/pipe-table response into uniform row records.
 */
export function parseMxDataRows(raw: string, contentType: string = ''): Record<string, any>[] {
  const trimmed = (raw || '').trim();
  if (!trimmed) return [];
  const isMxHeader = contentType.toLowerCase().includes('text/mx');
  if (!isMxHeader && (trimmed.startsWith('[') || trimmed.startsWith('{'))) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && Array.isArray(parsed.rows)) return parsed.rows;
      return [];
    } catch {
      // Fall through to .mx pipe-table decoding if JSON parse fails.
    }
  }

  let headers: string[] | null = null;
  const rows: Record<string, any>[] = [];
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('|')) continue;
    const cells = splitMxTableRow(line);
    if (!headers) {
      headers = cells;
      continue;
    }
    if (isMxSeparatorRow(cells)) continue;
    const row: Record<string, any> = {};
    for (let i = 0; i < headers.length; i++) {
      row[headers[i]] = parseMxScalar(cells[i] ?? '');
    }
    rows.push(row);
  }
  return rows;
}

function assignFxPath(root: Record<string, any>, dottedPath: string, value: any): void {
  const parts = dottedPath.split('.').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return;
  let cur = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const seg = parts[i];
    if (!cur[seg] || typeof cur[seg] !== 'object' || Array.isArray(cur[seg])) {
      cur[seg] = {};
    }
    cur = cur[seg];
  }
  cur[parts[parts.length - 1]] = value;
}

/**
 * Parses either JSON or declarative `.fx` policy text (`@fx`, `# comments`, sections, dotted keys).
 */
export function parseFxPolicy(source: string): Record<string, any> {
  const trimmed = (source || '').trim();
  if (!trimmed) return {};
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch {
      // Fall through to line-by-line .fx policy parser.
    }
  }

  const out: Record<string, any> = {};
  let section = '';
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const stripped = rawLine.trim();
    if (!stripped || stripped.startsWith('#') || stripped.startsWith('//') || stripped.startsWith('@fx')) continue;
    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent === 0 && !stripped.includes('.')) section = '';

    const colon = stripped.indexOf(':');
    if (colon <= 0) continue;
    const key = stripped.slice(0, colon).trim();
    const valRaw = stripped.slice(colon + 1).trim();

    if (!valRaw) {
      if (indent === 0) section = key;
      continue;
    }

    const fullPath = indent > 0 && section && !key.includes('.') ? `${section}.${key}` : key;
    const parsedVal = valRaw.startsWith('[') && valRaw.endsWith(']')
      ? valRaw.slice(1, -1).split(',').map((item) => parseMxScalar(item)).filter((item) => item !== '')
      : parseMxScalar(valRaw);
    assignFxPath(out, fullPath, parsedVal);
  }
  return out;
}
