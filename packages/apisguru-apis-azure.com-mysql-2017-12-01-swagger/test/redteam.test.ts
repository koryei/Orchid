import { describe, expect, test } from "bun:test";
import { ApiError, MySqlClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const RG = "testrg";
const SRV = "mysqltestsvc";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function recordingFetch(handler: (request: Recorded, index: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const recorded: Recorded = {
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(recorded);
    return handler(recorded, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function okJson(): { fetch: FetchLike; calls: Recorded[] } {
  return recordingFetch(() => json({ name: SRV, location: "westus" }));
}

describe("redteam: SSRF and origin override", () => {
  test("credentials embedded in the base URL are rejected", () => {
    const client = new MySqlClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/providers/Microsoft.DBforMySQL/operations")).toThrow("Credentials in the base URL");
  });

  test("a base URL carrying a query string or fragment is rejected", () => {
    const client = new MySqlClient({ baseUrl: "https://management.azure.com?next=http://evil.example" });
    expect(() => client.buildUrl("/providers/Microsoft.DBforMySQL/operations")).toThrow("must not contain a query");
  });

  test("absolute and backslash paths cannot redirect the request", () => {
    const client = new MySqlClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("\\\\evil.example\\steal")).toThrow("SSRF blocked");
  });

  test("an @ in a path parameter stays inside the configured origin", async () => {
    const { fetch, calls } = okJson();
    const client = new MySqlClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.getServer(SUB, RG, "attacker@evil.example");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.host).toBe("management.azure.com");
    expect(url.username).toBe("");
    expect(url.pathname).toContain("attacker%40evil.example");
  });
});

describe("redteam: path traversal in path parameters", () => {
  const cases: readonly string[] = [
    "../escape",
    "..\\escape",
    "%2e%2e%2fescape",
    "%2e%2e/escape",
    "%252e%252e%252fescape",
    "srv%00.txt",
  ];

  for (const hostile of cases) {
    test(`rejects ${hostile}`, () => {
      const { fetch } = okJson();
      const client = new MySqlClient({ fetch });
      expect(() => client.getServer(SUB, RG, hostile)).toThrow("Path traversal segment rejected");
    });
  }

  test("rejects malformed percent encoding instead of passing it through", () => {
    const { fetch } = okJson();
    const client = new MySqlClient({ fetch });
    expect(() => client.getDatabase(SUB, RG, SRV, "%zz")).toThrow("Malformed path parameter encoding");
  });

  test("rejects an encoded slash even when the raw value has none", () => {
    const { fetch, calls } = okJson();
    const client = new MySqlClient({ fetch });
    expect(() => client.getDatabase(SUB, RG, SRV, "db%2F..%2Fadmin")).toThrow("Path traversal segment rejected");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("a __proto__ key in a JSON body is rejected before dispatch", async () => {
    const { fetch, calls } = okJson();
    const client = new MySqlClient({ fetch });
    const body = JSON.parse('{"location":"westus","properties":{"createMode":"Default"},"__proto__":{"x":1}}');
    await expect(client.createServer(SUB, RG, SRV, body)).rejects.toThrow("Forbidden payload key");
    expect(calls).toHaveLength(0);
  });

  test("constructor.prototype in a query map is rejected", () => {
    const client = new MySqlClient({ fetch: okJson().fetch });
    const query = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    expect(() => client.buildUrl("/providers/Microsoft.DBforMySQL/operations", query)).toThrow(
      "Forbidden query parameter"
    );
  });

  test("a polluted response body cannot mutate Object.prototype", async () => {
    const { fetch } = recordingFetch(() => json({ value: [], __proto__: { polluted: true } }));
    const client = new MySqlClient({ fetch });
    await client.listServers(SUB);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("cyclic payloads are bounded instead of hanging serialisation", async () => {
    const { fetch, calls } = okJson();
    const client = new MySqlClient({ fetch });
    const cyclic: Record<string, unknown> = { location: "westus" };
    cyclic.properties = cyclic;
    await expect(
      client.createServer(SUB, RG, SRV, cyclic as unknown as { location: string; properties: never })
    ).rejects.toThrow("nested too deeply");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names carrying CRLF are rejected", async () => {
    const { fetch, calls } = okJson();
    const client = new MySqlClient({ fetch, headers: { "X-Bad\r\nInjected": "1" } });
    await expect(client.listServers(SUB)).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("a static bearer token carrying CRLF is rejected", async () => {
    const { fetch, calls } = okJson();
    const client = new MySqlClient({ fetch, token: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listServers(SUB)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("a provider-supplied token carrying CRLF never reaches fetch", async () => {
    const { fetch, calls } = okJson();
    const client = new MySqlClient({
      fetch,
      tokenProvider: () => "fresh\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(client.listServers(SUB)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and resource exhaustion in MCP schemas", () => {
  const server = (): ReturnType<typeof createMcpServer> => createMcpServer(new MySqlClient({ fetch: okJson().fetch }));

  test("an oversized identifier string is rejected quickly", async () => {
    const started = Date.now();
    const result = await server().callTool("get_server", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: "a".repeat(200_000),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("oversized string");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("an identifier above the schema bound is rejected", async () => {
    const result = await server().callTool("get_server", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: "b".repeat(600),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("deeply nested input is rejected without exhausting the stack", async () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      nested = [nested];
    }
    const result = await server().callTool("get_server", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: nested,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nested too deeply");
  });

  test("a hostile IPv4 payload fails the bounded pattern check fast", async () => {
    const started = Date.now();
    const result = await server().callTool("create_or_update_firewall_rule", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
      firewallRuleName: "rule1",
      body: { properties: { startIpAddress: "1".repeat(4_000), endIpAddress: "255.255.255.255" } },
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("an unbounded identifier collection is rejected", async () => {
    const result = await server().callTool("list_query_texts", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
      queryIds: Array.from({ length: 5_000 }, (_value, index) => `q-${index}`),
    });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  const SECRET = "sekret-token-1234";

  test("redact strips the bearer token from arbitrary text", () => {
    const client = new MySqlClient({ token: SECRET });
    expect(client.redact(`Authorization: Bearer ${SECRET}`)).toBe("Authorization: Bearer [REDACTED]");
  });

  test("SDK error messages never echo the bearer token", async () => {
    const { fetch } = recordingFetch(() => json({ error: "boom" }, 500));
    const client = new MySqlClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.getServer(SUB, RG, SECRET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("MCP error results never echo the bearer token", async () => {
    const { fetch } = recordingFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new MySqlClient({ fetch, token: SECRET, maxRetries: 0 }));
    const result = await server.callTool("get_server", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SECRET,
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(SECRET);
    expect(text).toContain("[REDACTED]");
  });

  test("a rejected refresh is shared by every waiter and retried afterwards", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh rejected");
      }
      return "token-2";
    };
    const { fetch } = recordingFetch((request) =>
      request.headers.get("Authorization") === "Bearer token-2" ? json({ value: [] }) : json({ error: "expired" }, 401)
    );
    const client = new MySqlClient({
      fetch,
      token: "stale-token",
      tokenProvider: provider,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const outcomes = await Promise.allSettled([client.listServers(SUB), client.listServers(SUB), client.listServers(SUB)]);
    expect(outcomes.every((outcome) => outcome.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(client.listServers(SUB)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});
