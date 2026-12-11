import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  TokenResolver,
  assertBoundedInput,
  assertNoCredentials,
  assertPinnedOrigin,
  assertRelativePath,
  encodePathValue,
  isForbiddenKey,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const PROFILE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", profileName: "p1" };

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute URLs, protocol swaps and credentialed base URLs", () => {
    const client = new OrchidClient({});
    expect(() => client.buildUrl("https://attacker.test/metadata")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//attacker.test/metadata")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/providers\\Microsoft.Cdn")).toThrow("SSRF blocked");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "SSRF blocked"
    );
    const pinned = client.buildUrl("/providers/Microsoft.Cdn/operations");
    expect(pinned.origin).toBe("https://management.azure.com");
    expect(() =>
      assertPinnedOrigin(new URL("https://attacker.test/providers"), new URL("https://management.azure.com"))
    ).toThrow("SSRF blocked");
    expect(() => assertNoCredentials(new URL("https://token@management.azure.com"))).toThrow("SSRF blocked");
    expect(() => assertRelativePath("//evil.test")).toThrow("SSRF blocked");
  });

  test("subresource base URL keeps the API root prefix", () => {
    const client = new OrchidClient({ baseUrl: "https://proxy.test/azure/arm/" });
    const url = client.buildUrl("/providers/Microsoft.Cdn/operations");
    expect(url.pathname).toBe("/azure/arm/providers/Microsoft.Cdn/operations");
    expect(url.origin).toBe("https://proxy.test");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("blocks dot segments, encoded dots and encoded separators", () => {
    for (const payload of ["..", ".", "%2e%2e", "%2E%2E", "..%2f..%2fadmin", "%2e%2e%2fsecret", "a/../../b", "..\\..\\win"]) {
      expect(() => encodePathValue("profileName", payload)).toThrow("blocked");
    }
    expect(encodePathValue("profileName", "profile 1")).toBe("profile%201");
    expect(encodePathValue("profileName", "a.b-c_d")).toBe("a.b-c_d");
    expect(() => encodePathValue("profileName", "%zz")).toThrow("malformed encoding");
    expect(() => encodePathValue("profileName", "p\r\nX-Injected: 1")).toThrow("control characters blocked");
  });

  test("the SDK never emits a traversal segment", () => {
    const client = new OrchidClient({});
    expect(() => client.profilesGet({ ...PROFILE_PARAMS, profileName: "%2e%2e" })).toThrow("traversal blocked");
    expect(() => client.profilesGet({ ...PROFILE_PARAMS, resourceGroupName: "a/../../b" })).toThrow("blocked");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__, constructor and prototype from nested payloads", () => {
    const hostile = JSON.parse(
      '{"location":"westus","sku":{"name":"Standard_Verizon"},"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"nested":{"prototype":{"x":1},"keep":1}}'
    );
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(JSON.stringify(clean)).not.toContain("__proto__");
    expect(Object.keys(clean)).toEqual(["location", "sku", "nested"]);
    expect((clean.nested as Record<string, unknown>).keep).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(isForbiddenKey("__proto__")).toBe(true);
    expect(isForbiddenKey("constructor")).toBe(true);
    expect(isForbiddenKey("prototype")).toBe(true);
    expect(isForbiddenKey("name")).toBe(false);
  });

  test("the client sanitizes the outgoing JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "p1" }, 201));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"location":"westus","sku":{},"__proto__":{"admin":true}}');
    await client.profilesCreate(PROFILE_PARAMS, body);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["location", "sku"]);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects control characters in header values and names", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("a\nb")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("CRLF");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
    expect(() => sanitizeHeaderName("X-Bad Header")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Bad:\r\n")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
  });

  test("client refuses hostile auth tokens and custom headers before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "tok\r\nX-Injected: 1" });
    await expect(client.listOperations()).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
    const headerClient = new OrchidClient({ fetch, headers: { "X-Evil\r\nInjected": "1" } });
    await expect(headerClient.listOperations()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject control characters in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("profiles_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "p\r\nX-Injected: 1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("bounds depth and node count before schema parsing", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertBoundedInput(deep)).toThrow("nesting too deep");
    expect(() => assertBoundedInput(Array.from({ length: 4000 }, () => 1))).toThrow("too large");
    expect(() => assertBoundedInput({ ok: [1, 2, 3] })).not.toThrow();
  });

  test("server rejects hostile payloads without throwing", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    let deep: Record<string, unknown> = {};
    for (let i = 0; i < 40; i += 1) {
      deep = { properties: deep };
    }
    const nested = await server.callTool("endpoints_create", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "p",
      endpointName: "e",
      body: deep,
    });
    expect(nested.isError).toBe(true);
    const oversized = await server.callTool("endpoints_purge_content", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      profileName: "p",
      endpointName: "e",
      body: { contentPaths: Array.from({ length: 1001 }, (_v, i) => `/c/${i}`) },
    });
    expect(oversized.isError).toBe(true);
    const hostileVersion = await server.callTool("list_operations", { apiVersion: `${"a".repeat(5000)}!` });
    expect(hostileVersion.isError).toBe(true);
  });
});

describe("redteam: token leakage and concurrent refresh races", () => {
  test("secrets never appear in error messages", () => {
    expect(redactSecret("HTTP 401 for GET /x with Bearer sk-secret", "sk-secret")).not.toContain("sk-secret");
    expect(redactSecret("no secret here", undefined)).toBe("no secret here");
  });

  test("ApiError messages are redacted and carry the status", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: "sk-live-secret", maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("sk-live-secret");
      expect(error.message).toContain("401");
    }
  });

  test("concurrent callers share exactly one token refresh", async () => {
    let refreshes = 0;
    let resolveRefresh: ((value: string) => void) | undefined;
    const resolver = new TokenResolver(undefined, () => {
      refreshes += 1;
      return new Promise<string>((resolve) => {
        resolveRefresh = resolve;
      });
    });
    const first = resolver.resolve();
    const second = resolver.resolve();
    const third = resolver.resolve();
    expect(refreshes).toBe(1);
    resolveRefresh?.("fresh-token");
    expect(await Promise.all([first, second, third])).toEqual(["fresh-token", "fresh-token", "fresh-token"]);
    const fourth = resolver.resolve();
    expect(refreshes).toBe(2);
    resolveRefresh?.("second-token");
    expect(await fourth).toBe("second-token");
  });

  test("parallel SDK calls perform a single refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.listOperations(), client.listOperations(), client.listOperations()]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});
