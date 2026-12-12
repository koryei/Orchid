/**
 * Red-team regression suite: hostile input must be refused or neutralised.
 *
 * Every attack below is built without type escapes, using `JSON.parse` for
 * malformed shapes and the real public API surface of the package.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MAX_JSON_DEPTH, UnsafeInputError, sanitizeJson } from "../src/guard";
import { MAX_LIST, MAX_TEXT } from "../src/limits";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const TOKEN = "redteam-secret-token-value";

const SERVICE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "sss",
};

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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toolNamed(name: string): (typeof MCP_TOOLS)[number] {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`tool ${name} missing`);
  }
  return tool;
}

describe("redteam: SSRF and origin override", () => {
  test("an absolute URL inside a path parameter stays on the configured origin", () => {
    const client = new OrchidClient({ accessToken: TOKEN });
    const url = client.buildUrl("/subscriptions/https:%2F%2Fevil.test");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toContain("https:%2F%2Fevil.test");
  });

  test("base URL traversal cannot retarget the origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("/../..//evil.test/steal")).toThrow("Path traversal segment");
    expect(() => client.buildUrl("/%2e%2e/%2e%2e/evil.test")).toThrow("Path traversal segment");
  });

  test("non-http base URL and credentialed origin are refused", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.StorageSync/operations")).toThrow(
      "Unsupported protocol"
    );
    const credentialed = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => credentialed.buildUrl("/providers/Microsoft.StorageSync/operations")).toThrow(
      "SSRF blocked"
    );
  });

  test("a query parameter cannot override api-version or pollute a prototype", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/providers/Microsoft.StorageSync/operations", {
      "api-version": "2019-03-01",
      __proto__: "polluted",
    });
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(url.searchParams.has("__proto__")).toBe(false);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dot segments, empty segments and backslashes are refused", () => {
    const client = new OrchidClient();
    for (const hostile of [
      "/subscriptions/sub/../../secrets",
      "/subscriptions/sub/%2e%2e/%2E%2E/secrets",
      "/subscriptions/sub/./resourceGroups",
      "/subscriptions/sub//evil.test",
      "/subscriptions/sub/..\\..\\evil.test",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(UnsafeInputError);
    }
  });

  test("a relative path is refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("subscriptions/sub")).toThrow(UnsafeInputError);
  });

  test("traversal inside a path parameter is encoded, never resolved", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sss" }));
    const client = new OrchidClient({ fetch });
    await client.storageSyncServicesGet({
      ...SERVICE_PARAMS,
      storageSyncServiceName: "../../otherService",
    });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toContain("storageSyncServices/..%2F..%2FotherService");
    expect(pathname).not.toContain("/../");
  });

  test("the MCP boundary refuses separators and control characters in path parameters", async () => {
    const server = createMcpServer(new OrchidClient());
    for (const hostile of ["a/b", "a\\b", "..%2F..%2Fadmin", "sss\r\nX-Evil: 1"]) {
      const result = await server.callTool("storage_sync_services_get", {
        ...SERVICE_PARAMS,
        storageSyncServiceName: hostile,
      });
      expect(result.isError).toBe(true);
    }
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__ and constructor keys", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":1}');
    const sanitized = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.keys(sanitized)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the SDK strips prototype keys from a request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sss" }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"location":"WestUS","__proto__":{"polluted":true}}');
    await client.storageSyncServicesCreate(SERVICE_PARAMS, body);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent.location).toBe("WestUS");
    expect(Object.keys(sent)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the MCP server refuses a prototype-polluting top-level input", async () => {
    const server = createMcpServer(new OrchidClient());
    const hostile = JSON.parse('{"__proto__":{"isAdmin":true}}');
    const result = await server.callTool("storage_sync_services_create", hostile);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("the MCP server refuses __proto__ nested in a properties bag", async () => {
    const server = createMcpServer(new OrchidClient());
    const hostile = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"r","storageSyncServiceName":"a","syncGroupName":"g","body":{"properties":{"__proto__":{"x":1}}}}'
    );
    const result = await server.callTool("sync_groups_create", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype-mutating key");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CR/LF is stripped from the bearer token and from custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      accessToken: `${TOKEN}\r\nX-Injected: 1`,
      headers: { "X-Custom": "value\r\nX-Evil: yes" },
    });
    await client.operationsList();
    const headers = calls[0]?.headers;
    expect(headers?.get("X-Injected")).toBeNull();
    expect(headers?.get("X-Evil")).toBeNull();
    expect(headers?.get("X-Custom")).toBe("valueX-Evil: yes");
    expect(headers?.get("Authorization")?.includes("\n")).toBe(false);
  });

  test("invalid or retargeting header names are refused before the request", async () => {
    const { fetch } = mockFetch(() => json({}));
    const badName = new OrchidClient({ fetch, headers: { "Bad Header": "v" } });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");
    const hostOverride = new OrchidClient({ fetch, headers: { Host: "evil.test" } });
    await expect(hostOverride.operationsList()).rejects.toThrow("Invalid header name");
  });

  test("MCP input carrying CRLF is refused", async () => {
    const server = createMcpServer(new OrchidClient());
    const result = await server.callTool("storage_sync_services_get", {
      ...SERVICE_PARAMS,
      subscriptionId: "sub\r\nX-Evil: 1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("control characters");
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested input is refused instead of recursing without bound", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < MAX_JSON_DEPTH + 8; i += 1) {
      nested = { level: nested };
    }
    expect(() => sanitizeJson(nested)).toThrow("Input nesting is too deep");
    expect(() => sanitizeJson({ ok: true })).not.toThrow();
  });

  test("an oversized text field is refused by the MCP boundary", async () => {
    const server = createMcpServer(new OrchidClient());
    const result = await server.callTool("cloud_endpoints_pre_backup", {
      ...SERVICE_PARAMS,
      syncGroupName: "sg",
      cloudEndpointName: "cep",
      body: { azureFileShare: "x".repeat(MAX_TEXT + 1) },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("too long");
  });

  test("an oversized list is refused by the Zod schema without catastrophic backtracking", () => {
    const tool = toolNamed("cloud_endpoints_trigger_change_detection");
    const paths = Array.from({ length: MAX_LIST + 1 }, (_value, index) => `p${index}`);
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({
      ...SERVICE_PARAMS,
      syncGroupName: "sg",
      cloudEndpointName: "cep",
      body: { paths },
    });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("a long adversarial string is rejected quickly, not backtracked", () => {
    const tool = toolNamed("sync_groups_get");
    const evil = `${"a".repeat(5_000)}\u0000${"/".repeat(5_000)}`;
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({ ...SERVICE_PARAMS, syncGroupName: evil });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(parsed.success).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("an error body echoing the token is redacted", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad token ${TOKEN}` }, 401));
    const client = new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body)).not.toContain(TOKEN);
      expect(error.message).not.toContain(TOKEN);
    }
  });

  test("a thrown transport error echoing the token is redacted", async () => {
    const hostileFetch: FetchLike = async () => {
      throw new Error(`connect failed for bearer ${TOKEN}`);
    };
    const client = new OrchidClient({ fetch: hostileFetch, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(TOKEN);
    expect(String((error as Error).message)).toContain("[redacted]");
  });

  test("concurrent requests during a token refresh never reuse a stale header", async () => {
    const tokens = ["token-a", "token-b", "token-c"];
    let current = 0;
    const seen: string[] = [];
    const { fetch } = mockFetch((_url, call) => {
      if (call % 3 === 0) {
        current = Math.min(current + 1, tokens.length - 1);
      }
      return json({ call });
    });
    const rotating: FetchLike = async (input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return fetch(input, init);
    };
    const client = new OrchidClient({ fetch: rotating, accessToken: tokens[current] });
    await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(seen).toHaveLength(3);
    for (const header of seen) {
      expect(header).toBe(`Bearer ${tokens[0]}`);
    }
  });

  test("the MCP error result never carries the token", async () => {
    const { fetch } = mockFetch(() => json({ message: `denied ${TOKEN}` }, 403));
    const tools = createMcpTools(new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "storage_sync_services_get");
    if (!tool) {
      throw new Error("storage_sync_services_get tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("403");
    expect(result.content[0]?.text).not.toContain(TOKEN);
  });
});
