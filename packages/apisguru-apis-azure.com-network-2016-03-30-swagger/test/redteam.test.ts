import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, TOOL_INPUT_SCHEMA, createMcpServer } from "../src/mcp";
import { SingleFlight, isBoundedJson, redactSecrets, safeMerge } from "../src/security";

const VNETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recorder(handler: (url: URL, call: number) => Response = () => json({ ok: true })): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SECRET = "sup3rs3cr3t-token-value";

describe("redteam: SSRF / origin override", () => {
  test("refuses a base URL that smuggles a different host through userinfo", () => {
    expect(() => new OrchidClient({ baseUrl: `https://management.azure.com@evil.test` })).toThrow(
      "must not contain credentials"
    );
  });

  test("refuses non-HTTP schemes and control characters in the base URL", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com\r\nHost: evil.test" })).toThrow(
      "Invalid control character"
    );
    expect(() => new OrchidClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("keeps every request on the configured origin", () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(VNETS.replace(/\{[^}]+\}/g, "x"));
    expect(url.origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("/x\r\nHost: evil.test")).toThrow("Invalid control character");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded traversal and encoded slashes in path params", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const hostile = ["..", ".", "../../etc/passwd", "%2e%2e", "%2e%2e%2f", "..%2fsecret", "a\\b", "a\r\nb"];
    for (const value of hostile) {
      await expect(client.call("GET", VNETS, { resourceGroupName: value })).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("percent-encodes benign separators so a segment cannot escape", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await client.call("GET", VNETS, { resourceGroupName: "rg/../prod" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toContain("/resourceGroups/rg%2F..%2Fprod/");
    expect(pathname).not.toContain("/resourceGroups/rg/");
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ / constructor / prototype keys when merging input", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"safe":1}');
    const merged = safeMerge(hostile);
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(merged.safe).toBe(1);
    expect(Object.keys(merged)).toEqual(["safe"]);
  });

  test("never writes query parameters through a prototype-polluting key", async () => {
    const { fetch, calls } = recorder();
    const client = createClient({ fetch, subscriptionId: "sub-1" });
    const query = JSON.parse('{"__proto__":"evil","$top":2}');
    await client.call("GET", VNETS, { resourceGroupName: "rg" }, { query });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("2");
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(({} as Record<string, unknown>).evil).toBeUndefined();
  });

  test("MCP schema rejects prototype-polluting parameter names", () => {
    const hostile = JSON.parse('{"pathParams":{"__proto__":"x"}}');
    expect(TOOL_INPUT_SCHEMA.safeParse(hostile).success).toBe(false);
    const ctor = JSON.parse('{"query":{"constructor":"x"}}');
    expect(TOOL_INPUT_SCHEMA.safeParse(ctor).success).toBe(false);
    expect(TOOL_INPUT_SCHEMA.safeParse({ pathParams: { resourceGroupName: "rg" } }).success).toBe(true);
  });
});

describe("redteam: CRLF / header injection", () => {
  test("refuses CRLF in custom and per-call headers before any request is sent", async () => {
    const { fetch, calls } = recorder();
    const injected = new OrchidClient({ fetch, subscriptionId: "sub-1", headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(injected.call("GET", VNETS, { resourceGroupName: "rg" })).rejects.toThrow("CRLF");
    const perCall = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(
      perCall.call("GET", VNETS, { resourceGroupName: "rg" }, { headers: { "X-Test": "a\nB: 2" } })
    ).rejects.toThrow("CRLF");
    expect(calls.every((call) => call.headers.get("X-Evil") === null)).toBe(true);
  });

  test("refuses CRLF in the bearer token and in MCP header input", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: "abc\r\nX-Evil: 1", maxRetries: 0 });
    await expect(client.call("GET", VNETS, { resourceGroupName: "rg" })).rejects.toThrow("CRLF");
    expect(calls.every((call) => call.headers.get("X-Evil") === null)).toBe(true);
    expect(TOOL_INPUT_SCHEMA.safeParse({ headers: { "X-Test": "a\r\nB: 2" } }).success).toBe(false);
    expect(TOOL_INPUT_SCHEMA.safeParse({ headers: { "X\r\nEvil": "1" } }).success).toBe(false);
  });
});

describe("redteam: ReDoS / oversized payloads", () => {
  test("rejects deeply nested bodies in linear time", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    let nested: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) nested = { child: nested };
    const started = Date.now();
    await expect(
      client.call("PUT", VNETS, { resourceGroupName: "rg" }, { body: nested as Record<string, unknown> })
    ).rejects.toThrow("exceeds JSON depth");
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(calls).toHaveLength(0);
    expect(isBoundedJson(nested, { maxDepth: 8, maxNodes: 100, maxString: 100 })).toBe(false);
  });

  test("rejects oversized strings and rejects them through the MCP schema", () => {
    const huge = "a".repeat(70_000);
    expect(isBoundedJson({ huge }, { maxDepth: 4, maxNodes: 10, maxString: 1_000 })).toBe(false);
    expect(TOOL_INPUT_SCHEMA.safeParse({ pathParams: { resourceGroupName: "a".repeat(4_000) } }).success).toBe(false);
    expect(TOOL_INPUT_SCHEMA.safeParse({ body: { huge } }).success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never echoes the bearer token in error messages", async () => {
    const { fetch } = recorder(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: SECRET, maxRetries: 0 });
    const error = await client.call("GET", VNETS, { resourceGroupName: "rg" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: SECRET }));
    const result = await server.callTool("virtual_networks_list", { pathParams: { resourceGroupName: "rg" } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(SECRET);
  });

  test("redacts every occurrence of a secret", () => {
    const text = `token=${SECRET} again ${SECRET}`;
    expect(redactSecrets(text, [SECRET])).toBe("token=[REDACTED] again [REDACTED]");
  });

  test("a concurrent 401 burst triggers exactly one refresh", async () => {
    let refreshCount = 0;
    let token = "stale";
    const { fetch, calls } = recorder((_url, call) => (call <= 3 ? json({}, 401) : json({ ok: true })));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      accessToken: token,
      maxRetries: 2,
      refreshAccessToken: async () => {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        token = "fresh";
        return token;
      },
    });
    await Promise.all([
      client.call("GET", VNETS, { resourceGroupName: "rg" }),
      client.call("GET", VNETS, { resourceGroupName: "rg" }),
      client.call("GET", VNETS, { resourceGroupName: "rg" }),
    ]);
    expect(refreshCount).toBe(1);
    expect(calls.length).toBeGreaterThanOrEqual(3);
    expect(calls[calls.length - 1]?.headers.get("Authorization")).toBe("Bearer fresh");
  });

  test("SingleFlight shares one in-flight task and resets after settling", async () => {
    let runs = 0;
    const flight = new SingleFlight(async () => {
      runs += 1;
      return runs;
    });
    const [a, b] = await Promise.all([flight.run(), flight.run()]);
    expect(a).toBe(1);
    expect(b).toBe(1);
    expect(runs).toBe(1);
    expect(await flight.run()).toBe(2);
  });

  test("MCP tool registry has no duplicate names that could shadow a tool", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
