import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools, type McpTool } from "../src/mcp";
import {
  HardenedOrchidClient,
  assertSafeBaseUrl,
  createHardenedMcpServer,
  hardenTool,
} from "../src/hardened";
import {
  DEFAULT_JSON_LIMITS,
  MAX_PATH_PARAM_LENGTH,
  TokenMutex,
  assertSafeJson,
  assertSafePathValue,
  assertSafeQueryEntry,
  assertSafeRelativePath,
  findUnsafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "../src/security";

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", factoryName: "f1" };

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function recordingFetch(handler: (url: URL, call: number) => Response = () => json({ value: [] })): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

describe("red-team: SSRF and origin override", () => {
  test("rejects file, javascript, ftp and credential-bearing base URLs", () => {
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("javascript:alert(1)")).toThrow("Unsupported protocol");
    expect(() => assertSafeBaseUrl("https://user:secret@evil.test")).toThrow("must not embed credentials");
    expect(() => assertSafeBaseUrl("https://management.azure.com")).not.toThrow();
    expect(() => new HardenedOrchidClient({ baseUrl: "ftp://evil.test" })).toThrow("Unsupported protocol");
  });

  test("blocks protocol-relative paths that would swap the host", async () => {
    const { fetch, calls } = recordingFetch(() => json({ name: "f1" }));
    const client = new HardenedOrchidClient({ fetch });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Protocol-relative request path blocked");
    await expect(client.factoriesGet({ ...SCOPE, subscriptionId: "//evil.test" })).resolves.toEqual({ name: "f1" });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });
});

describe("red-team: path traversal", () => {
  test("rejects raw, encoded and double-encoded dot segments", () => {
    for (const hostile of ["../secrets", "..%2fsecrets", "%2e%2e/secrets", "%252e%252e/secrets", "a\\..\\b"]) {
      expect(() => assertSafePathValue("factoryName", hostile)).toThrow("Path traversal blocked");
    }
    expect(() => assertSafePathValue("factoryName", "factory-1")).not.toThrow();
  });

  test("client refuses traversal payloads before any fetch happens", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.datasetsGet({ ...SCOPE, datasetName: "%2e%2e/%2e%2e/admin" })).rejects.toThrow(
      "Path traversal blocked"
    );
    await expect(client.pipelinesGet({ ...SCOPE, pipelineName: "..\\..\\admin" })).rejects.toThrow(
      "Path traversal blocked"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects control characters and oversized path parameters", () => {
    expect(() => assertSafePathValue("factoryName", "f1\n/../x")).toThrow("control character");
    expect(() => assertSafePathValue("factoryName", "a".repeat(MAX_PATH_PARAM_LENGTH + 1))).toThrow("too long");
    expect(() => assertSafeRelativePath("/a/../b")).toThrow("Path traversal blocked");
    expect(() => assertSafeRelativePath("/a/./b")).toThrow("Path traversal blocked");
  });
});

describe("red-team: prototype pollution", () => {
  const POLLUTED = '{"__proto__":{"admin":true},"constructor":{"prototype":{"admin":true}}}';

  test("detects __proto__ and constructor.prototype keys without mutating Object.prototype", () => {
    const parsed = JSON.parse(POLLUTED) as Record<string, unknown>;
    expect(findUnsafeJson(parsed)).toContain("unsafe key");
    expect(() => assertSafeJson(parsed, "body")).toThrow("unsafe key");
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
  });

  test("rejects polluted query parameter names", () => {
    expect(() => assertSafeQueryEntry("__proto__", "1")).toThrow("Unsafe query parameter name");
    expect(() => assertSafeQueryEntry("constructor", "1")).toThrow("Unsafe query parameter name");
    const client = new OrchidClient({ maxRetries: 0 });
    expect(() => client.buildUrl("/providers/Microsoft.DataFactory/operations", { ["__proto__"]: "x" })).toThrow(
      "Unsafe query parameter name"
    );
  });

  test("hardened MCP tools reject polluted input before the handler runs", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createHardenedMcpServer(new OrchidClient({ fetch }));
    const polluted = JSON.parse(POLLUTED) as Record<string, unknown>;
    const result = await server.callTool("factories_get", { ...SCOPE, ...polluted });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unsafe key");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF, NUL and malformed header names", () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("value\u0000")).toThrow("Invalid NUL byte");
    expect(() => sanitizeHeaderName("X-Bad Header")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X-Ok_Header.")).not.toThrow();
  });

  test("client refuses CRLF in access tokens, If-Match and custom headers", async () => {
    const { fetch, calls } = recordingFetch();
    const tokenClient = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");

    const ifMatchClient = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      ifMatchClient.datasetsCreateOrUpdate({ ...SCOPE, datasetName: "ds1", ifMatch: "etag\r\nX: 1" }, { properties: {} })
    ).rejects.toThrow("Invalid CRLF sequence");

    const headerClient = new OrchidClient({ fetch, headers: { "X-Test": "ok\r\nX-Injected: 1" }, maxRetries: 0 });
    await expect(headerClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("hardened client validates configured header names", () => {
    expect(() => new HardenedOrchidClient({ headers: { "Bad Header": "x" } })).toThrow("Invalid header name");
    expect(() => new HardenedOrchidClient({ headers: { "X-Good-Header": "value" } })).not.toThrow();
  });
});

describe("red-team: ReDoS and payload denial-of-service", () => {
  test("rejects deeply nested payloads iteratively without a stack overflow", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      deep = { next: deep };
    }
    expect(findUnsafeJson(deep)).toBe("payload exceeds the maximum nesting depth");
    expect(findUnsafeJson({ a: { b: { c: 1 } } })).toBeNull();
  });

  test("rejects oversized strings and huge collections", () => {
    const bigString = "x".repeat(DEFAULT_JSON_LIMITS.maxStringLength + 1);
    expect(findUnsafeJson({ blob: bigString })).toBe("payload contains an oversized string");
    const manyKeys: Record<string, number> = {};
    for (let i = 0; i < DEFAULT_JSON_LIMITS.maxNodes + 10; i += 1) {
      manyKeys[`k${i}`] = i;
    }
    expect(findUnsafeJson(manyKeys)).toBe("payload exceeds the maximum node count");
  });

  test("MCP schema validation stays linear on adversarial input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const hostile = `a${"a".repeat(50_000)}!`;
    const started = performance.now();
    const result = await server.callTool("factories_list", { subscriptionId: hostile, resourceGroupName: hostile });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe("red-team: token leakage and OAuth refresh race", () => {
  test("redacts bearer tokens and credential-shaped values", () => {
    const redacted = redactSecrets(
      "Authorization: Bearer eyJhbGciOi.payload.sig access_token=abc123 authKey1: super-secret&sig=deadbeef"
    );
    expect(redacted).not.toContain("eyJhbGciOi.payload.sig");
    expect(redacted).not.toContain("abc123");
    expect(redacted).not.toContain("super-secret");
    expect(redacted).not.toContain("deadbeef");
    expect(redacted).toContain("[REDACTED]");
  });

  test("MCP error output never echoes secrets from the service", async () => {
    const leaky = () => json({ code: "Unauthorized", message: "bad token Bearer leaked.bearer.value" }, 401);
    const server = createHardenedMcpServer(new OrchidClient({ fetch: recordingFetch(leaky).fetch, maxRetries: 0 }));
    const result = await server.callTool("datasets_get", { ...SCOPE, datasetName: "ds1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("leaked.bearer.value");
    expect(result.content[0]?.text).toContain("401");

    const leakyTool: McpTool = {
      name: "leaky_tool",
      description: "Returns an error that embeds a credential.",
      method: "GET",
      path: "/providers/Microsoft.DataFactory/operations",
      operationId: "Operations_List",
      inputSchema: { safeParse: () => ({ success: true }) } as never,
      handler: async () => ({
        content: [{ type: "text", text: "401: rejected Bearer leaked.bearer.value" }],
        isError: true,
      }),
    };
    const hardened = await hardenTool(leakyTool).handler({});
    expect(hardened.content[0]?.text).not.toContain("leaked.bearer.value");
    expect(hardened.content[0]?.text).toContain("[REDACTED]");
  });

  test("concurrent callers share exactly one token refresh", async () => {
    let refreshes = 0;
    const mutex = new TokenMutex(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => mutex.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    mutex.invalidate();
    expect(await mutex.get()).toBe("token-2");
    expect(mutex.refreshCount).toBe(2);
  });

  test("hardened client injects the provider token once per burst", async () => {
    const { fetch, calls } = recordingFetch();
    let refreshes = 0;
    const client = new HardenedOrchidClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => client.operationsList()));
    expect(refreshes).toBe(1);
    expect(client.tokenRefreshes).toBe(1);
    expect(calls).toHaveLength(10);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("hardened client rejects polluted request bodies before dispatch", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new HardenedOrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.pipelinesCreateRun({ ...SCOPE, pipelineName: "p1" }, JSON.parse('{"__proto__":{"polluted":true}}'))
    ).rejects.toThrow("unsafe key");
    expect(calls).toHaveLength(0);
  });

  test("hardenTool keeps successful tool output intact", async () => {
    const payload = { value: [{ name: "op" }] };
    const { fetch } = recordingFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const base = tools.find((entry) => entry.name === "operations_list");
    if (!base) {
      throw new Error("operations_list tool missing");
    }
    const result = await hardenTool(base).handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });
});
