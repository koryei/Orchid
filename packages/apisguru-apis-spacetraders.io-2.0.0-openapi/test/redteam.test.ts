import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createRefreshFetch } from "../src/auth";
import { createMcpTools, guardInput } from "../src/mcp";
import { MAX_ARRAY_LENGTH, MAX_STRING_LENGTH } from "../src/security";
import { jsonResponse, startMockServer, type MockServer } from "./mock-server";

const servers: MockServer[] = [];

function serve(responder: Parameters<typeof startMockServer>[0]): MockServer {
  const server = startMockServer(responder);
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function recordingFetch(): { fetch: FetchLike; urls: string[]; bodies: string[] } {
  const urls: string[] = [];
  const bodies: string[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    urls.push(String(input));
    bodies.push(typeof init?.body === "string" ? init.body : "");
    return jsonResponse({ data: {} });
  };
  return { fetch: fetchImpl, urls, bodies };
}

function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { value: "leaf" };
  for (let index = 0; index < depth; index += 1) {
    node = { nested: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("an origin override smuggled through the endpoint path is refused", () => {
    const client = new OrchidClient({ baseUrl: "https://api.spacetraders.io/v2" });
    expect(() => client.buildUrl("/systems/..%2e/..%2e/@evil.example/")).toThrow("Encoded path traversal");
    expect(() => client.buildUrl("/systems/../@evil.example/")).toThrow("Path traversal blocked");
    const neutralised = client.buildUrl("/systems/..%2f..%2f@evil.example/");
    expect(neutralised.origin).toBe("https://api.spacetraders.io");
    expect(client.buildUrl("/systems/X1-OE/waypoints").origin).toBe("https://api.spacetraders.io");
  });

  test("a non-http base URL is refused before any request", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/my/agent")).toThrow("Unsupported protocol");
  });

  test("a credentialed base URL cannot smuggle a different host", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@api.spacetraders.io/v2" });
    expect(() => client.buildUrl("/my/agent")).toThrow("SSRF blocked");
  });
});

describe("redteam: path traversal in path parameters", () => {
  const attacks = ["..", "../admin", "..\\..\\windows", "%2e%2e/admin", "a/../../b", "X1-OE\u0000"];

  test("dot-segment and encoded traversal payloads are refused", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    for (const attack of attacks) {
      await expect(client.getMyShip(attack)).rejects.toBeDefined();
    }
    expect(urls).toHaveLength(0);
  });

  test("a slash inside a symbol is encoded instead of creating a new segment", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.getMyShip("X1/OE");
    expect(urls[0]).toBe("https://api.spacetraders.io/v2/my/ships/X1%2FOE");
  });

  test("the MCP schema rejects traversal in a path parameter", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "get_my_ship");
    if (!tool) {
      throw new Error("get_my_ship tool missing");
    }
    expect(tool.inputSchema.safeParse({ shipSymbol: "../../etc/passwd" }).success).toBe(false);
    const result = await tool.handler({ shipSymbol: "%2e%2e/secret" });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are stripped from JSON bodies before they are sent", async () => {
    const { fetch, bodies } = recordingFetch();
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"symbol":"IRON_ORE","units":2,"__proto__":{"polluted":true}}') as unknown as {
      symbol: string;
      units: number;
    };
    await client.jettison("BADGER-1", hostile);
    const sent = JSON.parse(bodies[0] ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["symbol", "units"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting keys are dropped from query objects", () => {
    const client = new OrchidClient({});
    const query = JSON.parse('{"page":2,"__proto__":{"polluted":true},"constructor":{"x":1}}') as unknown as Record<
      string,
      string | number
    >;
    const url = client.buildUrl("/systems", query);
    expect(url.search).toBe("?page=2");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the MCP guard refuses prototype-polluting input keys", async () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"shipSymbol":"BADGER-1"}') as unknown;
    expect(guardInput(hostile)).toBe("Forbidden key: __proto__");
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "get_my_ship");
    if (!tool) {
      throw new Error("get_my_ship tool missing");
    }
    const result = await tool.handler(hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("a token carrying CRLF is refused and never sent", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new OrchidClient({ fetch, token: "abc\r\nX-Evil: 1" });
    await expect(client.getMyAgent()).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);
  });

  test("a header value carrying a control character is refused", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\u0007bell" } });
    await expect(client.getMyAgent()).rejects.toThrow("Invalid control character");
  });

  test("a refreshed token carrying CRLF is refused by the OAuth transport", async () => {
    const server = serve(() => jsonResponse({ error: "expired" }, 401));
    const fetchImpl = createRefreshFetch({
      getToken: () => "expired",
      refreshToken: async () => "fresh\r\nX-Evil: 1",
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMyAgent()).rejects.toBeDefined();
    expect(server.calls.every((call) => call.auth === "Bearer expired")).toBe(true);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested MCP input is refused before Zod runs", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "get_my_ship");
    if (!tool) {
      throw new Error("get_my_ship tool missing");
    }
    const result = await tool.handler({ shipSymbol: deepObject(200) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting");
  });

  test("oversized arrays and strings are refused", () => {
    expect(guardInput(new Array<number>(MAX_ARRAY_LENGTH + 1).fill(1))).toContain("array");
    expect(guardInput("a".repeat(MAX_STRING_LENGTH * 16 + 1))).toContain("string");
    expect(guardInput(deepObject(3))).toBeNull();
  });

  test("a pathological dotted string is rejected in linear time", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "get_my_ship");
    if (!tool) {
      throw new Error("get_my_ship tool missing");
    }
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({ shipSymbol: ".".repeat(50_000) });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  const SECRET = "super-secret-token";

  test("a failing refresh never echoes the token in its error message", async () => {
    const server = serve(() => jsonResponse({ error: "expired" }, 401));
    const fetchImpl = createRefreshFetch({
      getToken: () => SECRET,
      refreshToken: async () => {
        throw new Error(`refresh rejected for ${SECRET}`);
      },
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
    const error = await client.getMyAgent().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("concurrent 401s still share exactly one refresh", async () => {
    let refreshes = 0;
    let current = "expired";
    const server = serve((call) => {
      if (call.auth === "Bearer fresh") {
        return jsonResponse({ data: { ok: true } });
      }
      return jsonResponse({ error: "expired" }, 401);
    });
    const fetchImpl = createRefreshFetch({
      getToken: () => current,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 20);
        });
        current = "fresh";
        return current;
      },
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
    const results = await Promise.all([client.getMyAgent(), client.getSystems(), client.getFactions()]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
  });

  test("a settled refresh is not reused by the next wave", async () => {
    let refreshes = 0;
    let current = "expired";
    let revoke = false;
    const server = serve((call) => {
      if (!revoke && call.auth !== null && call.auth.startsWith("Bearer wave-")) {
        return jsonResponse({ data: { ok: true } });
      }
      return jsonResponse({ error: "expired" }, 401);
    });
    const fetchImpl = createRefreshFetch({
      getToken: () => current,
      refreshToken: async () => {
        refreshes += 1;
        current = `wave-${refreshes}`;
        return current;
      },
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, fetch: fetchImpl, maxRetries: 0 });
    await client.getMyAgent();
    expect(refreshes).toBe(1);
    revoke = true;
    await expect(client.getSystems()).rejects.toBeDefined();
    expect(refreshes).toBe(2);
  });

  test("an HTTP error message never contains the bearer token", async () => {
    const server = serve(() => jsonResponse({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ baseUrl: server.baseUrl, token: SECRET, maxRetries: 0 });
    const error = await client.getMyAgent().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("HTTP 401");
    }
  });
});
