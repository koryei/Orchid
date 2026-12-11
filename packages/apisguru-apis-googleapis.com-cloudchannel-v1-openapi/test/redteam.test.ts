import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CloudChannelClient,
  MAX_BODY_BYTES,
  SDK_ENDPOINTS,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const ORIGIN = "https://cloudchannel.googleapis.com";

interface Recorded {
  url: string;
  method: string;
  authorization: string | null;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function toolNamed(toolName: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === toolName);
  if (!tool) {
    throw new Error(`missing tool ${toolName}`);
  }
  return tool;
}

describe("red team: SSRF and origin override", () => {
  test("hostile path parameters can never change the request origin", () => {
    const client = new CloudChannelClient({ fetch: mockFetch(() => json({})).fetch });
    const hostile = ["//evil.test/steal", "https://evil.test/steal", "@evil.test", "\\\\evil.test", "accounts/A1/../../evil"];
    for (const value of hostile) {
      let url: URL | null = null;
      try {
        url = client.buildUrl("/v1/{name}", { name: value });
      } catch (error) {
        expect(error instanceof Error).toBe(true);
        continue;
      }
      expect(url.origin).toBe(ORIGIN);
      expect(url.hostname).toBe("cloudchannel.googleapis.com");
    }
    expect(client.buildUrl("//evil.test/v1/products").origin).toBe(ORIGIN);
  });

  test("rejects credential smuggling, query injection and unsupported protocols", () => {
    const fetch = mockFetch(() => json({})).fetch;
    expect(() => new CloudChannelClient({ fetch, baseUrl: "https://user:pass@cloudchannel.googleapis.com" }).buildUrl("/v1/products")).toThrow(
      "Credentials in the base URL are not allowed"
    );
    expect(() => new CloudChannelClient({ fetch, baseUrl: "file:///etc/passwd" }).buildUrl("/v1/products")).toThrow(
      "Unsupported protocol"
    );
    const client = new CloudChannelClient({ fetch });
    expect(() => client.buildUrl("/v1/{name}", { name: "accounts/A1?url=https://evil.test" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/{name}", { name: "accounts/A1#fragment" })).toThrow("Unsafe path parameter");
  });
});

describe("red team: path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal plus encoded slashes", () => {
    const client = new CloudChannelClient({ fetch: mockFetch(() => json({})).fetch });
    const vectors = [
      "../etc/passwd",
      "accounts/../../etc/passwd",
      "%2e%2e%2fetc%2fpasswd",
      "%252e%252e%252fetc",
      "..%2f..%2fsecret",
      "accounts%2f..%2fsecret",
      "accounts\\..\\secret",
    ];
    for (const vector of vectors) {
      expect(() => client.buildUrl("/v1/{name}", { name: vector })).toThrow("Unsafe path parameter");
    }
  });

  test("keeps legitimate resource names and normalises leading slashes", () => {
    const client = new CloudChannelClient({ fetch: mockFetch(() => json({})).fetch });
    const url = client.buildUrl("/v1/{parent}/entitlements", { parent: "/accounts/A1/customers/C1" });
    expect(url.pathname).toBe("/v1/accounts/A1/customers/C1/entitlements");
    expect(url.origin).toBe(ORIGIN);
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype in JSON bodies before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new CloudChannelClient({ fetch });
    const protoBody = JSON.parse('{"orgDisplayName":"Acme","__proto__":{"polluted":true}}');
    await expect(client.createCustomer({ parent: "accounts/A1", body: protoBody })).rejects.toThrow("prototype pollution blocked");
    const nested = JSON.parse('{"channelPartnerLink":{"constructor":{"prototype":{"polluted":true}}}}');
    await expect(client.createChannelPartnerLink({ parent: "accounts/A1", body: nested })).rejects.toThrow(
      "prototype pollution blocked"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("rejects pollution keys in path and query parameter names", () => {
    const client = new CloudChannelClient({ fetch: mockFetch(() => json({})).fetch });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/v1/products", {}, query)).toThrow("Unsafe query parameter name");
    expect(() => client.buildUrl("/v1/{name}", JSON.parse('{"__proto__":"accounts/A1"}'))).toThrow(
      "Unsafe path parameter name"
    );
  });

  test("MCP body schema rejects pollution keys", () => {
    const tool = toolNamed("create_customer");
    const parsed = tool.inputSchema.safeParse({ parent: "accounts/A1", body: JSON.parse('{"__proto__":{"x":1}}') });
    expect(parsed.success).toBe(false);
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in the bearer token, custom header values and header names", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(new CloudChannelClient({ fetch, accessToken: "abc\r\nX-Evil: 1", maxRetries: 0 }).listProducts()).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    await expect(
      new CloudChannelClient({ fetch, headers: { "X-Custom": "value\r\nX-Evil: 1" }, maxRetries: 0 }).listProducts()
    ).rejects.toThrow("Invalid CRLF sequence");
    await expect(
      new CloudChannelClient({ fetch, headers: { "X-Bad\r\nX-Evil": "1" }, maxRetries: 0 }).listProducts()
    ).rejects.toThrow("control characters");
  });

  test("rejects CRLF and control characters in path and query values", () => {
    const client = new CloudChannelClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1/{name}", { name: "accounts/A1\r\nX-Evil: 1" })).toThrow("control characters");
    expect(() => client.buildUrl("/v1/products", {}, { filter: "a\u0000b" })).toThrow("control characters");
  });
});

describe("red team: ReDoS and oversized payload denial of service", () => {
  test("rejects deeply nested and oversized bodies in linear time", async () => {
    const client = new CloudChannelClient({ fetch: mockFetch(() => json({})).fetch });
    let deep: unknown = { leaf: true };
    for (let level = 0; level < 64; level += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    await expect(client.createCustomer({ parent: "accounts/A1", body: deep })).rejects.toThrow("maximum nesting depth");
    await expect(
      client.createCustomer({ parent: "accounts/A1", body: { orgDisplayName: "a".repeat(MAX_BODY_BYTES + 16) } })
    ).rejects.toThrow("maximum size");
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("MCP schemas bound every string and array so hostile input fails fast", () => {
    const tool = toolNamed("list_operations");
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ name: "accounts/A1", filter: "a".repeat(500_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ name: "accounts/A1", pageToken: "a".repeat(500_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ name: "a".repeat(500_000) }).success).toBe(false);
    const skus = toolNamed("query_eligible_billing_accounts");
    expect(skus.inputSchema.safeParse({ customer: "accounts/A1/customers/C1", skus: Array(1000).fill("skus/S1") }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("red team: token leakage and OAuth refresh races", () => {
  test("error messages never echo the bearer token or API key", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad token top-secret-token" }, 403));
    const client = new CloudChannelClient({ fetch, accessToken: "top-secret-token", apiKey: "key-secret", maxRetries: 0 });
    const error = await client.listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("top-secret-token");
      expect(error.message).toContain("[REDACTED]");
      expect(error.message).toContain("HTTP 403");
    }
  });

  test("MCP tool errors redact bearer material", async () => {
    const { fetch } = mockFetch(() => new Response("Bearer leaked.token.value", { status: 500 }));
    const server = createMcpServer(new CloudChannelClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("list_products", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("leaked.token.value");
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent OAuth refresh runs exactly once and every retry uses the fresh token", async () => {
    let refreshCalls = 0;
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      seen.push(authorization);
      if (authorization === "Bearer expired-token") {
        return json({ error: "token expired" }, 401);
      }
      return json({ products: [] });
    };
    const client = new CloudChannelClient({ fetch: fetchImpl, accessToken: "expired-token", maxRetries: 2, baseDelayMs: 1 });
    client.setRefreshHandler(async () => {
      refreshCalls += 1;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 10);
      });
      return "fresh-token";
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.listProducts()));
    expect(results).toHaveLength(8);
    expect(refreshCalls).toBe(1);
    expect(seen.filter((value) => value === "Bearer fresh-token").length).toBeGreaterThanOrEqual(8);
    expect(seen.filter((value) => value === "Bearer expired-token")).toHaveLength(8);
  });

  test("refresh handler rejects malformed tokens instead of leaking them", async () => {
    const { fetch } = mockFetch(() => json({}, 401));
    const client = new CloudChannelClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    client.setRefreshHandler(async () => "bad\r\ntoken");
    await expect(client.refreshAccessToken()).rejects.toThrow("invalid access token");
    await expect(new CloudChannelClient({ fetch }).refreshAccessToken()).rejects.toThrow("No OAuth refresh handler registered");
  });
});

describe("red team: endpoint parity is preserved", () => {
  test("SDK manifest and MCP catalogue still cover every operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(43);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    const tools = createMcpTools(new CloudChannelClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(tools).toHaveLength(43);
  });
});
