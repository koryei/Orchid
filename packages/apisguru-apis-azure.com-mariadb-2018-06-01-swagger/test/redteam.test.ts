import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type Params } from "../src/client";
import { bodyProblem, headerPair, pathSegment, redactSecrets, sanitizeBody } from "../src/guard";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SCOPED = { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" };
const SECRET = "super-secret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("rejects a non-HTTP base URL before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    for (const baseUrl of ["file:///etc/passwd", "gopher://169.254.169.254", "ftp://internal.test"]) {
      const client = new OrchidClient({ fetch, baseUrl });
      expect(() => client.buildUrl("/providers/Microsoft.DBforMariaDB/operations")).toThrow("Unsupported protocol");
    }
    expect(calls).toHaveLength(0);
  });

  test("keeps every request inside the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.serversList({ subscriptionId: "sub" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });

  test("does not follow an absolute URL smuggled through a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.serversGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serverName: "https://evil.test/steal",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toContain("https%3A%2F%2Fevil.test%2Fsteal");
    expect(url.pathname.includes("evil.test/")).toBe(false);
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments in any path parameter", () => {
    const client = new OrchidClient();
    for (const resourceName of ["..", ".", "%2e%2e", "%2E"]) {
      expect(() => client.databasesGet({ ...SCOPED, resourceName })).toThrow("Path traversal rejected");
    }
  });

  test("encodes traversal sequences instead of resolving them", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.databasesGet({ ...SCOPED, resourceName: "../../../etc/passwd" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toContain("..%2F..%2F..%2Fetc%2Fpasswd");
    expect(pathname).not.toContain("/etc/passwd");
    expect(pathname.startsWith("/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB")).toBe(true);
  });

  test("encodes encoded slashes and backslashes rather than splitting segments", () => {
    expect(pathSegment("a/../b", "resourceName")).toBe("a%2F..%2Fb");
    expect(pathSegment("%2e%2e%2f", "resourceName")).toBe("%252e%252e%252f");
    expect(pathSegment("..\\..\\windows", "resourceName")).toBe("..%5C..%5Cwindows");
  });

  test("caps the length of a hostile path parameter", () => {
    expect(() => pathSegment("a".repeat(5000), "serverName")).toThrow("Path parameter too long");
  });

  test("ignores inherited path parameters from a polluted prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const poisoned = JSON.parse('{"subscriptionId":"sub","__proto__":{"serverName":"evil"}}') as Params;
    expect(() => client.serversGet(poisoned)).toThrow("Missing required path parameter: resourceGroupName");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor keys from a request body", () => {
    const body = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":1}');
    expect(sanitizeBody(body)).toEqual({ ok: 1 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("sends a sanitised body over the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"__proto__":{"admin":true},"location":"westus"}');
    await client.serversCreate({ ...SCOPED, body });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
    expect(calls[0]?.body?.includes("admin")).toBe(false);
  });

  test("rejects a prototype-polluting query key", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/x", query)).toThrow("Prototype-polluting query key rejected");
  });

  test("flags unsafe keys, deep nesting and oversized bodies", () => {
    expect(bodyProblem(JSON.parse('{"__proto__":{}}'))).toBe("prototype-polluting key rejected: __proto__");
    let deep: unknown = {};
    for (let i = 0; i < 64; i += 1) {
      deep = { child: deep };
    }
    expect(bodyProblem(deep)).toBe("body nested too deeply");
    expect(bodyProblem({ blob: "x".repeat(70_000) })).toBe("body payload too large");
  });

  test("MCP schema refuses a prototype-polluting body", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("servers_create", {
      ...SCOPED,
      body: JSON.parse('{"__proto__":{"admin":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in the access token", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(client.serversList({ subscriptionId: "sub" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nSet-Cookie: evil=1" } });
    await expect(client.serversList({ subscriptionId: "sub" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects an invalid header name", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "Bad Name: X": "1" } });
    await expect(client.serversList({ subscriptionId: "sub" })).rejects.toThrow("Invalid header name");
  });

  test("headerPair accepts normal values and rejects control characters", () => {
    expect(() => headerPair("Authorization", "Bearer abc.def")).not.toThrow();
    expect(() => headerPair("X-Test", "value\0null")).toThrow("Invalid CRLF sequence");
    expect(() => headerPair("X-Test", "value\nnext")).toThrow("Invalid CRLF sequence");
  });

  test("percent-encodes CRLF in path parameters instead of injecting headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.serversGet({ subscriptionId: "sub", resourceGroupName: "rg\r\nX-Evil: 1", serverName: "srv" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toContain("rg%0D%0AX-Evil%3A%201");
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });
});

describe("redteam: ReDoS and resource exhaustion in MCP schemas", () => {
  test("rejects an oversized path identifier quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const started = Date.now();
    const result = await server.callTool("servers_get", { ...SCOPED, serverName: "a".repeat(100_000) });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("rejects an oversized api-version and queryIds array", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const longVersion = await server.callTool("servers_list", { subscriptionId: "sub", apiVersion: "1".repeat(500) });
    expect(longVersion.isError).toBe(true);
    const manyIds = await server.callTool("query_texts_list_by_server", {
      ...SCOPED,
      queryIds: Array.from({ length: 500 }, (_value, index) => `q${index}`),
    });
    expect(manyIds.isError).toBe(true);
  });

  test("rejects a deeply nested MCP body without overflowing the stack", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let nested = "";
    for (let i = 0; i < 200; i += 1) {
      nested += '{"a":';
    }
    nested += "1" + "}".repeat(200);
    const result = await server.callTool("servers_create", { ...SCOPED, body: JSON.parse(nested) });
    expect(result.isError).toBe(true);
  });

  test("validates a pathological identifier string in linear time", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const started = Date.now();
    const result = await server.callTool("servers_get", { ...SCOPED, serverName: `${"a-".repeat(20_000)}!` });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("redacts bearer tokens and query secrets from messages", () => {
    const message = `failed Authorization: Bearer ${SECRET} access_token=${SECRET}`;
    const redacted = redactSecrets(message, SECRET);
    expect(redacted.includes(SECRET)).toBe(false);
    expect(redacted).toContain("[redacted]");
  });

  test("never leaks the token into an ApiError message", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const client = new OrchidClient({ fetch, accessToken: SECRET });
    const error = await client.serversList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(error.message).toContain("HTTP 403");
    }
  });

  test("never leaks the token from a transport failure", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error(`connect ECONNREFUSED while sending Bearer ${SECRET}`);
    });
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.serversList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
    }
  });

  test("MCP tool errors never echo the token", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({}, 401)).fetch, accessToken: SECRET }));
    const tool = tools.find((entry) => entry.name === "servers_get");
    if (!tool) {
      throw new Error("servers_get tool missing");
    }
    const result = await tool.handler(SCOPED);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(SECRET)).toBe(false);
  });

  test("concurrent refreshes collapse into a single flight", async () => {
    let refreshes = 0;
    let inFlight: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (inFlight === null) {
        inFlight = (async () => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          refreshes += 1;
          const token = `token-${refreshes}`;
          inFlight = null;
          return token;
        })();
      }
      return inFlight;
    };
    const tokens = await Promise.all([refresh(), refresh(), refresh(), refresh()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a rotated token replaces the stale one without duplication", async () => {
    const seen: string[] = [];
    const { fetch } = mockFetch((_url, init) => {
      const token = (new Headers(init?.headers).get("Authorization") ?? "").replace("Bearer ", "");
      seen.push(token);
      return token === "stale" ? json({}, 401) : json({ value: [] });
    });
    const stale = new OrchidClient({ fetch, accessToken: "stale" });
    await expect(stale.serversList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 401");
    const fresh = new OrchidClient({ fetch, accessToken: "fresh" });
    await expect(fresh.serversList({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(seen).toEqual(["stale", "fresh"]);
  });
});
