import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EventHubClient,
  assertSafePayload,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, assertSafeMcpInput, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myResourceGroup";
const NAMESPACE = "sdk-Namespace-5849";
const SECRET = "super-secret-bearer-token-value";

describe("red-team: SSRF and origin override", () => {
  test("rejects protocol-relative, backslash and credential-bearing base URLs", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/providers\\..\\..\\evil")).toThrow("SSRF blocked");
    expect(() => createClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/providers")).toThrow(
      "Credentials in base URL are rejected"
    );
    expect(() => client.buildUrl("/providers")).not.toThrow();
  });

  test("never contacts an attacker host when a path parameter tries to override the origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.namespacesGet(SUBSCRIPTION, RESOURCE_GROUP, "https://evil.example/x")
    ).rejects.toThrow("Path traversal segment rejected");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("blocks dot segments, encoded dots and encoded slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    for (const hostile of ["..", ".", "%2e%2e", "%2E%2E%2F", "a/../../b", "a%2Fb", "a\\b"]) {
      await expect(client.clustersGet(SUBSCRIPTION, RESOURCE_GROUP, hostile)).rejects.toThrow(
        "Path traversal segment rejected"
      );
    }
    await expect(client.clustersGet(SUBSCRIPTION, RESOURCE_GROUP, "x%00y")).rejects.toThrow(
      "Control characters rejected in path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("encodes legitimate names so they stay a single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.clustersGet(SUBSCRIPTION, RESOURCE_GROUP, "cluster+1");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    const segments = pathname.split("/");
    expect(segments[segments.length - 1]).toBe("cluster%2B1");
    expect(segments[segments.length - 2]).toBe("clusters");
    expect(segments).toHaveLength(9);
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const polluted = JSON.parse('{"name":"ns","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(
      client.namespacesCreateOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, polluted)
    ).rejects.toThrow("Prototype pollution key rejected: __proto__");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("assertSafePayload walks nested objects and arrays and rejects deep nesting", () => {
    expect(() => assertSafePayload({ tags: { ok: "1" } })).not.toThrow();
    expect(() =>
      assertSafePayload({ properties: { encryption: { constructor: { prototype: {} } } } })
    ).toThrow("Prototype pollution key rejected: constructor");
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafePayload(deep)).toThrow("Payload nesting exceeds the maximum depth");
    expect(() => assertSafePayload({ blob: "x".repeat(100_001) })).toThrow(
      "Payload string exceeds the maximum length"
    );
  });

  test("query keys are checked for prototype pollution", () => {
    const client = createClient();
    const hostileQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers", hostileQuery)).toThrow("Prototype pollution key rejected");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in the bearer token and in custom headers", () => {
    expect(() => createClient({ token: "abc\r\nX-Injected: 1" })).toThrow("Invalid CRLF sequence");
    expect(() => createClient({ headers: { "X-Custom": "ok\r\nX-Injected: 1" } })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => createClient({ headers: { "Bad Header": "value" } })).toThrow("Invalid header name");
  });

  test("does not forward injected headers on a real request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: "safe-token", headers: { "X-Trace": "abc" } });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer safe-token");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });
});

describe("red-team: ReDoS, oversized payloads and deep nesting in MCP schemas", () => {
  test("MCP name schemas reject traversal, control characters and oversized input in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "namespaces_get");
    if (!tool) {
      throw new Error("namespaces_get tool missing");
    }
    const hostile = [
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, namespaceName: "../../etc/passwd" },
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, namespaceName: "ns\r\nX: 1" },
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, namespaceName: "a".repeat(4000) },
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, namespaceName: "a".repeat(60) + "!" },
    ];
    const started = Date.now();
    for (const input of hostile) {
      expect(tool.inputSchema.safeParse(input).success).toBe(false);
    }
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("oversized and deeply nested MCP inputs are rejected before schema work", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    let nested: Record<string, unknown> = { value: 1 };
    for (let i = 0; i < 200; i += 1) {
      nested = { nested };
    }
    const deep = await server.callTool("namespaces_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      extra: nested,
    });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("maximum depth");

    const huge = await server.callTool("namespaces_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
      blob: "z".repeat(300_000),
    });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text).toContain("maximum payload size");
  });

  test("prototype-polluted MCP input is rejected and leaves the global prototype clean", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const polluted = JSON.parse(
      `{"subscriptionId":"${SUBSCRIPTION}","resourceGroupName":"${RESOURCE_GROUP}","namespaceName":"${NAMESPACE}","__proto__":{"pwned":true}}`
    ) as unknown;
    const result = await server.callTool("namespaces_get", polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).pwned).toBeUndefined();
    expect(() => assertSafeMcpInput(polluted)).toThrow("Prototype pollution key rejected");
  });
});

describe("red-team: token leakage and concurrent refresh races", () => {
  test("error messages and bodies never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: `invalid token ${SECRET}` }, 403));
    const client = createClient({ fetch, token: SECRET, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const text = `${(error as Error).message} ${JSON.stringify((error as ApiError).body)}`;
    expect(text).not.toContain(SECRET);
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent callers share a single OAuth refresh and retry once after a 401", async () => {
    let issued = 0;
    const tokenProvider = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => {
        setTimeout(resolve, 5);
      });
      return `token-${issued}`;
    };
    const { fetch, calls } = mockFetch((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer token-1" ? json({ message: "expired" }, 401) : json({ value: [] });
    });
    const client = createClient({ fetch, tokenProvider, maxRetries: 1 });
    const results = await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    for (const result of results) {
      expect(result).toEqual({ value: [] });
    }
    expect(issued).toBe(2);
    const stale = calls.filter((call) => call.headers.get("Authorization") === "Bearer token-1");
    const fresh = calls.filter((call) => call.headers.get("Authorization") === "Bearer token-2");
    expect(stale).toHaveLength(4);
    expect(fresh).toHaveLength(4);
  });

  test("a failing token provider is not cached and surfaces without leaking", async () => {
    let attempts = 0;
    const tokenProvider = async (): Promise<string> => {
      attempts += 1;
      throw new Error("refresh failed");
    };
    const client = createClient({ fetch: mockFetch(() => json({})).fetch, tokenProvider, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("refresh failed");
    await expect(client.operationsList()).rejects.toThrow("refresh failed");
    expect(attempts).toBe(2);
  });

  test("aborted requests surface a timeout error without the token", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    const client = createClient({ fetch: hanging, token: SECRET, timeoutMs: 10, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("Request timed out");
    expect((error as Error).message).not.toContain(SECRET);
  });
});
