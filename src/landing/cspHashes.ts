/** Inline <script> elements the browser runs: no src, and not a data block such as JSON-LD. */
const EXECUTABLE_INLINE_SCRIPT =
  /<script(?![^>]*\bsrc=)(?![^>]*\btype="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/g;

/** CSP source expressions ('sha256-…') that allow the inline scripts of `html` and nothing else. */
export function inlineScriptHashes(html: string): string[] {
  return [...html.matchAll(EXECUTABLE_INLINE_SCRIPT)].map((match) => {
    const digest = new Bun.CryptoHasher("sha256")
      .update(match[1] ?? "")
      .digest("base64");
    return `'sha256-${digest}'`;
  });
}

/** The hashes of `html` that the Content-Security-Policy in `policyText` does not list yet. */
export function hashesMissingFromPolicy(
  html: string,
  policyText: string,
): string[] {
  return inlineScriptHashes(html).filter((hash) => !policyText.includes(hash));
}
