import { describe, expect, test } from "bun:test";
import { ProductClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import {
  assertSafeBodySize,
  assertSafeJson,
  assertSafeUrl,
  SecurityError,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathSegment,
} from "../src/security";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const BASE = { resourceGroupName: "rg1", serviceName: "apimService1", productId: "testproduct" };
const SERVICE = { resourceGroupName: "rg1", serviceName: "apimService1" };

function recordingFetch(response: () => Response): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(input instanceof Request ? input.url : String(input));
    return response();
  };
  return { fetch: fetchImpl, urls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorCode(fn: () => unknown): string {
  try {
    fn();
  } catch (error: unknown) {
    if (error instanceof SecurityError) {
      return error.code;
    }
    return `unexpected:${String(error)}`;
  }
  return "no-error";
}

describe("red-team: SSRF and origin override", () => {
  test("blocks origin overrides, path injection and embedded credentials", () => {
    const client = new ProductClient({
      baseUrl: "https://management.azure.com",
      subscriptionId: "s",
    });
    expect(errorCode(() => client.buildUrl("/products"))).toBe("no-error");
    expect(errorCode(() => client.buildUrl("//evil.test/steal"))).toBe("URL_PATH");
    expect(errorCode(() => client.buildUrl("/../../evil.test/steal"))).toBe("URL_PATH");
    expect(errorCode(() => client.buildUrl("/a\\b"))).toBe("URL_PATH");
    expect(errorCode(() => assertSafeUrl("https://good.test", "/x"))).toBe("no-error");
    expect(errorCode(() => assertSafeUrl("https://user:pass@good.test", "/x"))).toBe(
      "URL_CREDENTIALS"
    );
    expect(errorCode(() => assertSafeUrl("file:///etc/passwd", "/x"))).toBe("URL_PROTOCOL");
  });

  test("requests always stay on the configured origin", async () => {
    const { fetch, urls } = recordingFetch(() => json({ value: [] }));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    await client.productListByService({ ...SERVICE, resourceGroupName: "rg1" });
    expect(urls).toHaveLength(1);
    expect(new URL(urls[0] ?? "").origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("//evil.test/takeover")).toThrow("unsafe sequence");
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot segments, encoded dot-dot, backslashes and control characters", () => {
    expect(errorCode(() => sanitizePathSegment("productId", "../admin"))).toBe("PATH_TRAVERSAL");
    expect(errorCode(() => sanitizePathSegment("productId", "..%2fadmin"))).toBe("PATH_TRAVERSAL");
    expect(errorCode(() => sanitizePathSegment("productId", "%2e%2e%2fadmin"))).toBe(
      "PATH_TRAVERSAL"
    );
    expect(errorCode(() => sanitizePathSegment("productId", "%252e%252e/admin"))).toBe(
      "PATH_TRAVERSAL"
    );
    expect(errorCode(() => sanitizePathSegment("productId", "a\\b"))).toBe("PATH_TRAVERSAL");
    expect(errorCode(() => sanitizePathSegment("productId", "a\u0000b"))).toBe("PATH_CONTROL");
    expect(errorCode(() => sanitizePathSegment("productId", ""))).toBe("PATH_EMPTY");
    expect(sanitizePathSegment("productId", "a b")).toBe("a%20b");
    expect(sanitizePathSegment("productId", "a/b")).toBe("a%2Fb");
  });

  test("a traversal payload never escapes the product path", async () => {
    const { fetch, urls } = recordingFetch(() => json({ id: "p" }));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    await expect(
      client.productGet({ ...BASE, productId: "../../subscriptions/other" })
    ).rejects.toThrow("path traversal");
    expect(urls).toHaveLength(0);

    await client.productGet({ ...BASE, productId: "safe product" });
    const url = new URL(urls[0] ?? "");
    expect(url.pathname.endsWith("/products/safe%20product")).toBe(true);
    expect(url.pathname).not.toContain("..");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype payloads", async () => {
    const polluted = JSON.parse('{"properties":{"__proto__":{"isAdmin":true}}}') as unknown;
    expect(errorCode(() => assertSafeJson(polluted))).toBe("JSON_POLLUTION");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as unknown;
    expect(errorCode(() => assertSafeJson(nested))).toBe("JSON_POLLUTION");
    expect(errorCode(() => assertSafeJson({ ok: [1, 2, { fine: "yes" }] }))).toBe("no-error");
    expect(Object.prototype.hasOwnProperty.call({}, "isAdmin")).toBe(false);

    const { fetch, urls } = recordingFetch(() => json({ id: "p" }));
    const client = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    await expect(
      client.productCreateOrUpdate({
        ...BASE,
        body: { properties: polluted as { displayName?: string } },
      })
    ).rejects.toThrow("forbidden key");
    expect(urls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("rejects circular bodies", () => {
    const circular: Record<string, unknown> = { name: "loop" };
    circular["self"] = circular;
    expect(errorCode(() => assertSafeJson(circular))).toBe("JSON_CYCLE");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF, bare LF and control characters in header values", async () => {
    expect(errorCode(() => sanitizeHeaderValue("a\r\nX-Evil: 1"))).toBe("HEADER_CRLF");
    expect(errorCode(() => sanitizeHeaderValue("a\nX-Evil: 1"))).toBe("HEADER_CRLF");
    expect(errorCode(() => sanitizeHeaderValue("a\u0000b"))).toBe("HEADER_CONTROL");
    expect(sanitizeHeaderValue("  plain-token  ")).toBe("plain-token");

    const { fetch, urls } = recordingFetch(() => json({ id: "p" }));
    const client = new ProductClient({
      fetch,
      subscriptionId: "s",
      accessToken: "token\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(client.productGet(BASE)).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);

    const ifMatchClient = new ProductClient({ fetch, subscriptionId: "s", maxRetries: 0 });
    await expect(
      ifMatchClient.productDelete({ ...BASE, ifMatch: "*\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and resource exhaustion", () => {
  test("bounds deep nesting and oversized payloads", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(errorCode(() => assertSafeJson(deep, 8))).toBe("JSON_DEPTH");
    expect(errorCode(() => assertSafeBodySize("x".repeat(2_000_000)))).toBe("BODY_TOO_LARGE");
    expect(errorCode(() => assertSafeBodySize("{}"))).toBe("no-error");
  });

  test("MCP schemas reject pathological input quickly and stay strict", () => {
    const started = Date.now();
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: "a".repeat(200_000) }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ resourceGroupName: "a".repeat(200_000) }).success).toBe(
        false
      );
    }
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("MCP handlers reject deeply nested and oversized inputs", async () => {
    const tools = createMcpTools(new ProductClient({ fetch: recordingFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "product_get");
    expect(tool).toBeDefined();
    let deep: Record<string, unknown> = { value: 1 };
    for (let i = 0; i < 100; i += 1) {
      deep = { child: deep };
    }
    const nested = await tool?.handler({ ...BASE, extra: deep });
    expect(nested?.isError).toBe(true);
    expect(nested?.content[0]?.text).toContain("nesting");

    const wide: Record<string, number> = {};
    for (let i = 0; i < 20_000; i += 1) {
      wide[`k${i}`] = i;
    }
    const oversized = await tool?.handler({ ...BASE, extra: wide });
    expect(oversized?.isError).toBe(true);
    expect(oversized?.content[0]?.text).toContain("maximum");

    const server = createMcpServer(
      new ProductClient({ fetch: recordingFetch(() => json({})).fetch })
    );
    const invalid = await server.callTool("product_get", "not-an-object");
    expect(invalid.isError).toBe(true);
  });
});

describe("red-team: token leakage and concurrent auth", () => {
  test("redacts bearer tokens from error messages and tool results", async () => {
    expect(redactSecrets("failed with Bearer sk-live-123456")).toBe("failed with Bearer [REDACTED]");
    expect(redactSecrets("see https://x.test/cb?access_token=abc123&state=1")).toBe(
      "see https://x.test/cb?access_token=[REDACTED]&state=1"
    );

    const leaking: FetchLike = async () => {
      throw new Error("network failed for Authorization: Bearer leaked-token-value");
    };
    const client = new ProductClient({ fetch: leaking, subscriptionId: "s", maxRetries: 0 });
    const thrown = await client.productGet(BASE).catch((err: unknown) => err);
    expect(thrown).toBeInstanceOf(Error);

    const server = createMcpServer(
      new ProductClient({
        fetch: async () =>
          json({ error: { code: "Unauthorized", message: "Bearer leaked-token-value" } }, 401),
        subscriptionId: "s",
        maxRetries: 0,
      })
    );
    const result = await server.callTool("product_get", BASE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    expect(result.content[0]?.text).not.toContain("leaked-token-value");
  });

  test("concurrent requests keep their own abort signals and headers", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      const url = new URL(String(input));
      await new Promise((resolve) => setTimeout(resolve, 1));
      if (init?.signal?.aborted === true) {
        throw new Error("aborted");
      }
      const auth = new Headers(init?.headers).get("Authorization") ?? "none";
      seen.push(`${url.searchParams.get("$top") ?? "none"}:${auth}`);
      return json({ value: [], nextLink: "" });
    };
    const client = new ProductClient({
      fetch: fetchImpl,
      subscriptionId: "s",
      accessToken: "shared-token",
      maxRetries: 0,
    });
    const alive = new AbortController();
    const dead = new AbortController();
    dead.abort();
    const results = await Promise.allSettled([
      client.productListByService({ ...SERVICE, top: 1 }, { signal: alive.signal }),
      client.productListByService({ ...SERVICE, top: 2 }, { signal: dead.signal }),
      client.productListByService({ ...SERVICE, top: 3 }),
    ]);
    expect(results[0]?.status).toBe("fulfilled");
    expect(results[1]?.status).toBe("rejected");
    expect(results[2]?.status).toBe("fulfilled");
    expect(seen).toContain("1:Bearer shared-token");
    expect(seen).toContain("3:Bearer shared-token");
    expect(seen).not.toContain("2:Bearer shared-token");
  });

  test("endpoint manifest and MCP catalogue remain at 100% parity", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcp = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(sdk.size).toBe(25);
    expect(mcp.size).toBe(25);
    for (const key of sdk) {
      expect(mcp.has(key)).toBe(true);
    }
    expect(createClient().baseUrl).toBe("https://management.azure.com");
  });
});
