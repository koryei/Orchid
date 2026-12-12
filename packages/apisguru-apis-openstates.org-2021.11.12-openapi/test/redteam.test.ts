import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenStatesClient,
  appendQuery,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  type FetchLike,
} from "../src/client";
import { assertSafeInput, createMcpServer } from "../src/mcp";

function okFetch(): FetchLike {
  return async () =>
    new Response(JSON.stringify({ results: [], pagination: { per_page: 1, page: 1, max_page: 1, total_items: 0 } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}

function hostile(json: string): unknown {
  return JSON.parse(json) as unknown;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL carrying userinfo or a foreign scheme", () => {
    expect(() => new OpenStatesClient({ baseUrl: "https://user:pass@example.test" }).buildUrl("/bills")).toThrow(
      "Credentials in base URL"
    );
    expect(() => new OpenStatesClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/bills")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects path parameters that try to rewrite the authority", () => {
    const client = new OpenStatesClient({ baseUrl: "https://example.test/api" });
    expect(() => client.buildUrl("/events/{event_id}", { event_id: "//evil.test/steal" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/events/{event_id}", { event_id: "/\\evil.test" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/events/{event_id}", { event_id: "a//b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(client.buildUrl("/events/{event_id}", { event_id: "ocd-event/1" }).origin).toBe(
      "https://example.test"
    );
  });

  test("does not read inherited properties as path parameters", () => {
    const client = new OpenStatesClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("/events/{toString}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/events/{constructor}", {})).toThrow("Missing required path parameter");
  });
});

describe("redteam: path traversal", () => {
  test("blocks dot-dot, encoded separators and control characters", () => {
    for (const hostileValue of [
      "../secret",
      "..%2fsecret",
      "%2e%2e/secret",
      "%2E%2E%5Csecret",
      "ocd-event/1\u0000",
      "a\\b",
      "..",
    ]) {
      expect(() => sanitizePathParam(hostileValue)).toThrow("Unsafe path parameter");
    }
  });

  test("blocks nested percent-encoding and over-long segments", () => {
    expect(() => sanitizePathParam("%252e%252e/secret")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a".repeat(513))).toThrow("Path parameter too long");
    expect(sanitizePathParam("ocd-event/1")).toBe("ocd-event/1");
  });

  test("the SDK refuses traversal before any request is issued", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    };
    const client = new OpenStatesClient({ fetch: fetchImpl });
    await expect(client.getCommittee("ocd-organization/../../admin")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getJurisdiction("ocd-jurisdiction/%2e%2e/x")).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("query serialisation drops __proto__, constructor and prototype keys", () => {
    const url = new URL("https://example.test/bills");
    const payload = hostile('{"__proto__":{"polluted":true},"constructor":{"x":1},"page":2}');
    appendQuery(url, payload as object);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.has("constructor")).toBe(false);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("MCP handlers reject polluting payloads without touching Object.prototype", async () => {
    const server = createMcpServer(new OpenStatesClient({ fetch: okFetch() }));
    const protoPayload = hostile('{"__proto__":{"polluted":true},"jurisdiction":"nc"}');
    const result = await server.callTool("bills_search", protoPayload);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    const ctorPayload = hostile('{"constructor":{"prototype":{"polluted":true}}}');
    expect((await server.callTool("bills_search", ctorPayload)).isError).toBe(true);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("rejects inputs whose prototype was swapped", () => {
    const swapped = Object.create({ inherited: "x" }) as Record<string, unknown>;
    swapped["page"] = 1;
    expect(() => assertSafeInput(swapped)).toThrow("unexpected prototype");
    expect(() => assertSafeInput(hostile('{"__proto__":{"a":1}}'))).toThrow("Forbidden input key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in header names and values", async () => {
    expect(() => sanitizeHeaderName("X-Trace\r\nX-Injected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("Bad Header")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderValue("a\r\nInjected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    const client = new OpenStatesClient({ fetch: okFetch(), headers: { "X-Trace\u0000": "abc" } });
    await expect(client.listEvents()).rejects.toThrow("Invalid header name");
  });

  test("rejects CRLF smuggled through query values", () => {
    const url = new URL("https://example.test/bills");
    expect(() => appendQuery(url, { q: "term\r\nX-Injected: 1" })).toThrow(
      "Invalid control character in query value"
    );
    expect(url.searchParams.has("X-Injected")).toBe(false);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("MCP schemas bound string length and reject control characters", async () => {
    const server = createMcpServer(new OpenStatesClient({ fetch: okFetch() }));
    const huge = await server.callTool("bills_search", { q: "a".repeat(4097) });
    expect(huge.isError).toBe(true);
    const control = await server.callTool("bills_search", { jurisdiction: "nc\u0007" });
    expect(control.isError).toBe(true);
    const longOcd = await server.callTool("bill_detail_by_id", {
      openstates_bill_id: `ocd-bill/${"a".repeat(255)}`,
    });
    expect(longOcd.isError).toBe(true);
  });

  test("assertSafeInput rejects deep nesting and oversized collections quickly", () => {
    const deep: unknown = JSON.parse(`${"[".repeat(12)}1${"]".repeat(12)}`);
    expect(() => assertSafeInput(deep)).toThrow("too deep");
    const wide: unknown = JSON.parse(`[${Array.from({ length: 300 }, () => "1").join(",")}]`);
    expect(() => assertSafeInput(wide)).toThrow("too long");
    const many: unknown = JSON.parse(
      `{${Array.from({ length: 6000 }, (_entry, index) => `"k${index}":1`).join(",")}}`
    );
    expect(() => assertSafeInput(many)).toThrow("too large");
  });

  test("caps the size of a response body", async () => {
    const fetchImpl: FetchLike = async () => new Response("x".repeat(2048), { status: 200 });
    const client = new OpenStatesClient({ fetch: fetchImpl, maxResponseBytes: 512, maxRetries: 0 });
    await expect(client.getMetrics()).rejects.toThrow("exceeds the configured limit");
  });
});

describe("redteam: token leakage and concurrent refresh", () => {
  test("a failing key provider never echoes the secret", async () => {
    const secret = "sk-live-super-secret";
    const client = new OpenStatesClient({
      fetch: okFetch(),
      apiKeyProvider: () => {
        throw new Error(`refresh rejected for ${secret}`);
      },
    });
    const error = await client.listEvents().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(secret);
    expect((error as Error).message).toContain("Failed to resolve the API key");
  });

  test("concurrent calls share one key refresh instead of racing", async () => {
    let issued = 0;
    const client = new OpenStatesClient({
      fetch: okFetch(),
      apiKeyProvider: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.listEvents(),
      client.listCommittees(),
      client.listJurisdictions(),
      client.searchPeople(),
      client.getMetrics(),
    ]);
    expect(issued).toBe(1);
    await client.listEvents();
    expect(issued).toBe(2);
  });

  test("the api key is sent as a header and never in the URL or the error message", async () => {
    const secret = "sk-header-secret";
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      seen.push(new Headers(init?.headers));
      expect(String(input)).not.toContain(secret);
      return new Response(JSON.stringify({ detail: "nope" }), { status: 403 });
    };
    const client = new OpenStatesClient({ fetch: fetchImpl, apiKey: secret, maxRetries: 0 });
    const error = await client.listEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect((error as Error).message).not.toContain(secret);
    expect(seen[0]?.get("x-api-key")).toBe(secret);
  });

  test("rejects a key containing CRLF instead of smuggling a header", async () => {
    const client = new OpenStatesClient({ fetch: okFetch(), apiKey: "token\r\nX-Injected: 1" });
    await expect(client.listEvents()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: error surfaces stay sanitised", () => {
  test("a malformed JSON error never echoes the raw body", async () => {
    const secret = "sk-leaked-in-body";
    const fetchImpl: FetchLike = async () => new Response(`{oops ${secret}`, { status: 200 });
    const client = new OpenStatesClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.listEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect((error as Error).message).not.toContain(secret);
    expect((error as ApiError).body).toBeUndefined();
  });

  test("a hostile Retry-After header cannot stall the retry loop", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(JSON.stringify({ detail: "slow" }), {
          status: 429,
          headers: { "Retry-After": "999999999" },
        });
      }
      return new Response(
        JSON.stringify({ results: [], pagination: { per_page: 1, page: 1, max_page: 1, total_items: 0 } }),
        { status: 200 }
      );
    };
    const client = new OpenStatesClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.listEvents();
    expect(result.results).toHaveLength(0);
    expect(Date.now() - started).toBeLessThan(2_500);
  });

  test("array query values of exotic types are dropped, never stringified into the URL", () => {
    const url = new URL("https://example.test/bills");
    const payload = hostile('{"include":["votes",{"evil":1},null]}');
    appendQuery(url, payload as object);
    expect(url.searchParams.getAll("include")).toEqual(["votes"]);
    const controlUrl = new URL("https://example.test/bills");
    expect(() => appendQuery(controlUrl, { subject: ["a\u0000b"] })).toThrow(
      "Invalid control character"
    );
    expect(controlUrl.searchParams.has("subject")).toBe(false);
  });

  test("an MCP error result for a traversal id does not reach the network", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    };
    const server = createMcpServer(new OpenStatesClient({ fetch: fetchImpl }));
    const result = await server.callTool("event_detail", { event_id: "ocd-event/../../admin" });
    expect(result.isError).toBe(true);
    expect(calls).toBe(0);
  });
});
