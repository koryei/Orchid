import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type CapacityPool, type FetchLike, type QueryValue } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB_ID = "D633CC2E-722B-4AE1-B636-BBD9E4C60ED9";
const RESOURCE_GROUP = "myRG";
const ACCOUNT = "account1";
const POOL = "pool1";
const SECRET = "super-secret-bearer-token";

const POOL_BODY: CapacityPool = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}/capacityPools/${POOL}`,
  location: "eastus",
  name: `${ACCOUNT}/${POOL}`,
  properties: { provisioningState: "Succeeded", serviceLevel: "Premium", size: 4398046511104 },
  type: "Microsoft.NetApp/netAppAccounts/capacityPools",
};

const POOL_SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT, poolName: POOL };

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Build hostile input without a suppression directive. */
function hostile(input: string): unknown {
  return JSON.parse(input);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

describe("redteam: SSRF and origin override", () => {
  test("path parameters cannot rewrite the request origin or host", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const payloads = ["https://evil.test/steal", "//evil.test/steal", "management.azure.com@evil.test", "evil.test:8080"];
    for (const payload of payloads) {
      try {
        const url = client.buildUrl("/a/{poolName}/b", { poolName: payload });
        expect(url.origin).toBe("https://management.azure.com");
        expect(url.host).toBe("management.azure.com");
        expect(url.pathname.split("/")).toHaveLength(4);
      } catch (error) {
        expect(messageOf(error)).toBe("Unsafe path parameter");
      }
    }
    expect(() => client.buildUrl("/a/{poolName}/b", { poolName: "../../x" })).toThrow("Unsafe path parameter");
  });

  test("base URLs with embedded credentials or non-http schemes are refused", () => {
    const credentialBase = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => credentialBase.buildUrl("/operations")).toThrow("must not embed credentials");
    const fileBase = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileBase.buildUrl("/operations")).toThrow("Unsupported protocol");
    const dataBase = new OrchidClient({ baseUrl: "data:text/html,<script>" });
    expect(() => dataBase.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("a resolved URL keeps the configured origin for every endpoint", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID, baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: SUB_ID }, { "api-version": "2019-10-01" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dot-dot, encoded slashes and backslashes are rejected", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const payloads = ["../../secrets", "..%2f..%2fsecrets", "%2e%2e%2fsecrets", "a%2Fb", "a\\b", "..\\..\\win"];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/p/{poolName}", { poolName: payload })).toThrow("Unsafe path parameter");
    }
  });

  test("control characters and oversized segments are rejected without echoing the value", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/p/{poolName}", { poolName: "pool\u0000name" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/p/{poolName}", { poolName: "a".repeat(257) })).toThrow(
      "Invalid path parameter length"
    );
    let caught: unknown = null;
    try {
      client.buildUrl("/p/{poolName}", { poolName: "../../etc/passwd" });
    } catch (error) {
      caught = error;
    }
    expect(messageOf(caught)).toBe("Unsafe path parameter");
    expect(messageOf(caught)).not.toContain("passwd");
  });

  test("safe values are single-segment encoded", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(client.buildUrl("/p/{poolName}", { poolName: "pool 1" }).pathname).toBe("/p/pool%201");
    expect(client.buildUrl("/p/{poolName}", { poolName: "pool#1" }).pathname).toBe("/p/pool%231");
    expect(client.buildUrl("/p/{poolName}", { poolName: "pool?x=1" }).pathname).toBe("/p/pool%3Fx%3D1");
  });
});

describe("redteam: prototype pollution", () => {
  test("a hostile __proto__ key is an own property and never reaches Object.prototype", () => {
    const polluted = hostile('{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}}}') as Record<
      string,
      unknown
    >;
    expect(Object.getPrototypeOf(polluted)).toBe(Object.prototype);
    expect(polluted.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("a __proto__ payload survives serialization as data and does not pollute the SDK", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID });
    const hostileBody = hostile('{"__proto__":{"polluted":"yes"}}') as CapacityPool;
    await client.createOrUpdatePool(POOL_SCOPE, hostileBody);
    expect(mock.calls[0]?.body ?? "").toContain('"__proto__"');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("forbidden query keys and inherited path parameters are refused", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const hostileQuery = hostile('{"__proto__":"1"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/x", {}, hostileQuery)).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/x", {}, { constructor: "1" })).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/x/{__proto__}", {})).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/x/{constructor}", {})).toThrow("Missing required path parameter");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused before any request", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nX-Injected: evil" },
    });
    await expect(client.getPool(POOL_SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls).toHaveLength(0);
  });

  test("header names with separators or spaces are refused", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    const client = new OrchidClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Bad Header": "value" },
    });
    await expect(client.getPool(POOL_SCOPE)).rejects.toThrow("Invalid header name");
    expect(mock.calls).toHaveLength(0);
  });

  test("a token carrying CRLF is refused before it can split the Authorization header", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB_ID, accessToken: "abc\r\nX-Evil: 1" });
    await expect(client.getPool(POOL_SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested MCP input is rejected as an error result", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID }));
    let nested = "1";
    for (let depth = 0; depth < 400; depth += 1) {
      nested = `{"a":${nested}}`;
    }
    const result = await server.callTool("netapp_pools_create_or_update", hostile(nested));
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("an oversized MCP payload is rejected before schema parsing", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("netapp_pools_get", { ...POOL_SCOPE, padding: "x".repeat(300_000) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input too large");
    expect(mock.calls).toHaveLength(0);
  });

  test("over-long scalar fields fail schema validation quickly", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID }));
    const started = performance.now();
    const result = await server.callTool("netapp_pools_get", { ...POOL_SCOPE, poolName: "a".repeat(100_000) });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(2_000);
    expect(mock.calls).toHaveLength(0);
  });

  test("a deeply nested request body is refused before serialization", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID });
    let deep: unknown = "leaf";
    for (let depth = 0; depth < 80; depth += 1) {
      deep = { nested: deep };
    }
    const body = deep as CapacityPool;
    await expect(client.createOrUpdatePool(POOL_SCOPE, body)).rejects.toThrow("Payload nesting too deep");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const mock = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch: mock.fetch, subscriptionId: SUB_ID, accessToken: SECRET, maxRetries: 0 });
    const error = await client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown);
    expect(error instanceof Error).toBe(true);
    expect(messageOf(error)).not.toContain(SECRET);
    expect(messageOf(error)).toContain("HTTP 401");
  });

  test("a transport error echoing the token is redacted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket failed while sending Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, accessToken: SECRET, maxRetries: 0 });
    const error = await client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown);
    expect(error instanceof Error).toBe(true);
    expect(messageOf(error)).not.toContain(SECRET);
    expect(messageOf(error)).toContain("[redacted]");
  });

  test("concurrent requests share exactly one refresh and never observe a stale token", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getPool(POOL_SCOPE),
      client.getPool(POOL_SCOPE),
      client.getPool(POOL_SCOPE),
      client.getPool(POOL_SCOPE),
    ]);
    expect(refreshes).toBe(1);
    expect(new Set(mock.calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-1"]));
  });

  test("a rejected refresh rejects every waiter and the next call retries cleanly", async () => {
    const mock = mockFetch(() => json(POOL_BODY));
    let refreshes = 0;
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        if (refreshes === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "recovered-token";
      },
    });
    const outcomes = await Promise.all([
      client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown),
      client.getPool(POOL_SCOPE).catch((thrown: unknown) => thrown),
    ]);
    expect(outcomes.every((outcome) => outcome instanceof Error)).toBe(true);
    expect(refreshes).toBe(1);
    const pool = await client.getPool(POOL_SCOPE);
    expect(pool.properties.serviceLevel).toBe("Premium");
    expect(refreshes).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
  });
});
