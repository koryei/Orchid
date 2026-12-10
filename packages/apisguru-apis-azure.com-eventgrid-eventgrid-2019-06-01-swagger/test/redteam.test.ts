import { describe, expect, test } from "bun:test";
import { OrchidClient, redactSecrets, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB = "sub";
const RG = "rg";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, call: number) => Response | Promise<Response>): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

function deepObject(levels: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < levels; i += 1) {
    const next: Record<string, unknown> = {};
    cursor["level"] = next;
    cursor = next;
  }
  return root;
}

describe("SSRF and origin override", () => {
  test("protocol-relative path cannot move the request to another host", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//attacker.example.com/providers/Microsoft.EventGrid/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("userinfo, unsupported protocols and hostile base URLs are rejected", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:secret@management.azure.com" }).buildUrl("/providers")
    ).toThrow("Credentials in URL are not allowed");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("query parameter names are validated and prototype keys dropped", () => {
    const client = new OrchidClient();
    const hostile: Record<string, string | number> = JSON.parse(
      '{"__proto__": "polluted", "constructor": "polluted", "$top": 5}'
    );
    const url = client.buildUrl("/providers/Microsoft.EventGrid/operations", hostile);
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("constructor")).toBeNull();
    expect(url.searchParams.get("$top")).toBe("5");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(() => client.buildUrl("/providers", { "bad name": "x" })).toThrow("Invalid query parameter name");
    expect(() => client.buildUrl("/providers", { "$filter": "a\r\nInjected: 1" })).toThrow(
      "Invalid control character in query parameter"
    );
  });
});

describe("path traversal", () => {
  test("dot-dot, encoded dot-dot and encoded slashes are rejected", () => {
    const client = new OrchidClient();
    const base = { subscriptionId: SUB, resourceGroupName: RG };
    expect(() => client.topicsGet({ ...base, topicName: "../../etc/passwd" })).toThrow("Path traversal rejected");
    expect(() => client.topicsGet({ ...base, topicName: "%2e%2e%2fetc%2fpasswd" })).toThrow(
      "Path traversal rejected"
    );
    expect(() => client.domainTopicsGet({ ...base, domainName: "d1", domainTopicName: "a%2Fb" })).toThrow(
      "Invalid path separator"
    );
    expect(() => client.topicsGet({ ...base, topicName: "topic%00" })).toThrow("Invalid control character");
  });

  test("scope survives normalisation but rejects traversal and backslashes", () => {
    const client = new OrchidClient();
    expect(
      client.buildUrl(
        "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/eventSubscriptions/es1"
      ).pathname
    ).toBe("/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/eventSubscriptions/es1");
    expect(() =>
      client.eventSubscriptionsGet({ scope: "subscriptions/sub/../../etc", eventSubscriptionName: "es1" })
    ).toThrow("Path traversal rejected");
    expect(() =>
      client.eventSubscriptionsGet({ scope: "subscriptions\\..\\sub", eventSubscriptionName: "es1" })
    ).toThrow("Path traversal rejected");
    expect(() =>
      client.eventSubscriptionsGet({ scope: "subscriptions//sub", eventSubscriptionName: "es1" })
    ).toThrow("Path traversal rejected");
  });
});

describe("prototype pollution", () => {
  test("hostile __proto__ payloads never reach Object.prototype", () => {
    const payload = JSON.parse('{"name": "t1", "__proto__": {"polluted": true}, "constructor": {"prototype": 1}}');
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    return client.topicsGet({ subscriptionId: SUB, resourceGroupName: RG, topicName: "t1" }).then((topic) => {
      expect(topic.name).toBe("t1");
      expect(Object.prototype.hasOwnProperty.call(topic, "__proto__")).toBe(false);
      expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    });
  });

  test("outgoing bodies drop polluting keys before serialization", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "t1", location: "westus2" }));
    const client = new OrchidClient({ fetch });
    const tags: Record<string, string> = JSON.parse('{"env": "test", "__proto__": "polluted"}');
    await client.topicsUpdate({ subscriptionId: SUB, resourceGroupName: RG, topicName: "t1" }, { tags });
    const sent = calls[0]?.body ?? "";
    expect(sent).not.toContain("__proto__");
    expect(JSON.parse(sent)).toEqual({ tags: { env: "test" } });
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("header values with CRLF are rejected", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Tenant": "a\r\nX-Injected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid control character in header value");
  });

  test("tokens with CRLF and invalid header names are rejected", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const tokenClient = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid control character in header value");
    const nameClient = new OrchidClient({ fetch, headers: { "Bad Header": "value" } });
    await expect(nameClient.operationsList()).rejects.toThrow("Invalid header name");
  });
});

describe("ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested JSON responses are rejected", async () => {
    let deep = "1";
    for (let i = 0; i < 80; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const { fetch } = mockFetch(() => new Response(deep, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("nesting depth");
  });

  test("oversized response bodies are rejected", async () => {
    const { fetch } = mockFetch(() => new Response(JSON.stringify({ value: "x".repeat(4096) }), { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, maxResponseBytes: 256 });
    await expect(client.operationsList()).rejects.toThrow("size limit");
  });

  test("Zod schemas reject deep nesting and oversized strings quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    const started = Date.now();
    const deep = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: "t1",
      body: { location: "westus2", properties: deepObject(60) },
    });
    const longFilter = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: "t1",
      body: { location: "westus2" },
      filter: "a".repeat(20000),
    });
    expect(deep.success).toBe(false);
    expect(longFilter.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
    const tagsPollution = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: "t1",
      body: { location: "westus2", tags: JSON.parse('{"env": "test", "__proto__": "polluted"}') },
    });
    expect(tagsPollution.success).toBe(false);
  });
});

describe("token leakage and concurrent refresh", () => {
  test("error messages and MCP results never echo bearer tokens", async () => {
    const leaked = "Bearer super-secret-token-value";
    const { fetch } = mockFetch(() =>
      json({ message: `rejected ${leaked}`, authorization: leaked, key1: "shared-key-value" }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const rendered = JSON.stringify(error instanceof Error ? { message: error.message, body: error } : {});
    expect(rendered).not.toContain("super-secret-token-value");
    expect(rendered).not.toContain("shared-key-value");
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const toolResult = await server.callTool("operations_list", {});
    expect(toolResult.isError).toBe(true);
    expect(toolResult.content[0]?.text ?? "").not.toContain("super-secret-token-value");
    expect(redactSecrets("Authorization: Bearer abcdef123456")).toBe("Authorization: Bearer [REDACTED]");
  });

  test("concurrent callers share a single in-flight token refresh", async () => {
    let issued = 0;
    const tokenProvider = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    };
    const { fetch, calls } = mockFetch((_url, call) => (call <= 4 ? json({ message: "expired" }, 401) : json({ value: [] })));
    const client = new OrchidClient({ fetch, accessTokenProvider: tokenProvider, maxRetries: 2, baseDelayMs: 1 });
    const results = await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(results).toHaveLength(4);
    expect(issued).toBe(2);
    expect(calls).toHaveLength(8);
    expect(calls.every((call) => (call.headers.get("Authorization") ?? "").startsWith("Bearer token-"))).toBe(true);
  });
});
