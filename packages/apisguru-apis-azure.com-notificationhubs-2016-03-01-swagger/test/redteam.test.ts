import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type ClientOptions,
  type FetchLike,
  type NamespaceCreateOrUpdateParameters,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { HUB, LOCATION, NAMESPACE_NAME, RESOURCE_GROUP, SUB_ID } from "./fixtures";

interface RecordedCall {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response = () =>
    new Response(JSON.stringify(HUB), { status: 200, headers: { "Content-Type": "application/json" } })
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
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

function clientWith(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ fetch: recordingFetch().fetch, subscriptionId: SUB_ID, maxRetries: 0, ...overrides });
}

async function capturedError(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    return new Error(String(error));
  }
  throw new Error("expected the call to reject");
}

describe("red team: SSRF and origin override", () => {
  test("rejects credential-bearing base URLs and non-http protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Credentials in base URL are not allowed"
    );
    expect(() => new OrchidClient({ baseUrl: "https://token@management.azure.com" })).toThrow(
      "Credentials in base URL are not allowed"
    );
    const javascriptClient = clientWith({ baseUrl: "javascript:alert(1)" });
    expect(() => javascriptClient.buildUrl("/namespaces")).toThrow("Unsupported protocol");
    const ftpClient = clientWith({ baseUrl: "ftp://management.azure.com" });
    expect(() => ftpClient.buildUrl("/namespaces")).toThrow("Unsupported protocol");
  });

  test("keeps the resolved URL pinned to the configured origin", () => {
    const client = clientWith();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
      subscriptionId: SUB_ID,
      resourceGroupName: "evil.test@attacker.example",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname.startsWith("/subscriptions/")).toBe(true);
    expect(url.pathname).not.toContain("attacker.example/");
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "//attacker.example/x" })
    ).toThrow("Unsafe path parameter");
  });
});

describe("red team: path traversal in path parameters", () => {
  test("rejects dot-dot, encoded dots, encoded slashes and backslashes", () => {
    const client = clientWith();
    const template = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
    for (const hostile of [
      "../../../etc/passwd",
      "..%2f..%2fetc",
      "%2e%2e%2fadmin",
      "%2E%2E/",
      "rg/../../other",
      "rg\\..\\other",
      "rg%00null",
      "rg%2Fother",
      "rg%252e%252e%252fadmin",
      "rg\u0000",
    ]) {
      expect(() => client.buildUrl(template, { subscriptionId: SUB_ID, resourceGroupName: hostile })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("encodes benign but unusual resource group names without escaping the path", () => {
    const client = clientWith();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
      subscriptionId: SUB_ID,
      resourceGroupName: "rg with space (test)",
    });
    expect(url.pathname.endsWith("/resourceGroups/rg%20with%20space%20(test)")).toBe(true);
    expect(url.origin).toBe("https://management.azure.com");
  });
});

describe("red team: prototype pollution", () => {
  test("strips __proto__ and constructor.prototype from request bodies", async () => {
    const recorder = recordingFetch();
    const client = clientWith({ fetch: recorder.fetch });
    const hostile: NamespaceCreateOrUpdateParameters = JSON.parse(
      '{"location":"westus","__proto__":{"polluted":true},"constructor":{"prototype":{"pollutedToo":true}},"tags":{"safe":"value"}}'
    );
    await client.createOrUpdateNamespace({ resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE_NAME }, hostile);
    const sent = JSON.parse(recorder.calls[0]?.body ?? "{}");
    expect(sent).toEqual({ location: "westus", tags: { safe: "value" } });
    expect(recorder.calls[0]?.body).not.toContain("__proto__");
    expect(recorder.calls[0]?.body).not.toContain("constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).pollutedToo).toBeUndefined();
  });

  test("rejects prototype-polluting query parameter names", () => {
    const client = clientWith();
    const hostileQuery: Record<string, QueryValue> = JSON.parse('{"__proto__":"polluted"}');
    expect(() => client.buildUrl("/namespaces", {}, hostileQuery)).toThrow("Unsafe query parameter");
    const constructorQuery: Record<string, QueryValue> = JSON.parse('{"constructor":"polluted"}');
    expect(() => client.buildUrl("/namespaces", {}, constructorQuery)).toThrow("Unsafe query parameter");
  });

  test("nested arrays and deep object graphs are sanitized as well", async () => {
    const recorder = recordingFetch();
    const client = clientWith({ fetch: recorder.fetch });
    const hostile = JSON.parse(
      '{"name":"nh-sdk-test","location":"westus","rules":[{"__proto__":{"polluted":true},"rights":["Send"]}],"meta":{"constructor":{"prototype":{"pollutedToo":true}},"keep":"ok"}}'
    );
    await client.checkNamespaceAvailability(hostile);
    const sent = JSON.parse(recorder.calls[0]?.body ?? "{}");
    expect(sent).toEqual({
      name: "nh-sdk-test",
      location: "westus",
      rules: [{ rights: ["Send"] }],
      meta: { keep: "ok" },
    });
    expect(recorder.calls[0]?.body).not.toContain("__proto__");
    expect(recorder.calls[0]?.body).not.toContain("constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).pollutedToo).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF and control characters in custom header values", async () => {
    const injected = clientWith({ headers: { "X-Custom": "value\r\nX-Injected: 1" } });
    expect((await capturedError(() => injected.listAllNamespaces())).message).toBe(
      "Invalid CRLF sequence in header value"
    );

    const bareLf = clientWith({ headers: { "X-Custom": "value\nX-Injected: 1" } });
    expect((await capturedError(() => bareLf.listAllNamespaces())).message).toBe(
      "Invalid CRLF sequence in header value"
    );

    const nulByte = clientWith({ headers: { "X-Custom": "value\u0000tail" } });
    expect((await capturedError(() => nulByte.listAllNamespaces())).message).toBe(
      "Invalid control character in header value"
    );
  });

  test("rejects CRLF injected through the bearer token", async () => {
    const client = clientWith({ accessToken: "abc\r\nX-Injected: 1" });
    expect((await capturedError(() => client.listAllNamespaces())).message).toBe(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects malformed header names", async () => {
    const client = clientWith({ headers: { "Bad Header": "x" } });
    expect((await capturedError(() => client.listAllNamespaces())).message).toBe("Invalid header name");
  });
});

describe("red team: ReDoS and payload denial of service", () => {
  test("MCP schemas reject deeply nested payloads without recursing", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "namespaces_get");
    if (!tool) {
      throw new Error("namespaces_get tool missing");
    }
    let nested: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      nested = { a: nested };
    }
    const result = await tool.handler(nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting is too deep");
  });

  test("MCP schemas reject oversized strings and tag maps", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "namespaces_get");
    const createTool = MCP_TOOLS.find((entry) => entry.name === "namespaces_create_or_update");
    if (!tool || !createTool) {
      throw new Error("required tools missing");
    }
    const oversized = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: "a".repeat(9_000),
    });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("string value is too long");

    const tags: Record<string, string> = {};
    for (let i = 0; i < 64; i += 1) {
      tags[`k${i}`] = "v";
    }
    const tooManyTags = await createTool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      parameters: { location: LOCATION, tags },
    });
    expect(tooManyTags.isError).toBe(true);
  });

  test("schema validation stays linear on adversarial long inputs", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "notification_hubs_get_authorization_rule");
    if (!tool) {
      throw new Error("notification_hubs_get_authorization_rule tool missing");
    }
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "a".repeat(256),
      resourceGroupName: "-".repeat(90),
      namespaceName: "a-".repeat(25),
      notificationHubName: "a".repeat(260),
      authorizationRuleName: "a".repeat(256),
    });
    const elapsed = performance.now() - started;
    expect(parsed.success).toBe(true);
    expect(elapsed).toBeLessThan(250);

    const rejectStarted = performance.now();
    const rejected = tool.inputSchema.safeParse({
      subscriptionId: `${"a".repeat(255)}!`,
      resourceGroupName: "-".repeat(90),
      namespaceName: `${"a-".repeat(25)}!`,
      notificationHubName: "a".repeat(260),
      authorizationRuleName: "a".repeat(256),
    });
    const rejectElapsed = performance.now() - rejectStarted;
    expect(rejected.success).toBe(false);
    expect(rejectElapsed).toBeLessThan(250);
  });

  test("oversized HTTP responses are rejected before parsing", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response("x".repeat(500), { status: 200, headers: { "Content-Length": "500" } });
    const client = clientWith({ fetch: fetchImpl, maxResponseBytes: 64 });
    const error = await capturedError(() => client.listAllNamespaces());
    expect(error instanceof ApiError).toBe(true);
    expect(error.message).toBe("Response body too large");
  });
});

describe("red team: token leakage and OAuth refresh races", () => {
  const SECRET = "super-secret-token-value";

  test("redacts bearer tokens from SDK error messages", async () => {
    const failingFetch: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${SECRET}`);
    };
    const client = clientWith({ fetch: failingFetch, accessToken: SECRET });
    const error = await capturedError(() => client.listAllNamespaces());
    expect(error.message).not.toContain(SECRET);
    expect(error.message).toContain("[redacted]");
  });

  test("redacts bearer tokens from MCP tool error results", async () => {
    const failingFetch: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${SECRET}`);
    };
    const server = createMcpServer(
      clientWith({ fetch: failingFetch, accessToken: SECRET, subscriptionId: SUB_ID })
    );
    const result = await server.callTool("namespaces_list_all", { subscriptionId: SUB_ID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
    expect(result.content[0]?.text).toContain("[redacted]");
  });

  test("coalesces concurrent token refreshes into a single call", async () => {
    let refreshes = 0;
    const client = createClient({
      fetch: recordingFetch().fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        const issued = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    const results = await Promise.all([
      client.listAllNamespaces(),
      client.listAllNamespaces(),
      client.listAllNamespaces(),
      client.listAllNamespaces(),
      client.listAllNamespaces(),
      client.listAllNamespaces(),
    ]);
    expect(results).toHaveLength(6);
    expect(refreshes).toBe(1);
    await client.listAllNamespaces();
    expect(refreshes).toBe(2);
  });

  test("does not leak the token through the retried request path", async () => {
    const secretToken = "retry-secret-token";
    const recorder = recordingFetch((_url, _init, call) => {
      if (call === 1) {
        return new Response(JSON.stringify({ code: "429" }), { status: 429, headers: { "Retry-After": "0" } });
      }
      return new Response(JSON.stringify(HUB), { status: 200 });
    });
    const client = new OrchidClient({
      fetch: recorder.fetch,
      subscriptionId: SUB_ID,
      accessToken: secretToken,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const hub = await client.getNotificationHub({
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      notificationHubName: "hub-sdk-test",
    });
    expect(hub.name).toBe("hub-sdk-test");
    expect(recorder.calls).toHaveLength(2);
    for (const call of recorder.calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${secretToken}`);
      expect(call.url.toString()).not.toContain(secretToken);
    }
  });
});
