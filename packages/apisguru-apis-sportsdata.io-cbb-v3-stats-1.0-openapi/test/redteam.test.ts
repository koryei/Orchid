import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  redactSecrets,
  type FetchLike,
  type PathParams,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), headers: new Headers(init?.headers) });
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

/** Parse hostile JSON into an untyped bag, exactly as an attacker would send it. */
function hostilePayload(source: string): Record<string, unknown> {
  return JSON.parse(source) as Record<string, unknown>;
}

describe("red team: SSRF and origin override", () => {
  test("rejects base URLs carrying userinfo credentials", () => {
    const client = new OrchidClient({ baseUrl: "https://attacker:secret@azure-api.sportsdata.io/v3/cbb/stats" });
    expect(() => client.buildUrl("/{format}/teams")).toThrow("Credentials in base URL are not allowed");
  });

  test("rejects dot-segment escapes that climb out of the API base path", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/../../admin")).toThrow("Path escape blocked (SSRF)");
  });

  test("rejects backslash host-override tricks in the request path", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/{format}/teams\\\\@evil.test")).toThrow("Host override blocked");
  });

  test("rejects non-HTTP protocols", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/{format}/teams")).toThrow("Unsupported protocol");
  });
});

describe("red team: path traversal", () => {
  test("blocks plain traversal in a path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.playerDetailsByTeam({ team: "../../secrets" })).rejects.toThrow(
      "Path traversal blocked"
    );
    expect(calls).toHaveLength(0);
  });

  test("blocks percent-encoded traversal and encoded slashes", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.playerDetailsByTeam({ team: "%2e%2e%2fadmin" })).rejects.toThrow(
      "Encoded traversal sequence"
    );
    await expect(client.playerDetailsByTeam({ team: "a%5c..%5cb" })).rejects.toThrow(
      "Encoded traversal sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("blocks control characters and oversized segments", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.playerDetailsByTeam({ team: "SF\u0000" })).rejects.toThrow("Control character");
    await expect(client.playerDetailsByTeam({ team: "a".repeat(300) })).rejects.toThrow(
      "Path parameter too long"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("ignores __proto__/constructor keys without polluting Object.prototype", () => {
    const raw = hostilePayload('{"__proto__":{"polluted":"yes"},"constructor":{"x":1},"team":"SF"}');
    const params: PathParams = {};
    for (const [key, value] of Object.entries(raw)) {
      if (typeof value === "string" || typeof value === "number") {
        params[key] = value;
      }
    }
    params.__proto__ = { polluted: "yes" } as unknown as string;
    const client = new OrchidClient();
    const url = client.buildUrl("/{format}/Players/{team}", params);
    expect(url.pathname).toBe("/v3/cbb/stats/JSON/Players/SF");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("MCP schemas reject polluted objects through strict parsing", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "player_details_by_team");
    if (!tool) {
      throw new Error("player_details_by_team tool missing");
    }
    const polluted = hostilePayload('{"team":"SF","__proto__":{"isAdmin":true}}');
    expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in configured headers", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(client.teams()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF injected through the subscription key", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, maxRetries: 0, apiKey: "key\r\nX-Evil: 1" });
    await expect(client.teams()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: auth token leakage", () => {
  test("redacts subscription keys and bearer tokens from text", () => {
    const text = "Ocp-Apim-Subscription-Key: abc123 rejected; Authorization Bearer sk-live-9999; key=abc123";
    const safe = redactSecrets(text);
    expect(safe).not.toContain("abc123");
    expect(safe).not.toContain("sk-live-9999");
    expect(safe).toContain("[REDACTED]");
  });

  test("API errors never echo the subscription key", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, apiKey: "super-secret-key", apiKeyIn: "query", maxRetries: 0 });
    const error = await client.teams().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("HTTP 401 for GET /v3/cbb/stats/JSON/teams");
      expect(error.message).not.toContain("super-secret-key");
    }
  });

  test("MCP error results never echo the subscription key", async () => {
    const leakyFetch: FetchLike = async () => {
      throw new Error("upstream rejected Ocp-Apim-Subscription-Key: super-secret-key");
    };
    const tools = createMcpTools(new OrchidClient({ fetch: leakyFetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "teams");
    if (!tool) {
      throw new Error("teams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("super-secret-key");
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent requests keep per-client keys isolated (refresh race)", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const clientA = createClient({ fetch, apiKey: "key-a", baseUrl: "https://a.test/v3/cbb/stats" });
    const clientB = createClient({ fetch, apiKey: "key-b", baseUrl: "https://b.test/v3/cbb/stats" });
    const pending: Promise<unknown>[] = [];
    for (let i = 0; i < 12; i += 1) {
      pending.push(clientA.teams());
      pending.push(clientB.teams());
    }
    await Promise.all(pending);
    expect(calls).toHaveLength(24);
    for (const call of calls) {
      const origin = new URL(call.url).origin;
      const key = call.headers.get("Ocp-Apim-Subscription-Key");
      expect(key).toBe(origin === "https://a.test" ? "key-a" : "key-b");
    }
  });
});

describe("red team: MCP denial of service", () => {
  test("rejects ReDoS-shaped and oversized string payloads", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "player_details_by_team");
    if (!tool) {
      throw new Error("player_details_by_team tool missing");
    }
    const started = performance.now();
    expect(tool.inputSchema.safeParse({ team: "a".repeat(200) + "!" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ team: "a".repeat(10_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ team: "../".repeat(500) }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("rejects deeply nested and excessively wide input before schema parsing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    let nested: unknown = "leaf";
    for (let i = 0; i < 12; i += 1) {
      nested = { child: nested };
    }
    const deep = await server.callTool("teams", { extra: nested });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("maximum nesting depth");

    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 40; i += 1) {
      wide[`k${i}`] = i;
    }
    const broad = await server.callTool("teams", wide);
    expect(broad.isError).toBe(true);
    expect(broad.content[0]?.text).toContain("maximum width");
  });

  test("rejects prototype-pollution and malformed tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    for (const name of ["__proto__", "constructor", "prototype", "../teams", "teams\u0000"]) {
      const result = await server.callTool(name, {});
      expect(result.isError).toBe(true);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
