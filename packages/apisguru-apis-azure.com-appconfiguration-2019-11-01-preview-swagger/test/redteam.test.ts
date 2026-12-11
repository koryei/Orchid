import { describe, expect, test } from "bun:test";
import { AppConfigurationClient, ApiError, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  TokenSource,
  assertSafeBaseUrl,
  fillPath,
  mergeHeaders,
  redactSecrets,
  sanitizeJson,
} from "../src/security";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myResourceGroup";
const STORE = "contoso";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("rejects cross-origin, credential-bearing and scheme-confused base URLs", () => {
    expect(() => assertSafeBaseUrl("http://user:pass@management.azure.com")).toThrow("URL credentials");
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("https://management.azure.com\\@evil.test")).toThrow();
    expect(() => new AppConfigurationClient({ baseUrl: "http://169.254.169.254" }).buildUrl("/providers")).not.toThrow();
    expect(
      () => new AppConfigurationClient({ baseUrl: "https://management.azure.com" }).buildUrl("//evil.test/providers")
    ).toThrow("SSRF blocked");
    expect(
      () => new AppConfigurationClient({ baseUrl: "https://management.azure.com" }).buildUrl("/providers\r\nHost: evil")
    ).toThrow("Invalid characters in request path");
  });

  test("never follows a redirect-style absolute path to another host", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new AppConfigurationClient({ fetch, baseUrl: "https://management.azure.com" });
    await client.listOperations();
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("/providers", JSON.parse('{"__proto__":"x"}'))).toThrow("Unsafe query parameter");
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot, encoded dot, encoded slash and backslash segments", () => {
    const hostile = ["..", ".", "%2e%2e", "%2E%2E%2F", "..%2f..", "a/b", "a\\b", "%2f"];
    for (const payload of hostile) {
      expect(() => fillPath("/subscriptions/{subscriptionId}", { subscriptionId: payload })).toThrow(
        "Path traversal segment rejected"
      );
    }
    expect(() => fillPath("/subscriptions/{subscriptionId}", { subscriptionId: "ok\u0000" })).toThrow(
      "control character"
    );
    expect(() => fillPath("/subscriptions/{subscriptionId}", { subscriptionId: undefined })).toThrow(
      "Missing path parameter"
    );
    expect(fillPath("/subscriptions/{subscriptionId}", { subscriptionId: "abc-123" })).toBe("/subscriptions/abc-123");
  });

  test("SDK methods reject traversal before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppConfigurationClient({ fetch });
    await expect(client.getConfigurationStore(SUBSCRIPTION, "%2e%2e", STORE)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(
      client.getPrivateEndpointConnection(SUBSCRIPTION, RESOURCE_GROUP, STORE, "..%2f..%2fsecrets")
    ).rejects.toThrow("Path traversal segment rejected");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas refuse separators inside path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new AppConfigurationClient({ fetch }));
    const result = await server.callTool("private_link_resources_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "../admin",
      configStoreName: STORE,
      groupName: "../../keys",
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops polluting keys and keeps clean data", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"safe":2}');
    const clean = sanitizeJson(polluted) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["safe"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(clean.safe).toBe(2);
  });

  test("SDK never merges __proto__ from headers or query into shared state", () => {
    expect(() => mergeHeaders(JSON.parse('{"__proto__":"x"}'))).toThrow("Unsafe header name");
    expect(() => mergeHeaders({ "X-Test\r\nHost": "evil" })).toThrow("Invalid header name");
    expect(() => mergeHeaders({ "X-Test": "a\r\nHost: evil" })).toThrow("Invalid CRLF");
    const merged = mergeHeaders({ "X-Ok": "1" }, undefined, { Accept: "application/json" });
    expect(merged).toEqual({ "X-Ok": "1", Accept: "application/json" });
    expect(Object.prototype.hasOwnProperty.call(merged, "__proto__")).toBe(false);
  });

  test("MCP rejects prototype-polluting tool input", async () => {
    const server = createMcpServer(new AppConfigurationClient({ fetch: mockFetch(() => json({})).fetch }));
    const hostile = JSON.parse(
      `{"subscriptionId":"${SUBSCRIPTION}","resourceGroupName":"rg","configStoreName":"${STORE}","__proto__":{"isAdmin":true}}`
    );
    const result = await server.callTool("configuration_stores_get", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe key");
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse(hostile);
      expect(parsed.success).toBe(false);
    }
  });
});

describe("redteam: CRLF and header injection", () => {
  test("constructor rejects injected header values and token CRLF", async () => {
    expect(() => new AppConfigurationClient({ headers: { "X-Token": "abc\r\nX-Admin: true" } })).toThrow(
      "Invalid CRLF"
    );
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new AppConfigurationClient({ fetch, token: "abc\r\nX-Admin: true" });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("X-Admin");
    }
    expect(calls).toHaveLength(0);
  });

  test("query parameter names with CRLF are refused", () => {
    const client = new AppConfigurationClient();
    expect(() => client.buildUrl("/providers", { "x\r\nHost": "evil" })).toThrow("Invalid CRLF");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested JSON is refused instead of exhausting the stack", () => {
    const nested = `${"[".repeat(200)}${"]".repeat(200)}`;
    expect(() => sanitizeJson(JSON.parse(nested))).toThrow("nesting too deep");
    const objectNesting = `${'{"a":'.repeat(200)}1${"}".repeat(200)}`;
    expect(() => sanitizeJson(JSON.parse(objectNesting))).toThrow("nesting too deep");
  });

  test("deeply nested MCP input is refused without running the handler", async () => {
    const server = createMcpServer(new AppConfigurationClient({ fetch: mockFetch(() => json({})).fetch }));
    const deep = JSON.parse(`${'{"a":'.repeat(100)}1${"}".repeat(100)}`);
    const result = await server.callTool("operations_list", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
  });

  test("oversized skip token and oversized response bodies are refused", async () => {
    const server = createMcpServer(new AppConfigurationClient({ fetch: mockFetch(() => json({})).fetch }));
    const bigToken = await server.callTool("operations_list", { skipToken: "a".repeat(5000) });
    expect(bigToken.isError).toBe(true);

    const huge = mockFetch(() => new Response(`"${"a".repeat(9 * 1024 * 1024)}"`, { status: 200 }));
    const client = new AppConfigurationClient({ fetch: huge.fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Response body too large");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never echo the bearer token", async () => {
    const secret = "super-secret-bearer-value";
    const { fetch } = mockFetch(() => new Response(`{bad-json-${secret}`, { status: 200 }));
    const client = new AppConfigurationClient({ fetch, token: secret, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
    }

    const failing = mockFetch(() => {
      throw new Error(`socket closed while sending ${secret}`);
    });
    const networkClient = new AppConfigurationClient({ fetch: failing.fetch, token: secret, maxRetries: 0 });
    const networkError = await networkClient.listOperations().catch((err: unknown) => err);
    expect(networkError instanceof Error).toBe(true);
    if (networkError instanceof Error) {
      expect(networkError.message).not.toContain(secret);
    }
    expect(redactSecrets(`leak ${secret}`, [secret])).toBe("leak [REDACTED]");
  });

  test("concurrent refresh is single-flight and never exposes a half-written token", async () => {
    let refreshes = 0;
    const source = new TokenSource(undefined, async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    });
    const values = await Promise.all(Array.from({ length: 10 }, () => source.get()));
    expect(refreshes).toBe(1);
    expect(new Set(values)).toEqual(new Set(["fresh-token"]));

    const failing = new TokenSource(undefined, async () => {
      throw new Error("refresh denied");
    });
    await expect(failing.get()).rejects.toThrow("refresh denied");
    await expect(failing.get()).rejects.toThrow("refresh denied");
  });

  test("concurrent SDK calls share one token refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new AppConfigurationClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "provider-token";
      },
    });
    await Promise.all([client.listOperations(), client.listOperations(), client.listOperations()]);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer provider-token")).toBe(true);
  });

  test("MCP tool errors redact and report status without secrets", async () => {
    const secret = "tool-secret-token";
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: `bad ${secret}` }, 403));
    const tools = createMcpTools(new AppConfigurationClient({ fetch, token: secret }));
    const tool = tools.find((entry) => entry.name === "configuration_stores_get");
    if (!tool) {
      throw new Error("configuration_stores_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: STORE,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });
});
