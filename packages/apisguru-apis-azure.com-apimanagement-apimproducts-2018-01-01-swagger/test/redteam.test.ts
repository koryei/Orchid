import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  ValidationError,
  createClient,
  redactSecrets,
  type FetchLike,
} from "../src/client";
import { MAX_INPUT_DEPTH, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SERVICE = { subscriptionId: "subid", resourceGroupName: "rg1", serviceName: "apimService1" };
const PRODUCT = { ...SERVICE, productId: "testproduct" };

function isValidationFailure(error: unknown): boolean {
  return error instanceof ValidationError;
}

describe("SSRF and origin override", () => {
  test("rejects base URLs that are not http(s) or carry credentials or query overrides", () => {
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const gopherClient = new OrchidClient({ baseUrl: "gopher://evil.test" });
    expect(() => gopherClient.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const plainHttp = new OrchidClient({ baseUrl: "http://evil.test" });
    expect(() => plainHttp.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const credentialed = new OrchidClient({ baseUrl: "https://user:pass@evil.test" });
    expect(() => credentialed.buildUrl("/subscriptions/x")).toThrow("embedded credentials");
    const queryOverride = new OrchidClient({ baseUrl: "https://evil.test/?next=http://169.254.169.254" });
    expect(() => queryOverride.buildUrl("/subscriptions/x")).toThrow("query strings and fragments");
    const localhost = new OrchidClient({ baseUrl: "http://localhost:8080" });
    expect(localhost.buildUrl("/subscriptions/x").origin).toBe("http://localhost:8080");
  });

  test("keeps the request on the configured origin when a path tries to escape", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    const url = client.buildUrl(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apim/products"
    );
    expect(url.origin).toBe("https://management.azure.com");
    await client.listByService(SERVICE);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("/subscriptions/../../@evil.test/x")).toThrow(
      "traversal or control characters"
    );
  });
});

describe("path traversal", () => {
  test("rejects dot segments, encoded dots and encoded slashes in path parameters", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    for (const productId of ["../../x", "..%2f..%2fx", "%2e%2e%2fx", "a/b", "a\\b", "a%2Fb"]) {
      const error = await client.get({ ...PRODUCT, productId }).catch((err: unknown) => err);
      expect(isValidationFailure(error)).toBe(true);
    }
    await expect(client.get({ ...PRODUCT, productId: "..%00" })).rejects.toThrow("Invalid productId");
    await expect(client.get({ ...PRODUCT, productId: "a#b" })).rejects.toThrow("Invalid productId");
    expect(calls).toHaveLength(0);
  });

  test("encodes accepted identifiers instead of splicing them raw", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.get({ ...PRODUCT, productId: "product-1" });
    await client.addApi({ ...PRODUCT, apiId: "echo-api;rev=2" });
    expect(calls).toHaveLength(2);
    const productPath = new URL(calls[0]?.url ?? "").pathname;
    expect(productPath.endsWith("/products/product-1")).toBe(true);
    expect(productPath.includes("..")).toBe(false);
    const apiPath = new URL(calls[1]?.url ?? "").pathname;
    expect(apiPath.endsWith("/apis/echo-api%3Brev%3D2")).toBe(true);
  });
});

describe("prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON bodies", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}');
    await expect(
      client.createOrUpdate({ ...PRODUCT, body: polluted as { properties?: { displayName?: string } } })
    ).rejects.toThrow("Prototype pollution attempt rejected");
    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(
      client.update({ ...PRODUCT, ifMatch: "*", body: nested as { properties?: { displayName?: string } } })
    ).rejects.toThrow("Prototype pollution attempt rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool input with __proto__ is refused before any handler runs", async () => {
    const { fetch, calls } = recorder();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const hostile = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"r","serviceName":"svc","productId":"p","__proto__":{"isAdmin":true}}'
    );
    const result = await server.callTool("product_get", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution attempt rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF in auth token, custom headers and If-Match", async () => {
    const { fetch, calls } = recorder();
    const injected = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(injected.listByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");

    const headerClient = new OrchidClient({ fetch, headers: { "X-Test": "v\nX-Evil: 1" } });
    await expect(headerClient.listByService(SERVICE)).rejects.toThrow("Invalid CRLF sequence");

    const badName = new OrchidClient({ fetch, headers: { "X-Bad\r\nInjected": "v" } });
    await expect(badName.listByService(SERVICE)).rejects.toThrow("Invalid header name");

    const ifMatchClient = new OrchidClient({ fetch });
    await expect(ifMatchClient.delete({ ...PRODUCT, ifMatch: "*\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("ReDoS, oversized payloads and deep nesting", () => {
  test("MCP schemas reject oversized strings and unbounded paging values", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "product_list_by_service");
    if (!tool) throw new Error("tool missing");
    const huge = "a".repeat(300);
    expect(tool.inputSchema.safeParse({ ...SERVICE, filter: huge }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...SERVICE, top: 10 ** 12 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...SERVICE, skip: -1 }).success).toBe(false);
    const unbalanced = "'".repeat(4_001);
    const started = performance.now();
    expect(tool.inputSchema.safeParse({ ...SERVICE, filter: unbalanced }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
    expect(tool.inputSchema.safeParse({ ...SERVICE, filter: "name eq 'starter'" }).success).toBe(true);
  });

  test("rejects deeply nested payloads in both SDK and MCP layers", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, maxDepth: 4 });
    const deep = JSON.parse("[".repeat(64) + "]".repeat(64));
    await expect(
      client.createOrUpdate({ ...PRODUCT, body: deep as { properties?: { displayName?: string } } })
    ).rejects.toThrow("nesting exceeds the maximum depth");
    expect(calls).toHaveLength(0);

    const server = createMcpServer(client);
    let hostile: Record<string, unknown> = { value: true };
    for (let i = 0; i < MAX_INPUT_DEPTH + 2; i += 1) {
      hostile = { nested: hostile };
    }
    const result = await server.callTool("product_get", { ...PRODUCT, extra: hostile });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting exceeds the maximum depth");
    expect(calls).toHaveLength(0);
  });

  test("rejects bodies above the configured byte budget", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, maxBodyBytes: 64 });
    await expect(
      client.update({
        ...PRODUCT,
        ifMatch: "*",
        body: { properties: { displayName: "x".repeat(256) } },
      })
    ).rejects.toThrow("Payload exceeds the maximum size");
    expect(calls).toHaveLength(0);
  });
});

describe("auth token leakage and refresh races", () => {
  test("error messages and bodies never contain the bearer token", async () => {
    const token = "super-secret-token-value";
    const fetchImpl: FetchLike = async () =>
      new Response(`{"error":{"message":"rejected ${token}"}}`, { status: 401 });
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token });
    const error = await client.get(PRODUCT).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes(token)).toBe(false);
    const body = error instanceof Object && "body" in error ? JSON.stringify(error.body) : "";
    expect(body.includes(token)).toBe(false);
    expect(redactSecrets(`Authorization: Bearer ${token}`).includes(token)).toBe(false);
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    let resolveToken: (value: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      resolveToken = resolve;
    });
    const { fetch, calls } = recorder();
    const client = createClient({
      fetch,
      tokenProvider: () => {
        refreshes += 1;
        return gate;
      },
    });
    const pending = [client.get(PRODUCT), client.get(PRODUCT), client.get(PRODUCT)];
    resolveToken("shared-token");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer shared-token");
    }
  });

  test("a rejected refresh is not cached and surfaces no secret", async () => {
    let attempts = 0;
    const client = createClient({
      fetch: recorder().fetch,
      tokenProvider: async () => {
        attempts += 1;
        throw new Error("refresh failed for Bearer leaky-token");
      },
    });
    const error = await client.get(PRODUCT).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error instanceof Error ? error.message : "").includes("leaky-token")).toBe(false);
    expect(attempts).toBe(1);
  });
});
