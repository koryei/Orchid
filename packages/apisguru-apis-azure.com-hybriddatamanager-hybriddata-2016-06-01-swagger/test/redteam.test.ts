import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { hasForbiddenKey, redactSecrets, sanitizeJson, sanitizePathParam } from "../src/security";
import { DATA_MANAGER, MANAGER, MANAGER_PATH, RESOURCE_GROUP, SUB_ID } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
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
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const MANAGER_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, dataManagerName: MANAGER };

/** Build a hostile object without `any` and without a suppression directive. */
function hostile(literal: string): Record<string, unknown> {
  return JSON.parse(literal) as Record<string, unknown>;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses userinfo, non-http schemes and off-origin base URLs", () => {
    const userinfo = new OrchidClient({ baseUrl: "https://management.azure.com@evil.test", subscriptionId: SUB_ID });
    expect(() => userinfo.buildUrl("/providers/Microsoft.HybridData/operations")).toThrow("SSRF blocked");
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd", subscriptionId: SUB_ID });
    expect(() => fileClient.buildUrl("/providers/Microsoft.HybridData/operations")).toThrow("Unsupported protocol");
    const good = new OrchidClient({ baseUrl: "https://management.azure.com", subscriptionId: SUB_ID });
    const url = good.buildUrl("/providers/Microsoft.HybridData/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.username).toBe("");
  });

  test("an absolute URL or query smuggled through a path parameter cannot change the origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "https://evil.test" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "evil.test?next=http://x" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/dataManagers?next=https://evil.test", {})).toThrow("Unsafe path template");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded dots and encoded slashes", () => {
    for (const value of ["..", "../other", "a/../b", "%2e%2e", "%2E%2E%2fadmin", "a%2fb", "a\\b", "a%5Cb"]) {
      expect(() => sanitizePathParam(value)).toThrow("Unsafe path parameter");
    }
  });

  test("a traversal attempt in a real SDK call never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_MANAGER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(
      client.getDataManager({ ...MANAGER_PARAMS, dataManagerName: "../../subscriptions/other" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("legitimate dotted and parenthesised names still pass through encoded", () => {
    expect(sanitizePathParam("my.group(1)")).toBe("my.group(1)");
    expect(sanitizePathParam("TestAzureSDKOperations")).toBe("TestAzureSDKOperations");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__, constructor and prototype keys", () => {
    const poisoned = hostile('{"__proto__":{"polluted":true},"a":{"constructor":{"prototype":{"x":1}}},"keep":1}');
    const clean = sanitizeJson(poisoned) as Record<string, unknown>;
    expect(hasForbiddenKey(clean)).toBe(false);
    expect(clean.keep).toBe(1);
    expect(Object.getPrototypeOf(clean)).toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("an outbound body is stripped of polluting keys before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_MANAGER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = hostile('{"location":"westus2","__proto__":{"injected":true}}');
    await client.createDataManager(MANAGER_PARAMS, body as unknown as typeof DATA_MANAGER);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent.location).toBe("westus2");
    expect(Object.keys(sent)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).injected).toBeUndefined();
  });

  test("MCP callTool refuses an input carrying __proto__", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(DATA_MANAGER)).fetch }));
    const result = await server.callTool(
      "data_managers_get",
      hostile(`{"subscriptionId":"${SUB_ID}","resourceGroupName":"${RESOURCE_GROUP}","__proto__":{"x":1}}`)
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unsafe keys");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in auth and custom headers, and bad header names", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_MANAGER));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: "token\r\nX-Evil: 1",
    });
    await expect(injected.getDataManager(MANAGER_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const badName = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X Bad": "1" } });
    await expect(badName.getDataManager(MANAGER_PARAMS)).rejects.toThrow("Invalid header name");
    const ok = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "token-1" });
    await ok.getDataManager(MANAGER_PARAMS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("oversized filter strings are refused by the MCP schema quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(DATA_MANAGER)).fetch }));
    const started = Date.now();
    const result = await server.callTool("jobs_list_by_data_manager", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: MANAGER,
      filter: "(".repeat(20000),
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("deeply nested input is refused before schema validation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(DATA_MANAGER)).fetch }));
    let nested: Record<string, unknown> = { x: 1 };
    for (let i = 0; i < 400; i += 1) {
      nested = { nested };
    }
    const result = await server.callTool("data_managers_create", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: MANAGER,
      dataManager: { location: "westus2", tags: { deep: JSON.stringify(nested) } },
    });
    expect(result.isError).toBe(true);
  });

  test("an oversized tag map is refused", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(DATA_MANAGER)).fetch }));
    const tags: Record<string, string> = {};
    for (let i = 0; i < 200; i += 1) {
      tags[`k${i}`] = "v";
    }
    const result = await server.callTool("data_managers_create", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: MANAGER,
      dataManager: { location: "westus2", tags },
    });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: secret, maxRetries: 0 });
    const error = await client.getDataManager(MANAGER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as Error).message)).not.toContain(secret);
  });

  test("a token echoed into a thrown message is redacted by the MCP error result", async () => {
    const secret = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
    const server = createMcpServer(
      new OrchidClient({
        fetch: async () => {
          throw new Error(`upstream rejected Bearer ${secret}`);
        },
        subscriptionId: SUB_ID,
        maxRetries: 0,
      })
    );
    const result = await server.callTool("data_managers_get", MANAGER_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
    expect(result.content[0]?.text).toContain("[REDACTED]");
  });

  test("concurrent requests share one OAuth refresh instead of racing", async () => {
    const { fetch } = mockFetch(() => json(DATA_MANAGER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.getDataManager(MANAGER_PARAMS),
      client.getDataManager(MANAGER_PARAMS),
      client.getDataManager(MANAGER_PARAMS),
    ]);
    expect(refreshes).toBe(1);
  });

  test("redactSecrets removes bearer tokens and JWTs from free text", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
    const text = redactSecrets(`failed with Bearer abc.def and ${jwt}`);
    expect(text).not.toContain("abc.def");
    expect(text).not.toContain(jwt);
    expect(text).toContain("[REDACTED]");
  });

  test("the SDK path is still the expected one for a normal call", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_MANAGER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getDataManager(MANAGER_PARAMS);
    expect(calls[0]?.url.pathname).toBe(MANAGER_PATH);
  });
});
