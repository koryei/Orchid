import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "s1";
const RG = "rg1";
const SVC = "svc1";
const SG = "sg1";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

describe("red-team: SSRF and origin override", () => {
  test("rejects absolute, scheme-relative and backslash path injection", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("origin override blocked");
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("origin override blocked");
    expect(() => client.buildUrl("\\evil.example")).toThrow("origin override blocked");
    expect(() => client.buildUrl("/\\evil.example/steal")).toThrow("origin override blocked");
    expect(client.buildUrl("/providers/Microsoft.StorageSync/operations").origin).toBe(
      "https://management.azure.com"
    );
  });

  test("rejects non-http protocols and keeps the configured origin", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "file:///etc" }).buildUrl("/providers/Microsoft.StorageSync/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    expect(client.buildUrl("/subscriptions/s1").toString()).toBe("https://management.azure.com/subscriptions/s1");
  });
});

describe("red-team: path traversal", () => {
  test("blocks dot segments, encoded traversal, slashes and control characters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = ["..", "../../etc/passwd", "%2e%2e%2fsecret", "a%2Fb", "a%5Cb", "a/b", "a\\b", "bad\u0000name"];
    for (const value of hostile) {
      await expect(client.syncGroupsGet(SUB, RG, SVC, value)).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("still encodes legitimate segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.syncGroupsGet(SUB, RG, SVC, "group one");
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/syncGroups/group%20one");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}');
    await expect(client.syncGroupsCreate(SUB, RG, SVC, SG, { body: polluted })).rejects.toThrow(
      "Prototype pollution blocked"
    );
    await expect(
      client.syncGroupsCreate(SUB, RG, SVC, SG, { body: { constructor: { prototype: { polluted: true } } } })
    ).rejects.toThrow("Prototype pollution blocked");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects forbidden query keys and keeps Object.prototype clean", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    await expect(client.operationsList({ query })).rejects.toThrow("Prototype pollution blocked");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in custom headers, header names and bearer tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new OrchidClient({ fetch, headers: { "X-Test": "a\r\nX-Injected: 1" } }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      new OrchidClient({ fetch, headers: { "X-Bad\r\nX-Injected": "v" } }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      new OrchidClient({ fetch, token: "abc\r\nX-Injected: 1" }).operationsList()
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("red-team: ReDoS and oversized payloads in MCP schemas", () => {
  const getTool = () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const found = tools.find((entry) => entry.name === "sync_groups_get");
    if (!found) {
      throw new Error("sync_groups_get tool missing");
    }
    return found;
  };

  test("rejects deeply nested and oversized JSON bodies quickly", () => {
    const schema = getTool().inputSchema;
    let nested: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      nested = { child: nested };
    }
    const started = Date.now();
    const deep = schema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      storageSyncServiceName: SVC,
      syncGroupName: SG,
      body: nested,
    });
    expect(deep.success).toBe(false);
    const huge = schema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      storageSyncServiceName: SVC,
      syncGroupName: SG,
      body: "x".repeat(2_000_000),
    });
    expect(huge.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("rejects a megabyte path segment without backtracking", () => {
    const schema = getTool().inputSchema;
    const started = Date.now();
    const result = schema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      storageSyncServiceName: SVC,
      syncGroupName: "a.".repeat(500_000),
    });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("redacts bearer tokens from HTTP error messages", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, token: secret, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secret)).toBe(false);
      expect(error.message.includes("HTTP 401")).toBe(true);
    }
  });

  test("coalesces concurrent refreshes into a single token request", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(refreshes).toBe(1);
  });

  test("refreshes once after a 401 even with concurrent callers", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call <= 2) {
        return json({ error: { code: "Expired" } }, 401);
      }
      return json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      maxRetries: 2,
      tokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.operationsList(), client.operationsList()]);
    expect(refreshes).toBe(2);
    expect(
      calls.every((call) => (call.headers.get("Authorization") ?? "").startsWith("Bearer token-"))
    ).toBe(true);
  });

  test("MCP error results never echo the bearer token", async () => {
    const secret = "another-secret-token";
    const server = createMcpServer(
      new OrchidClient({
        fetch: mockFetch(() => json({ error: { code: "Unauthorized" } }, 401)).fetch,
        token: secret,
        maxRetries: 0,
      })
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").includes(secret)).toBe(false);
  });
});
