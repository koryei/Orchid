import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike, type JsonObject, type ProductScope } from "../src/client";
import { createMcpServer } from "../src/mcp";

const scope: ProductScope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
  productId: "unlimited",
};

const SECRET = "super-secret-bearer-token-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(
  handler: (url: URL) => Response = () => new Response("{}", { status: 200 })
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function failingFetch(error: Error): FetchLike {
  return async () => {
    throw error;
  };
}

describe("redteam: SSRF and origin override", () => {
  test("buildUrl stays on the configured origin", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/products");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/products");
  });

  test("protocol-relative and traversal paths are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example.test/steal")).toThrow("protocol-relative");
    expect(() => client.buildUrl("/products/../..//evil.example.test")).toThrow("traversal");
    expect(() => client.buildUrl("/products/%2e%2e/secret")).toThrow("traversal");
    expect(() => client.buildUrl("/products/%2E%2E/secret")).toThrow("traversal");
  });

  test("non-http base URL, credentials and query smuggling are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/products")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@management.azure.com" }).buildUrl("/products")).toThrow(
      "must not embed credentials"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com?x=1" }).buildUrl("/products")
    ).toThrow("query or fragment");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot-dot, encoded dot-dot and encoded slashes are rejected", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    for (const evil of ["../../subscriptions", "%2e%2e%2fsecret", "a/b", "a\\b", "..\\.."]) {
      await expect(client.getProduct({ ...scope, productId: evil })).rejects.toThrow(/path/i);
    }
    expect(calls).toHaveLength(0);
  });

  test("control characters and malformed percent-encoding are rejected", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.getProductTag({ ...scope, childId: "tag%00" })).rejects.toThrow("control characters");
    await expect(client.getProductTag({ ...scope, childId: "bad%zz" })).rejects.toThrow("malformed percent-encoding");
  });

  test("benign identifiers stay encoded and reach the expected path", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await client.getProductTag({ ...scope, childId: "tag 1" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/products/unlimited/tags/tag%201")).toBe(true);
  });

  test("oversized path parameter is refused", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.getProduct({ ...scope, productId: "a".repeat(5_000) })).rejects.toThrow("maximum length");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ payload is refused before serialisation", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    await expect(client.createOrUpdateProduct(scope, polluted)).rejects.toThrow("Prototype pollution");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("nested constructor.prototype payload is refused", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    const nested = JSON.parse('{"a":{"b":{"constructor":{"prototype":{"x":1}}}}}') as JsonObject;
    await expect(client.createOrUpdateProduct(scope, nested)).rejects.toThrow("Prototype pollution");
  });

  test("dangerous query keys are refused even when built via JSON.parse", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const polluted = JSON.parse('{"__proto__":"1"}') as Record<string, string>;
    expect(() => client.buildUrl("/products", polluted)).toThrow("Unsafe query parameter name");
    expect(() => client.buildUrl("/products", { constructor: "1" })).toThrow("Unsafe query parameter name");
    expect(() => client.buildUrl("/products", { "a b": "1" })).toThrow("Invalid query parameter name");
  });

  test("MCP schema rejects pollution keys and reports an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const payload = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"r","serviceName":"v","productId":"p","body":{"__proto__":{"x":1}}}'
    );
    const result = await server.callTool("product_create_or_update", payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("Bearer");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in access token is refused at request time", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(client.getProduct(scope)).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in custom and per-call headers is refused", async () => {
    const { fetch } = recordingFetch();
    const dirty = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(dirty.getProduct(scope)).rejects.toThrow("CRLF");
    const clean = new OrchidClient({ fetch });
    await expect(clean.createOrUpdateProduct(scope, {}, { ifMatch: 'x"\r\nX-Evil: 1' })).rejects.toThrow("CRLF");
  });

  test("header name smuggling and Host override are refused", async () => {
    const { fetch, calls } = recordingFetch();
    const smuggled = new OrchidClient({ fetch, headers: { "X-Ok\r\nHost": "evil.example.test" } });
    await expect(smuggled.getProduct(scope)).rejects.toThrow("Invalid header name");
    const hostOverride = new OrchidClient({ fetch, headers: { Host: "evil.example.test" } });
    await expect(hostOverride.getProduct(scope)).rejects.toThrow("Forbidden header name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deep payloads", () => {
  test("deeply nested payload is refused without stack exhaustion", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    let deep = "1";
    for (let i = 0; i < 400; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const payload = JSON.parse(deep) as JsonObject;
    await expect(client.createOrUpdateProduct(scope, payload)).rejects.toThrow("nesting depth");
  });

  test("oversized payload is refused", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch });
    const huge: JsonObject = { blob: "x".repeat(5 * 1024 * 1024) };
    await expect(client.createOrUpdateProduct(scope, huge)).rejects.toThrow("maximum size");
  });

  test("MCP schema bounds deep nesting and long strings quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    let cursor: Record<string, unknown> = { a: 1 };
    for (let i = 0; i < 64; i += 1) {
      cursor = { a: cursor };
    }
    const deepInput: Record<string, unknown> = {
      subscriptionId: "s",
      resourceGroupName: "r",
      serviceName: "v",
      productId: "p",
      body: cursor,
    };
    const started = Date.now();
    const nested = await server.callTool("product_create_or_update", deepInput);
    const longString = await server.callTool("product_get", { ...scope, productId: "x".repeat(10_000) });
    expect(nested.isError).toBe(true);
    expect(longString.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("transport error messages never contain the token", async () => {
    const client = new OrchidClient({
      accessToken: SECRET,
      maxRetries: 0,
      fetch: failingFetch(new Error(`socket hang up while sending Bearer ${SECRET}`)),
    });
    const error = await client.getProduct(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("HTTP error messages never contain the token", async () => {
    const { fetch } = recordingFetch(() => new Response(`{"error":"bad token ${SECRET}"}`, { status: 400 }));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.getProduct(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
    }
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch();
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.getProduct(scope),
      client.getProduct(scope),
      client.getProduct(scope),
      client.getProduct(scope),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
  });

  test("401 invalidates the cached token so the next call refreshes once", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch(() => new Response("{}", { status: 401 }));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessTokenProvider: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.getProduct(scope)).rejects.toThrow("HTTP 401");
    await expect(client.getProduct(scope)).rejects.toThrow("HTTP 401");
    expect(refreshes).toBe(2);
  });
});
