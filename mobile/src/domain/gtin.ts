/**
 * Barcode helpers. UPC-A (12 digits) and EAN-13 with a leading zero are the same product;
 * scanners report either form, so compare on the code without leading zeros.
 */
export function digitsOnly(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function canonicalGtin(raw: string): string {
  return digitsOnly(raw).replace(/^0+/, '');
}

export function sameGtin(a: string | undefined | null, b: string | undefined | null): boolean {
  if (!a || !b) return false;
  const left = canonicalGtin(a);
  return left.length >= 6 && left === canonicalGtin(b);
}

/** True when the GS1 check digit is valid (EAN-8, UPC-A, EAN-13, GTIN-14). */
export function validGtin(raw: string): boolean {
  const code = digitsOnly(raw);
  if (![8, 12, 13, 14].includes(code.length)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop() as number;
  const sum = digits.reverse().reduce((acc, digit, index) => acc + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}
