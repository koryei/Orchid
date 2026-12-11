import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  assertSafeJson,
  redactSecrets,
  safeHeader,
  safeHeaderName,
  safeQueryKey,
  safeQueryValue,
  safeSegment,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { EXPERIMENT_PARAMS, RUN_PARAMS, SUB_ID } from "./fixtures";

const SECRET = "super-secret-token-value";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Build a hostile object literal without a suppression directive. */
function hostile(literal: string): unknown {
  return JSON.parse(literal);
}

describe("redteam: SSRF and origin override", () => {
  test("absolute URL in a path parameter cannot change the request origin", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    expect(() => client.buildUrl("/history/{runId}", { runId: "https://evil.test/collect" })).toThrow(
      "Unsafe path parameter"
    );
    const url = client.buildUrl("/history/{runId}", { runId: "evil.test" });
    expect(url.origin).toBe("https://azure.local");
    expect(url.hostname).toBe("azure.local");
    expect(url.pathname).toBe("/history/evil.test");
  });

  test("protocol-relative and encoded-slash hosts stay inside the base path", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    for (const attack of ["//evil.test/x", "%2f%2fevil.test", "\\\\evil.test"]) {
      expect(() => client.buildUrl("/history/{runId}", { runId: attack })).toThrow();
    }
    const dotted = client.buildUrl("/history/{runId}", { runId: "evil.test" });
    expect(dotted.origin).toBe("https://azure.local");
    expect(dotted.pathname).toBe("/history/evil.test");
  });

  test("non-http base URLs and credential-bearing base URLs are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@azure.local" }).buildUrl("/x")).toThrow("credentials");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded variants and encoded slashes are rejected", () => {
    for (const attack of [
      "../secret",
      "..%2fsecret",
      "%2e%2e%2fsecret",
      "%252e%252e%252fsecret",
      "a/b",
      "a\\b",
      "run..id",
      "run\u0000id",
    ]) {
      expect(() => safeSegment(attack)).toThrow("Unsafe path parameter");
    }
  });

  test("safe values are still encoded and round-trip", () => {
    expect(safeSegment("run-0001")).toBe("run-0001");
    expect(safeSegment("a b")).toBe("a%20b");
    expect(safeSegment("a:b")).toBe("a%3Ab");
  });

  test("a traversal attempt in a real call never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.runsGet({ ...RUN_PARAMS, runId: "../../etc/passwd" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("inherited path parameters are ignored (no prototype lookup)", () => {
    const client = new OrchidClient();
    const params = hostile('{"resourceGroupName":"rg","workspaceName":"ws"}') as Record<string, string>;
    expect(() => client.buildUrl("/history/{runId}", params)).toThrow("Missing required path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON input carrying __proto__ is refused before serialisation", () => {
    expect(() => assertSafeJson(hostile('{"__proto__":{"polluted":true}}'))).toThrow("forbidden key __proto__");
    expect(() => assertSafeJson(hostile('{"constructor":{"prototype":{"x":1}}}'))).toThrow("forbidden key constructor");
  });

  test("global Object.prototype stays clean after a hostile request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = hostile('{"__proto__":{"polluted":true}}');
    await expect(client.eventsPost(RUN_PARAMS, body as unknown as { name?: string })).rejects.toThrow("forbidden key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("forbidden query keys and control characters are rejected", () => {
    const client = new OrchidClient();
    const pollutedQuery = hostile('{"__proto__":"1"}') as unknown as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", {}, pollutedQuery)).toThrow("Unsafe query parameter name");
    expect(() => safeQueryKey("constructor")).toThrow("Unsafe query parameter name");
    expect(() => safeQueryValue("v\r\nInjected: 1")).toThrow("Unsafe query parameter value");
    expect(() => client.buildUrl("/x", {}, { $filter: "a\nb" })).toThrow("Unsafe query parameter value");
  });

  test("oversized and deeply nested JSON payloads are refused", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) deep = { nested: deep };
    expect(() => assertSafeJson(deep)).toThrow("nesting too deep");
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafeJson(cyclic)).toThrow("circular reference");
    expect(() => assertSafeJson({ big: "x".repeat(1_000_001) })).toThrow("string too long");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values and names with CRLF are rejected", () => {
    expect(() => safeHeader("value\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => safeHeader("value\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => safeHeader("value\u0000")).toThrow("NUL byte");
    expect(() => safeHeaderName("X-Test\r\nX-Injected")).toThrow("Invalid header name");
    expect(() => safeHeaderName("Bad Header")).toThrow("Invalid header name");
  });

  test("a CRLF header name in client options blocks the request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad\r\nX-Injected": "1" } });
    await expect(client.experimentsGet(EXPERIMENT_PARAMS)).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("a CRLF access token is refused instead of being sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: `${SECRET}\r\nX-Injected: 1` });
    await expect(client.experimentsGet(EXPERIMENT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and schema denial of service", () => {
  test("oversized strings are rejected by the MCP schemas quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "experiments_get");
    if (!tool) throw new Error("experiments_get tool missing");
    const started = Date.now();
    const result = tool.inputSchema.safeParse({ ...EXPERIMENT_PARAMS, experimentName: "a".repeat(100_000) });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested MCP input is refused with a generic error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let deep: unknown = "leaf";
    for (let i = 0; i < 60; i += 1) deep = { nested: deep };
    const result = await server.callTool("runs_get", { ...RUN_PARAMS, body: deep });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Invalid tool input");
  });

  test("collections above the accepted bound are rejected", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "events_batch_post");
    if (!tool) throw new Error("events_batch_post tool missing");
    const events = Array.from({ length: 1_001 }, (_value, index) => ({ name: `event-${index}` }));
    expect(tool.inputSchema.safeParse({ ...EXPERIMENT_PARAMS, body: { events } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...EXPERIMENT_PARAMS, body: { events: events.slice(0, 2) } }).success).toBe(
      true
    );
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("the bearer token never appears in a surfaced ApiError", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: `echo ${SECRET}` } }, 500));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.experimentsGet(EXPERIMENT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
    expect(JSON.stringify((error as ApiError).body)).toContain("echo");
  });

  test("a network failure echoing the token is redacted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED for Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const error = await client.experimentsGet(EXPERIMENT_PARAMS).catch((err: unknown) => err);
    expect(String((error as Error).message)).not.toContain(SECRET);
    expect(String((error as Error).message)).toContain("[REDACTED]");
  });

  test("redactSecrets removes every occurrence of a secret", () => {
    const text = `a ${SECRET} b ${SECRET}`;
    const redacted = redactSecrets(text, [SECRET]);
    expect(redacted).not.toContain(SECRET);
    expect(redacted.split("[REDACTED]")).toHaveLength(3);
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    let issued = 0;
    const accessToken = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    };
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken });
    await Promise.all([
      client.experimentsGet(EXPERIMENT_PARAMS),
      client.experimentsGet(EXPERIMENT_PARAMS),
      client.experimentsGet(EXPERIMENT_PARAMS),
      client.experimentsGet(EXPERIMENT_PARAMS),
    ]);
    expect(issued).toBe(1);
    expect(new Set(calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-1"]));
  });

  test("the MCP server redacts a bearer token echoed by a tool error", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${SECRET}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 }));
    const result = await server.callTool("runs_get", { ...RUN_PARAMS, subscriptionId: SUB_ID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
    expect(result.content[0]?.text).toContain("Bearer [REDACTED]");
  });
});
