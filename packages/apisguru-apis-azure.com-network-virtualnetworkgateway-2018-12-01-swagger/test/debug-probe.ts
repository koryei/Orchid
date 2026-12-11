/**
 * Hostile-input fixtures shared by the red-team suites.
 *
 * Everything here is inert test data: no fixture performs I/O and none of the
 * payloads is ever executed, they are only fed to the hardened SDK/MCP layers
 * so a regression test can prove the attack is refused or neutralised.
 */

import type { FetchLike } from "../src/index";

/** A `Response` carrying a JSON body. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** A fetch stub that records every requested URL. */
export function recordingFetch(handler: () => Response): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return handler();
  };
  return { fetch: fetchImpl, urls };
}

/** A JSON payload nested exactly `depth` levels deep. */
export function nested(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let index = 0; index < depth; index += 1) {
    const next: Record<string, unknown> = {};
    cursor.level = next;
    cursor = next;
  }
  return root;
}

/** Parse hostile JSON text into a plain value without any type assertion. */
export function hostile(text: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(text);
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }
  return parsed as Record<string, unknown>;
}
