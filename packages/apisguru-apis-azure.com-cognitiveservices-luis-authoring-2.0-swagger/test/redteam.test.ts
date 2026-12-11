import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer } from "../src/mcp";
import { jsonMetrics, maskSecret, redactSecrets, refreshAccessToken } from "../src/harness";

const SECRET = "0123456789abcdef0123456789abcdef";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative and absolute overrides cannot change the origin", () => {
    const client = new OrchidClient({ baseUrl: "https://azure.local" });
    expect(() => client.buildUrl("//evil.test/apps/")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("https://evil.test/apps/")).toThrow();
    expect(client.buildUrl("/apps/").origin).toBe("https://azure.local");
  });

  test("non-http protocols are refused before any fetch happens", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd", fetch });
    expect(() => client.buildUrl("/apps/")).toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dots and encoded slashes in path params are refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ fetch });
    for (const attack of ["../../etc/passwd", "..%2f..%2fsecret", "%2e%2e%2fadmin", "a\\b"]) {
      await expect(client.call("Apps_Get", { params: { appId: attack } })).rejects.toThrow("Path traversal blocked");
    }
    expect(calls).toHaveLength(0);
  });

  test("traversal in a query value is refused and the raw path is validated", () => {
    const { fetch } = mockFetch();
    const client = createClient({ fetch });
    expect(() => client.buildUrl("/apps/", { filter: "../../admin" })).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/apps/../../secret")).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/apps/%2e%2e/secret")).toThrow("Path traversal blocked");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a JSON body is dropped instead of polluting Object.prototype", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ fetch });
    const hostile = JSON.parse('{"name":"x","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"x":1}}}}');
    await client.call("Apps_Add", { body: hostile });
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(sent.name).toBe("x");
  });

  test("__proto__ / constructor keys in query and headers are refused", async () => {
    const { fetch } = mockFetch();
    const client = createClient({ fetch });
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/apps/", hostileQuery)).toThrow("Prototype pollution blocked");
    const hostileParams = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    await expect(client.callEndpoint("GET", "/apps/{appId}", { params: hostileParams })).rejects.toThrow(
      "Prototype pollution blocked"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header is refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ fetch });
    await expect(client.call("Apps_List", { headers: { "X-Test": "value\r\nX-Injected: 1" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a default header or an illegal header name is refused", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Default": "a\nb" } });
    await expect(client.call("Apps_List")).rejects.toThrow("Invalid CRLF sequence");
    const named = createClient({ fetch });
    await expect(named.call("Apps_List", { headers: { "Bad Header": "x" } })).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are refused without blowing the stack", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ fetch });
    let deep: unknown = "leaf";
    for (let i = 0; i < 500; i += 1) {
      deep = { child: deep };
    }
    await expect(client.call("Apps_Add", { body: deep })).rejects.toThrow("Payload nesting too deep");
    expect(calls).toHaveLength(0);
  });

  test("oversized strings and query floods are refused quickly", async () => {
    const { fetch } = mockFetch();
    const client = createClient({ fetch });
    const huge = "a".repeat(20_000);
    await expect(client.call("Apps_Get", { params: { appId: huge } })).rejects.toThrow("Input too long");
    const flood: Record<string, string> = {};
    for (let i = 0; i < 300; i += 1) {
      flood[`k${i}`] = "v";
    }
    expect(() => client.buildUrl("/apps/", flood)).toThrow("Too many query parameters");
  });

  test("Zod MCP schemas refuse hostile input via safeParse", () => {
    const schema = buildInputSchema("/apps/{appId}");
    expect(schema.safeParse({ params: { appId: "../../etc" } }).success).toBe(false);
    expect(schema.safeParse({ query: JSON.parse('{"__proto__":"x"}') }).success).toBe(false);
    expect(schema.safeParse({ headers: { "X-Test": "a\r\nb" } }).success).toBe(false);
    let deep: unknown = 1;
    for (let i = 0; i < 200; i += 1) {
      deep = [deep];
    }
    expect(schema.safeParse({ body: deep }).success).toBe(false);
    expect(schema.safeParse({ params: { appId: "app-1" } }).success).toBe(true);
    const metrics = jsonMetrics({ a: [1, 2] });
    expect(metrics.nodes).toBeGreaterThan(1);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the subscription key", async () => {
    const failing: FetchLike = async () =>
      new Response(`{"error":"bad key ${SECRET}"}`, {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    const client = new OrchidClient({ fetch: failing, subscriptionKey: SECRET, maxRetries: 0 });
    const error = await client.call("Apps_List").catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).toContain("HTTP 401");
    expect(redactSecrets(`token=${SECRET}`)).not.toContain(SECRET);
    expect(maskSecret(`key ${SECRET}`, SECRET)).not.toContain(SECRET);
  });

  test("concurrent refreshes share one in-flight token request", async () => {
    let calls = 0;
    const refresher = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    };
    const results = await Promise.all([
      refreshAccessToken("luis", refresher),
      refreshAccessToken("luis", refresher),
      refreshAccessToken("luis", refresher),
    ]);
    expect(calls).toBe(1);
    expect(results).toEqual(["fresh-token", "fresh-token", "fresh-token"]);
  });

  test("MCP tool errors are redacted before they reach the caller", async () => {
    const failing: FetchLike = async () => new Response(`{"error":"${SECRET}"}`, { status: 500 });
    const server = createMcpServer(new OrchidClient({ fetch: failing, subscriptionKey: SECRET, maxRetries: 0 }));
    const result = await server.callTool("apps_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
    expect(MCP_TOOLS.length).toBeGreaterThan(100);
  });
});
