const FORMULA_PREFIX_REGEX = /^[\s\u0000-\u001F]*[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CSV / Excel DDE payloads)
 * by prefixing cells starting with =, +, -, @, tab, or CR with a single quote.
 */
export function sanitizeSpreadsheetCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (FORMULA_PREFIX_REGEX.test(str)) {
    return `'${str}`;
  }
  return str;
}

