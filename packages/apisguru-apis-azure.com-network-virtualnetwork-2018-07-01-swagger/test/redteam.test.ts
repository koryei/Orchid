import { describe, expect, test } from "bun:test";
import { VirtualNetworkClient, createClient } from "../src/client-core.js";
import { createMcpTools } from "../src/mcp.js";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly authorization: string | null;
}

const SUB = "subid";
const RG = "rg1";
const VNET = "vnet1";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("red team: SSRF and origin override", () => {
  test("rejects an absolute URL smuggled into the request path", () => {
    const client = createClient();
    expect(() => client.buildUrl("https://evil.test/collect")).toThrow("Absolute URL rejected");
    expect(() => client.buildUrl("//evil.test/collect")).toThrow("Protocol-relative path rejected");
  });

  test("rejects a base URL carrying embedded credentials", () => {
    const client = createClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Credentials are not allowed");
  });

  test("keeps every request on the configured origin", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/virtualNetworks");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });
});

describe("red team: path traversal", () => {
  test("rejects dot segments, encoded dot segments and encoded slashes in path parameters", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getVirtualNetwork(SUB, RG, "..")).rejects.toThrow("Path traversal");
    await expect(client.getVirtualNetwork(SUB, RG, "%2e%2e")).rejects.toThrow("Path traversal");
    await expect(client.getVirtualNetwork(SUB, RG, "%252e%252e")).rejects.toThrow("Path traversal");
    await expect(client.getVirtualNetwork(SUB, RG, "a%2Fb")).rejects.toThrow("Path traversal");
    await expect(client.getVirtualNetwork(SUB, RG, "a\\b")).rejects.toThrow("Unsafe characters");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects traversal in a raw request path before building the URL", () => {
    const client = createClient();
    expect(() => client.buildUrl("/subscriptions/../admin")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/subscriptions/%2e%2e/admin")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/subscriptions/a%00b")).toThrow("Encoded control character");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in a JSON request body", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const protoBody = JSON.parse('{"__proto__":{"polluted":true}}');
    const ctorBody = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');

    await expect(
      client.createOrUpdateVirtualNetwork(SUB, RG, VNET, protoBody as unknown as { location?: string })
    ).rejects.toThrow("Unsafe object key rejected");
    await expect(
      client.updateVirtualNetworkTags(SUB, RG, VNET, ctorBody as unknown as { tags?: Record<string, string> })
    ).rejects.toThrow("Unsafe object key rejected");
    expect(mock.calls.length).toBe(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("rejects prototype-polluting query parameter names", () => {
    const client = createClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/subscriptions", query)).toThrow("Unsafe query parameter name");
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in a bearer token at construction time", () => {
    expect(() => createClient({ token: "abc\r\nX-Injected: 1" })).toThrow("Invalid CRLF sequence");
    expect(() => createClient({ token: "abc\u0000" })).toThrow("Invalid control character");
  });

  test("rejects CRLF in a custom header name or value before any request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const badValue = createClient({ fetch: mock.fetch, headers: { "X-Tenant": "a\r\nInjected: 1" } });
    await expect(badValue.listAllVirtualNetworks(SUB)).rejects.toThrow("Invalid CRLF sequence");

    const badName = createClient({ fetch: mock.fetch, headers: { "X-Bad\r\nInjected": "1" } });
    await expect(badName.listAllVirtualNetworks(SUB)).rejects.toThrow("Unsafe query parameter name");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects control characters in a query parameter value", () => {
    const client = createClient();
    expect(() => client.buildUrl("/subscriptions", { ipAddress: "10.0.0.1\r\nX: 1" })).toThrow(
      "Control character rejected"
    );
  });
});

describe("red team: payload denial of service", () => {
  test("rejects deeply nested request bodies", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    let deep: unknown = "leaf";
    for (let index = 0; index < 200; index += 1) {
      deep = { nested: deep };
    }
    await expect(
      client.createOrUpdateVirtualNetwork(SUB, RG, VNET, deep as unknown as { location?: string })
    ).rejects.toThrow("Payload nesting too deep");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects oversized request bodies and query values", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const huge = { location: "x".repeat(1_100_000) };
    await expect(client.createOrUpdateVirtualNetwork(SUB, RG, VNET, huge)).rejects.toThrow(
      "Request body exceeds maximum size"
    );

    const longQuery = createClient();
    expect(() => longQuery.buildUrl("/subscriptions", { expand: "y".repeat(5_000) })).toThrow(
      "Query parameter too long"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("MCP schemas reject oversized and control-character input quickly", async () => {
    const tools = createMcpTools(new VirtualNetworkClient());
    const listAll = tools.find((tool) => tool.operationId === "VirtualNetworks_ListAll");
    expect(listAll).toBeDefined();
    if (!listAll) return;

    const started = Date.now();
    const oversized = listAll.inputSchema.safeParse({ subscriptionId: "/".repeat(200_000) });
    const elapsed = Date.now() - started;
    expect(oversized.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);

    expect(listAll.inputSchema.safeParse({ subscriptionId: "sub\nInjected: 1" }).success).toBe(false);
    expect(listAll.inputSchema.safeParse({ subscriptionId: "sub/../admin" }).success).toBe(false);
  });

  test("MCP handler refuses deeply nested tool input without dispatching", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tools = createMcpTools(new VirtualNetworkClient({ fetch: mock.fetch }));
    const get = tools.find((tool) => tool.operationId === "VirtualNetworks_Get");
    if (!get) return;

    let deep: unknown = "leaf";
    for (let index = 0; index < 200; index += 1) {
      deep = { nested: deep };
    }
    const result = await get.handler(deep);
    expect(result.isError).toBe(true);
    expect(mock.calls.length).toBe(0);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("never echoes the bearer token in a transport error message", async () => {
    const secret = "sk-secret-123";
    const failing = async (): Promise<Response> => {
      throw new Error(`connect failed for Bearer ${secret}`);
    };
    const client = createClient({
      fetch: failing as unknown as typeof globalThis.fetch,
      token: secret,
      maxRetries: 0,
    });

    let message = "";
    try {
      await client.listAllVirtualNetworks(SUB);
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toContain("[REDACTED]");
    expect(message).not.toContain(secret);
  });

  test("MCP error results redact bearer credentials", async () => {
    const secret = "abc.def.ghi";
    const failing = async (): Promise<Response> => {
      throw new Error(`upstream rejected Bearer ${secret}`);
    };
    const tools = createMcpTools(
      new VirtualNetworkClient({ fetch: failing as unknown as typeof globalThis.fetch, token: secret, maxRetries: 0 })
    );
    const listAll = tools.find((tool) => tool.operationId === "VirtualNetworks_ListAll");
    if (!listAll) return;

    const result = await listAll.handler({ subscriptionId: SUB });
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text).not.toContain(secret);
  });

  test("concurrent calls share exactly one token refresh", async () => {
    let providerCalls = 0;
    let release: (value: string) => void = () => {};
    const gate = new Promise<string>((resolve) => {
      release = resolve;
    });
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      return gate;
    };
    const mock = makeFetch([
      jsonResponse({ value: [] }),
      jsonResponse({ value: [] }),
      jsonResponse({ value: [] }),
      jsonResponse({ value: [] }),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, tokenProvider: provider });

    const pending = [1, 2, 3, 4, 5].map(() => client.listAllVirtualNetworks(SUB));
    release("fresh-token");
    await Promise.all(pending);

    expect(providerCalls).toBe(1);
    expect(mock.calls.every((call) => call.authorization === "Bearer fresh-token")).toBe(true);
  });

  test("a 401 triggers a single refresh and the retry uses the new token", async () => {
    let providerCalls = 0;
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      return providerCalls === 1 ? "token-one" : "token-two";
    };
    const mock = makeFetch([jsonResponse({ error: "expired" }, 401), jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, tokenProvider: provider, maxRetries: 1 });

    await client.listAllVirtualNetworks(SUB);

    expect(providerCalls).toBe(2);
    expect(mock.calls.length).toBe(2);
    expect(mock.calls[0]?.authorization).toBe("Bearer token-one");
    expect(mock.calls[1]?.authorization).toBe("Bearer token-two");
  });
});
