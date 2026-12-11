/**
 * Defence-in-depth wrappers around the SDK transport.
 *
 * `secureFetch` screens every outgoing request before it leaves the process:
 * the URL must stay on the configured origin with no traversal, header names
 * and values must be free of CRLF/NUL, and JSON bodies must be bounded, not
 * deeply nested and free of prototype-polluting keys. Transport errors are
 * redacted so a token can never surface in a message or log.
 */
import { CodePipelineClient, type CodePipelineClientConfig } from "./client";
import { redactSecrets } from "./auth";
import {
  MAX_PAYLOAD_CHARS,
  assertPayloadSize,
  assertSafeHeader,
  assertSafeHeaders,
  assertSafeJson,
} from "./safety";
import { assertSafePath } from "./url";

function headerEntries(headers: HeadersInit | undefined): Array<[string, string]> {
  if (headers === undefined) {
    return [];
  }
  if (headers instanceof Headers) {
    return Array.from(headers.entries());
  }
  if (Array.isArray(headers)) {
    return headers.map((pair): [string, string] => [String(pair[0]), String(pair[1])]);
  }
  return Object.entries(headers);
}

/**
 * Wraps a fetch implementation with origin, header, payload and error-message
 * guards.
 */
export function secureFetch(inner: typeof globalThis.fetch): typeof globalThis.fetch {
  const guarded = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const target =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    let url: URL;
    try {
      url = new URL(target);
    } catch {
      throw new Error("Refusing to send a request to an unparseable URL");
    }
    assertSafePath(url.pathname);
    for (const [name, value] of headerEntries(init?.headers)) {
      assertSafeHeader(name, value);
    }
    const body = init?.body;
    if (typeof body === "string" && body.length > 0) {
      assertPayloadSize(body);
      let parsed: unknown;
      try {
        parsed = JSON.parse(body) as unknown;
      } catch {
        throw new Error("Rejected request body: malformed JSON");
      }
      assertSafeJson(parsed);
    }
    try {
      return await inner(input, init);
    } catch (error) {
      const raw = error instanceof Error ? error.message : "request failed";
      throw new Error(redactSecrets(raw));
    }
  };
  return guarded as typeof globalThis.fetch;
}

/**
 * Creates a client whose transport is screened by {@link secureFetch} and
 * whose configured headers are validated before they reach `Headers`.
 *
 * @throws Error when a configured header carries CRLF/NUL or an invalid name.
 */
export function createSecureClient(config: CodePipelineClientConfig = {}): CodePipelineClient {
  assertSafeHeaders(config.headers);
  const base = config.fetch ?? globalThis.fetch;
  return new CodePipelineClient({ ...config, fetch: secureFetch(base) });
}

/**
 * Screens a raw MCP tool input before it reaches a Zod schema or handler.
 *
 * @throws Error when the input is unbounded, too deep or pollutes prototypes.
 */
export function assertSafeToolInput(input: unknown): void {
  assertSafeJson(input);
  const serialized = JSON.stringify(input);
  assertPayloadSize(serialized === undefined ? "" : serialized, MAX_PAYLOAD_CHARS);
}
