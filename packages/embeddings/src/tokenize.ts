/**
 * Tokenize source-ish text for lexical embedding. Splits on non-alphanumerics
 * AND on camelCase / snake_case boundaries so `getUserById` matches a query for
 * "user" or "get user". Everything is lowercased.
 */
export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (const raw of text.split(/[^A-Za-z0-9]+/)) {
    if (!raw) continue;
    // Split camelCase and digit boundaries into sub-words, keep the whole too.
    const parts = raw
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([A-Za-z])([0-9])/g, "$1 $2")
      .split(/\s+/);
    tokens.push(raw.toLowerCase());
    if (parts.length > 1) {
      for (const p of parts) if (p) tokens.push(p.toLowerCase());
    }
  }
  return tokens;
}
