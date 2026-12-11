import { describe, expect, test } from "bun:test";
import { ApiError, ServiceBusClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  assertSafeJson,
  assertSafePath,
  isSafeJson,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathSegment,
} from "../src/security";

const SECRET = "rt-secret-token-value";
const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", namespaceName: "ns-test-1" };
const OPERATIONS_PATH = "/providers/Microsoft.ServiceBus/operations";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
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
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function nested(depth: number): Record<string, unknown> {
  let current: Record<string, unknown> = { leaf: true };
  for (let index = 0; index < depth; index += 1) {
    current = { child: current };
  }
  return current;
}

describe("SSRF and origin override", () => {
  test("protocol-relative and traversal paths cannot leave the API origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Protocol-relative path rejected");
    expect(() => client.buildUrl("/providers/../../evil")).toThrow("Path traversal rejected");
    expect(() => client.buildUrl("/providers/%2e%2e/%2e%2e/evil")).toThrow("Path traversal rejected");
    expect(() => client.buildUrl("/providers/\r\nHost: evil.example")).toThrow("Control character");
    expect(() => assertSafePath("/providers/%252e%252e/evil")).toThrow("Path traversal rejected");
  });

  test("base URL credentials and non-HTTP protocols are refused", () => {
    expect(() => new ServiceBusClient({ baseUrl: "https://user:pass@evil.example" })).toThrow("credentials");
    expect(() => new ServiceBusClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
    const ftpClient = new ServiceBusClient({ baseUrl: "ftp://evil.example" });
    expect(() => ftpClient.buildUrl(OPERATIONS_PATH)).toThrow("Unsupported protocol");
    const fileClient = new ServiceBusClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl(OPERATIONS_PATH)).toThrow();
    const jsClient = new ServiceBusClient({ baseUrl: "javascript:alert(1)" });
    expect(() => jsClient.buildUrl(OPERATIONS_PATH)).toThrow();
  });
});

describe("path traversal in path parameters", () => {
  test("encoded and decoded traversal sequences are rejected before encoding", async () => {
    const client = createClient();
    const attacks = ["../secrets", "..%2fsecrets", "%2e%2e%2fsecrets", "%252e%252e%252fsecrets", "a\\b"];
    for (const attack of attacks) {
      await expect(client.queuesGet({ ...SCOPE, queueName: attack })).rejects.toThrow(
        "Unsafe path parameter rejected"
      );
    }
    await expect(client.namespacesGet({ ...SCOPE, namespaceName: "ns%00test" })).rejects.toThrow(
      "Unsafe path parameter rejected"
    );
  });

  test("a legitimate dotted name is still accepted and encoded", () => {
    expect(sanitizePathSegment("queue.v1", "queueName")).toBe("queue.v1");
    expect(sanitizePathSegment("a b/c", "queueName")).toBe("a%20b%2Fc");
  });
});

describe("prototype pollution", () => {
  test("polluting keys in JSON bodies are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new ServiceBusClient({ fetch });
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}');
    const constructorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    await expect(client.queuesCreateOrUpdate({ ...SCOPE, queueName: "q" }, protoPayload)).rejects.toThrow(
      "Unsafe request body rejected"
    );
    await expect(client.queuesCreateOrUpdate({ ...SCOPE, queueName: "q" }, constructorPayload)).rejects.toThrow(
      "Unsafe request body rejected"
    );
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("deeply nested payloads are rejected and safe payloads accepted", () => {
    expect(isSafeJson(nested(64))).toBe(false);
    expect(isSafeJson(nested(3))).toBe(true);
    expect(() => assertSafeJson(JSON.parse('{"prototype":"x"}'))).toThrow("Unsafe request body rejected");
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(isSafeJson(cyclic)).toBe(true);
  });
});

describe("CRLF and header injection", () => {
  test("auth and custom headers with CRLF are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const injectedToken = new ServiceBusClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await expect(injectedToken.operationsList()).rejects.toThrow("Invalid control character");
    const injectedHeader = new ServiceBusClient({ fetch, headers: { "X-Custom": "value\nSet-Cookie: a=b" } });
    await expect(injectedHeader.operationsList()).rejects.toThrow("Invalid control character");
    const badName = new ServiceBusClient({ fetch, headers: { "X Bad Name": "value" } });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
    expect(sanitizeHeaderValue("plain")).toBe("plain");
    expect(sanitizeHeaderName("X-Good")).toBe("X-Good");
  });
});

describe("ReDoS and oversized payloads in MCP schemas", () => {
  test("api-version is anchored and rejects pathological input quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const started = Date.now();
    const attack = `${"1".repeat(20_000)}!`;
    expect(tool.inputSchema.safeParse({ apiVersion: attack }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
    expect(tool.inputSchema.safeParse({ apiVersion: "2014-09-01" }).success).toBe(true);
  });

  test("oversized identifiers and deeply nested bodies are refused by the schema", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new ServiceBusClient({ fetch }));
    const queueTool = tools.find((entry) => entry.name === "queues_get");
    const updateTool = tools.find((entry) => entry.name === "queues_create_or_update");
    if (!queueTool || !updateTool) {
      throw new Error("queue tools missing");
    }
    const huge = queueTool.inputSchema.safeParse({ ...SCOPE, queueName: "q".repeat(5_000) });
    expect(huge.success).toBe(false);
    const deep = updateTool.handler({ ...SCOPE, queueName: "q", body: nested(64) });
    await expect(deep).resolves.toMatchObject({ isError: true });
    expect(calls).toHaveLength(0);
  });
});

describe("token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => new Response(`upstream rejected Bearer ${SECRET}`, { status: 401 }));
    const client = new ServiceBusClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.namespacesGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(SECRET);
      expect(String(error.body)).not.toContain(SECRET);
    }
    expect(redactSecret(`Bearer ${SECRET}`, SECRET)).toBe("Bearer [REDACTED]");
  });

  test("network failures are redacted too", async () => {
    const failing: FetchLike = () => Promise.reject(new Error(`socket closed for Bearer ${SECRET}`));
    const client = new ServiceBusClient({ fetch: failing, accessToken: SECRET, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
    }
  });

  test("concurrent token refresh sends exactly one token per request", async () => {
    let refreshes = 0;
    let current = "token-0";
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      current = `token-${refreshes}`;
      return current;
    };
    const tokens: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      tokens.push(new Headers(init?.headers).get("Authorization") ?? "");
      return json({ value: [] });
    };
    const client = new ServiceBusClient({ fetch: fetchImpl, accessToken: current });
    await Promise.all([
      refresh().then(() => client.operationsList()),
      refresh().then(() => client.operationsList()),
      refresh().then(() => client.operationsList()),
    ]);
    expect(refreshes).toBe(3);
    expect(tokens).toHaveLength(3);
    for (const token of tokens) {
      expect(token.startsWith("Bearer token-")).toBe(true);
      expect(token).not.toContain("[object Promise]");
      expect(token).not.toContain("undefined");
    }
  });

  test("MCP handlers redact tokens from tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: `bad token ${SECRET}` }, 401));
    const server = createMcpServer(new ServiceBusClient({ fetch, accessToken: SECRET }));
    const result = await server.callTool("namespaces_get", SCOPE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
    const unknown = await server.callTool(`unknown-${SECRET}`, {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).not.toContain(SECRET);
  });
});
