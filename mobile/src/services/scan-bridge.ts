/** Hands a scanned code back to the screen that opened the scanner in "pick" mode. */
let pending: ((code: string) => void) | null = null;

export function awaitScan(onCode: (code: string) => void) {
  pending = onCode;
}

export function deliverScan(code: string): boolean {
  const handler = pending;
  pending = null;
  if (!handler) return false;
  handler(code);
  return true;
}

export function cancelScan() {
  pending = null;
}
