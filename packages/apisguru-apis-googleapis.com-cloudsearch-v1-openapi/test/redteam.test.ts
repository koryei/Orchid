import { describe, expect, test } from "bun:test";
import { CloudSearchApiError, CloudSearchClient, buildUrl } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import type { JsonObject } from "../src/types";

const BASE = "https://cloudsearch.googleapis.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockTransport(status = 200, payload: unknown = {}): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: Record<string, unknown> = {}): CloudSearchClient {
  return new CloudSearchClient({
    baseUrl: BASE,
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: 0,
    ...extra,
  });
}

/** Builds a nested object of the requested depth without any cast shortcuts. */
function nest(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i++) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF / origin override", () => {
  test("refuses a base URL that hides its real host behind userinfo", () => {
    expect(() => buildUrl("https://cloudsearch.googleapis.com@evil.example.com", "/v1/query/sources")).toThrow(
      /embedded credentials/
    );
  });

  test("keeps absolute-URL and protocol-relative path params on the configured origin", () => {
    for (const attack of ["https://evil.example.com/x", "//evil.example.com/x", "http:evil.example.com"]) {
      const url = buildUrl(BASE, "/v1/media/{resourceName}", { resourceName: attack });
      const parsed = new URL(url);
      expect(parsed.origin).toBe(BASE);
      expect(parsed.pathname.startsWith("/v1/media/")).toBe(true);
    }
  });

  test("rejects non-http schemes before any request is made", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/query/sources")).toThrow(/Unsupported protocol/);
    expect(() => buildUrl("javascript:alert(1)", "/v1/query/sources")).toThrow();
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded dot segments and encoded slashes", () => {
    const attacks = [
      "datasources/../admin",
      "datasources/%2e%2e/admin",
      "%2E%2E/admin",
      "datasources/..%2fadmin",
      "..\\admin",
    ];
    for (const attack of attacks) {
      expect(() => buildUrl(BASE, "/v1/indexing/{name}", { name: attack })).toThrow(/unsafe path segment/);
    }
  });

  test("double-encoded traversal cannot survive into the resolved URL", () => {
    expect(() => buildUrl(BASE, "/v1/indexing/{name}", { name: "datasources/%252e%252e/admin" })).toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON bodies carrying __proto__ or constructor.prototype are refused", async () => {
    const { fetch } = mockTransport();
    const client = makeClient(fetch);
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as JsonObject;
    await expect(client.removeActivity(protoPayload)).rejects.toThrow(/unsafe key/);
    await expect(client.removeActivity(ctorPayload)).rejects.toThrow(/unsafe key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query parameter keys are checked for prototype pollution", () => {
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => buildUrl(BASE, "/v1/query/sources", undefined, query)).toThrow(/unsafe key/);
  });

  test("MCP json payload schema refuses polluting keys", async () => {
    const { fetch } = mockTransport();
    const client = makeClient(fetch);
    const args = JSON.parse('{"body":{"__proto__":{"polluted":true}}}') as Record<string, unknown>;
    await expect(callMcpTool("initialize_customer", args, client)).rejects.toThrow(/forbidden key/);
  });
});

describe("redteam: CRLF / header injection", () => {
  test("refuses header values and bearer tokens containing CR or LF", async () => {
    const { fetch, calls } = mockTransport();
    const client = makeClient(fetch, { headers: { "X-Trace": "a\r\nX-Injected: 1" } });
    await expect(client.getCustomerSettings()).rejects.toThrow(/CR or LF/);
    const tokenClient = makeClient(fetch, { token: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.getCustomerSettings()).rejects.toThrow(/CR or LF/);
    expect(calls).toHaveLength(0);
  });

  test("refuses header names that smuggle a second header", async () => {
    const { fetch, calls } = mockTransport();
    const client = makeClient(fetch, { headers: { "X-Trace\r\nX-Injected": "1" } });
    await expect(client.getCustomerSettings()).rejects.toThrow(/invalid header name/);
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a query value stays percent-encoded", () => {
    const url = buildUrl(BASE, "/v1/query/sources", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("redteam: ReDoS / oversized / deep-nesting denial of service", () => {
  test("client refuses deeply nested JSON bodies", async () => {
    const { fetch } = mockTransport();
    const client = makeClient(fetch);
    await expect(client.pollItems("datasources/1", nest(64) as unknown as JsonObject)).rejects.toThrow(
      /deeply nested payload/
    );
  });

  test("MCP payload guard refuses deep nesting and oversized node counts", async () => {
    const { fetch } = mockTransport();
    const client = makeClient(fetch);
    const deepArgs = { body: nest(40) };
    await expect(callMcpTool("initialize_customer", deepArgs, client)).rejects.toThrow(/nested too deeply/);
    const wideArgs = { body: { items: Array.from({ length: 6000 }, () => ({ id: 1 })) } };
    await expect(callMcpTool("initialize_customer", wideArgs, client)).rejects.toThrow(/too large/);
  });

  test("long adversarial strings are validated in linear time", () => {
    const tool = MCP_TOOLS_BY_NAME.get("index_item");
    expect(tool).toBeDefined();
    const hostileName = `${"a/".repeat(700)}a`;
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ name: "datasources/1", body: { item: { name: hostileName } } });
    const elapsed = Date.now() - started;
    expect(result?.success).toBe(true);
    expect(elapsed).toBeLessThan(5000);
    const tooLong = tool?.inputSchema.safeParse({ name: "datasources/1", body: { item: { name: "a".repeat(4000) } } });
    expect(tooLong?.success).toBe(false);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("API error messages never echo the bearer token or the request URL", async () => {
    const { fetch } = mockTransport(401, { error: { message: "unauthorized" } });
    const client = makeClient(fetch);
    const err = await client.listQuerySources({ pageToken: "secret-token" }).catch((e: unknown) => e);
    expect(err instanceof CloudSearchApiError).toBe(true);
    const message = (err as CloudSearchApiError).message;
    expect(message).not.toContain("secret-token");
    expect(message).not.toContain(BASE);
    expect(message).not.toContain("pageToken");
  });

  test("MCP validation errors never echo attacker-supplied values", async () => {
    const { fetch } = mockTransport();
    const client = makeClient(fetch);
    const err = await callMcpTool("get_operation", { name: 12345 }, client).catch((e: unknown) => e);
    expect(err instanceof Error).toBe(true);
    expect((err as Error).message).not.toContain("12345");
    const unknownErr = await callMcpTool("../../etc/passwd", {}, client).catch((e: unknown) => e);
    expect((unknownErr as Error).message).toBe("Unknown MCP tool");
    expect((unknownErr as Error).message).not.toContain("passwd");
  });

  test("concurrent requests share a single in-flight OAuth refresh", async () => {
    const { fetch, calls } = mockTransport();
    let refreshes = 0;
    const client = new CloudSearchClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getCustomerSettings(), client.getCustomerSettings(), client.getCustomerSettings()]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});
