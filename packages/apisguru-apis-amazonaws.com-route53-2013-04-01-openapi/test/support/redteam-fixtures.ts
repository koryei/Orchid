/** Shared fixtures for the hostile red-team regression suite. */

export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Fetch stand-in that records every request and answers with `{}`. */
export function recordingFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

/** Fetch stand-in that always fails with a message containing `message`. */
export function failingFetch(message: string): typeof globalThis.fetch {
  const impl = async (): Promise<Response> => {
    throw new Error(message);
  };
  return impl as unknown as typeof globalThis.fetch;
}

/** A credential-shaped value that must never survive into an error message. */
export const SECRET = "secret-token-value-123456";

/** Path traversal payloads, raw and percent-encoded. */
export const TRAVERSAL_PAYLOADS: readonly string[] = [
  "../",
  "../../etc/passwd",
  "..%2f..%2fetc%2fpasswd",
  "%2e%2e/%2e%2e/etc/passwd",
  "%252e%252e%252f%252e%252e%252fetc%252fpasswd",
  "..\\..\\windows",
  "%2Fadmin",
];

/** Origin-override payloads aimed at escaping the service host. */
export const ORIGIN_OVERRIDE_PAYLOADS: readonly string[] = [
  "//evil.example.com/x",
  "/\\evil.example.com/x",
  "https://evil.example.com/x",
  "/2013-04-01/hostedzone\r\nHost: evil.example.com",
  "/@evil.example.com/x",
];

/** Arbitrary JSON object produced by `JSON.parse`. */
export type JsonPayload = Record<string, unknown>;

/** Prototype pollution payloads, parsed from JSON so no type cast is needed. */
export const POLLUTION_PAYLOADS: readonly JsonPayload[] = [
  JSON.parse('{"__proto__":{"polluted":true}}') as JsonPayload,
  JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as JsonPayload,
  JSON.parse('{"nested":{"__proto__":{"polluted":true}}}') as JsonPayload,
];

/** Header injection payloads. */
export const HEADER_INJECTION: ReadonlyArray<{ name: string; value: string }> = [
  { name: "X-Trace", value: "a\r\nX-Injected: 1" },
  { name: "X-Trace", value: "a\nX-Injected: 1" },
  { name: "X-Trace", value: "a\u0000b" },
  { name: "X-Bad\r\nX-Injected", value: "1" },
];

/** Builds a payload nested `depth` levels deep. */
export function deepPayload(depth: number): JsonPayload {
  let value: unknown = 1;
  for (let i = 0; i < depth; i += 1) {
    value = { next: value };
  }
  return { root: value };
}
