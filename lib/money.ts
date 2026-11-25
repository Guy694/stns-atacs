const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";

/**
 * Parse a money amount from a number, a DB DECIMAL string ("145000.01") or CSV text
 * ("145,000.01", " 24000 ", "฿24,000", "24,000 บาท", Thai digits). Returns null when empty,
 * negative or not a plain decimal number, so callers decide whether that is an error.
 */
export function parseMoney(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  const text = String(value)
    .replace(/[๐-๙]/g, digit => String(THAI_DIGITS.indexOf(digit)))
    .replace(/บาท|฿|,|\s/g, "");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}
