import { describe, expect, test } from "bun:test";
import { NumbersApiError, NumbersClient, buildUrl, encodeForm } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool, refreshAuthorizationOnce } from "../src/mcp";
import {
  MAX_PATH_PARAM_LENGTH,
  assertHeaderValue,
  assertSafePayload,
  parseBaseUrl,
  redactSecrets,
  redactUrl,
} from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const AUTH_HEADER = "Basic dGVzdDp0ZXN0";
const BUNDLE_SID = "BU00000000000000000000000000000001";

function makeClient(fetchImpl: typeof globalThis.fetch, baseUrl = "https://numbers.twilio.com"): NumbersClient {
  return new NumbersClient({ baseUrl, authorization: AUTH_HEADER, fetch: fetchImpl, maxRetries: 0, baseDelayMs: 1 });
}

/** Builds a nested object of the requested depth without writing it by hand. */
function deeplyNested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i++) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects a non-http base URL before any request is made", () => {
    expect(() => parseBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    expect(() => new NumbersClient({ baseUrl: "ftp://evil.example", fetch, maxRetries: 0 })).toThrow("Unsupported protocol");
    expect(() => buildUrl("file:///etc/passwd", "/v2/RegulatoryCompliance/Bundles")).toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });

  test("rejects a base URL that embeds credentials or a smuggled host", () => {
    expect(() => parseBaseUrl("https://user:secret@evil.example")).toThrow("must not embed credentials");
    expect(() => parseBaseUrl("https://numbers.twilio.com?next=https://evil.example")).toThrow("query string");
    expect(() => parseBaseUrl("https://numbers.twilio.com#@evil.example")).toThrow("fragment");
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    expect(() => new NumbersClient({ baseUrl: "http://numbers.twilio.com@evil.example", fetch, maxRetries: 0 })).toThrow(
      "must not embed credentials"
    );
    expect(calls).toHaveLength(0);
  });

  test("refuses an absolute-URL path parameter that would override the origin", () => {
    expect(() =>
      buildUrl("https://numbers.twilio.com", "/v2/HostedNumber/Orders/{Sid}", { Sid: "//evil.example/x" })
    ).toThrow();
    expect(() =>
      buildUrl("https://numbers.twilio.com", "/v2/HostedNumber/Orders/{Sid}", { Sid: "https://evil.example" })
    ).toThrow();
  });
});

describe("redteam: path traversal and separator injection", () => {
  test("rejects dot-dot, encoded dots and encoded slashes in path parameters", () => {
    const template = "/v2/RegulatoryCompliance/Bundles/{Sid}";
    for (const attack of ["../../admin", "..", "%2e%2e%2fadmin", "a%2fb", "a/b", "a\\b", "a#b", "a?b=c"]) {
      expect(() => buildUrl("https://numbers.twilio.com", template, { Sid: attack })).toThrow();
    }
  });

  test("rejects control characters and oversized path parameters", () => {
    const template = "/v2/RegulatoryCompliance/Bundles/{Sid}";
    expect(() => buildUrl("https://numbers.twilio.com", template, { Sid: "BU1\r\nX-Injected: 1" })).toThrow();
    expect(() => buildUrl("https://numbers.twilio.com", template, { Sid: "BU1\u0000" })).toThrow();
    expect(() => buildUrl("https://numbers.twilio.com", template, { Sid: "A".repeat(MAX_PATH_PARAM_LENGTH + 1) })).toThrow();
  });

  test("keeps a legitimate SID on the configured origin", () => {
    expect(buildUrl("https://numbers.twilio.com", "/v2/RegulatoryCompliance/Bundles/{Sid}", { Sid: BUNDLE_SID })).toBe(
      `https://numbers.twilio.com/v2/RegulatoryCompliance/Bundles/${BUNDLE_SID}`
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in a query object", () => {
    const polluted = JSON.parse('{"PageSize":10,"__proto__":{"isAdmin":true}}') as object;
    expect(() => buildUrl("https://numbers.twilio.com", "/v2/RegulatoryCompliance/Bundles", undefined, polluted)).toThrow(
      "__proto__"
    );
    const nested = JSON.parse('{"filter":{"constructor":{"prototype":{"isAdmin":true}}}}') as object;
    expect(() =>
      buildUrl("https://numbers.twilio.com", "/v2/RegulatoryCompliance/Bundles", undefined, nested)
    ).toThrow();
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects prototype keys smuggled through a form body", () => {
    const form = JSON.parse('{"FriendlyName":"EU","__proto__":{"polluted":true}}') as object;
    expect(() => encodeForm(form)).toThrow("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects prototype keys inside MCP tool arguments", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const args = JSON.parse('{"Sid":"BU00000000000000000000000000000001","__proto__":{"isAdmin":true}}') as unknown;
    await expect(callMcpTool("fetch_bundle", args, client)).rejects.toThrow();
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in a header value", () => {
    expect(() => assertHeaderValue("X-Trace", "abc\r\nSet-Cookie: session=1")).toThrow("control characters");
    expect(() => assertHeaderValue("X-Trace", "abc\nInjected: 1")).toThrow("control characters");
    expect(() => assertHeaderValue("X-Trace", "abc\u0000")).toThrow("control characters");
  });

  test("rejects an invalid header name", () => {
    expect(() => assertHeaderValue("X Bad Name", "value")).toThrow("invalid name");
    expect(() => assertHeaderValue("X-Trace: injected", "value")).toThrow("invalid name");
  });

  test("refuses CRLF in the auth token and never echoes it", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new NumbersClient({ authorization: "Basic abc\r\nX-Evil: 1", fetch, maxRetries: 0 });
    await expect(client.fetchBundle(BUNDLE_SID)).rejects.toThrow("control characters");
    expect(calls).toHaveLength(0);
  });

  test("refuses CRLF in custom request headers", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    expect(() => new NumbersClient({ fetch, headers: { "X-Trace": "a\r\nb" } })).toThrow("control characters");
    const client = makeClient(fetch);
    await expect(
      client.request("GET", "/v2/RegulatoryCompliance/Bundles", { headers: { "X-Trace": "a\nb" } })
    ).rejects.toThrow("control characters");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deeply nested payloads", () => {
    expect(() => assertSafePayload(deeplyNested(64))).toThrow("nested deeper");
  });

  test("rejects oversized strings and absurd node counts", () => {
    expect(() => assertSafePayload({ blob: "A".repeat(65_537) })).toThrow("longer than");
    const wide = { items: Array.from({ length: 6000 }, (_value, index) => index) };
    expect(() => assertSafePayload(wide)).toThrow("more than");
  });

  test("rejects cyclic payloads", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafePayload(cyclic)).toThrow("cyclic");
  });

  test("rejects oversized MCP attributes and deep nesting through the tool handler", async () => {
    const { fetch } = mockTransport(() => jsonResponse(201, { sid: "IT1" }));
    const client = makeClient(fetch);
    const deepArgs = { FriendlyName: "Jane", Type: "individual", Attributes: deeplyNested(40) };
    await expect(callMcpTool("create_end_user", deepArgs, client)).rejects.toThrow();
    const hugeArgs = { FriendlyName: "Jane", Type: "individual", Attributes: { blob: "A".repeat(4097) } };
    await expect(callMcpTool("create_end_user", hugeArgs, client)).rejects.toThrow();
    const schema = MCP_TOOLS_BY_NAME.get("create_end_user")?.inputSchema;
    expect(schema?.safeParse({ FriendlyName: "J", Type: "individual" }).success).toBe(true);
  });

  test("validates long inputs in linear time", () => {
    const started = performance.now();
    assertSafePayload({ label: `${"a".repeat(60_000)}${" ".repeat(4_000)}` });
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(250);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("redacts credentials from error messages and URLs", () => {
    expect(redactSecrets("Authorization: Basic dXNlcjpwYXNz")).toBe("Authorization: Basic [REDACTED]");
    expect(redactSecrets("Bearer sk_live_abc123")).toBe("Bearer [REDACTED]");
    expect(redactUrl("https://numbers.twilio.com/v2/Bundles?access_token=secret&PageSize=10")).not.toContain("secret");
    expect(redactUrl("https://user:pass@numbers.twilio.com/v2/Bundles")).not.toContain("pass");
  });

  test("never puts the auth token in a NumbersApiError message", async () => {
    const { fetch } = mockTransport(() => jsonResponse(500, { message: "boom" }));
    const client = makeClient(fetch);
    const err = await client.fetchBundle(BUNDLE_SID).catch((caught: unknown) => caught);
    expect(err instanceof NumbersApiError).toBe(true);
    const message = (err as NumbersApiError).message;
    expect(message).not.toContain(AUTH_HEADER);
    expect(message).not.toContain("dGVzdDp0ZXN0");
    expect(message).toContain("HTTP 500");
  });

  test("refreshes the authorization token only once for concurrent callers", async () => {
    let minted = 0;
    const supplier = async (): Promise<string> => {
      minted += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `Basic token-${minted}`;
    };
    const results = await Promise.all([
      refreshAuthorizationOnce(supplier),
      refreshAuthorizationOnce(supplier),
      refreshAuthorizationOnce(supplier),
    ]);
    expect(minted).toBe(1);
    expect(new Set(results).size).toBe(1);
    const next = await refreshAuthorizationOnce(supplier);
    expect(minted).toBe(2);
    expect(next).toBe("Basic token-2");
  });
});
