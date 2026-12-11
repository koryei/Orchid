import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type AppServicePlanCollection, type FetchLike } from "../src/client";
import {
  assertSafeJson,
  decodeRepeatedly,
  headerName,
  headerValue,
  normalizeBaseUrl,
  pathSegment,
  queryValue,
  redactSecrets,
  redactText,
} from "../src/guard";
import { MCP_TOOLS, createMcpServer, safeToolLog } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const PLAN = { location: "East US", name: "plan" };
const PLAN_COLLECTION: AppServicePlanCollection = { value: [PLAN] };
const SECRET = "super-secret-token-value";

describe("red team: SSRF / origin override", () => {
  test("rejects cross-origin overrides smuggled through the path", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example.test/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("///evil.example.test")).toThrow("SSRF blocked");
    expect(client.buildUrl("/subscriptions/sub").origin).toBe("https://management.azure.com");
  });

  test("rejects non-HTTP protocols and embedded credentials in the base URL", () => {
    expect(() => normalizeBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => normalizeBaseUrl("gopher://evil.test")).toThrow("Unsupported protocol");
    const credentialUrl = new URL("https://evil.test");
    credentialUrl.username = "user";
    credentialUrl.password = "pass";
    expect(() => normalizeBaseUrl(credentialUrl.toString())).toThrow("must not embed credentials");
    expect(() => normalizeBaseUrl("not a url")).toThrow("Invalid base URL");
    expect(normalizeBaseUrl("https://management.azure.com/")).toBe("https://management.azure.com");
  });

  test("never leaks the origin when a path parameter carries a scheme", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch });
    await client.get({ subscriptionId: "sub", resourceGroupName: "rg", name: "http:evil.test" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).not.toContain("evil.test/");
    await expect(
      client.get({ subscriptionId: "sub", resourceGroupName: "rg", name: "http://evil.test/x" })
    ).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(1);
  });
});

describe("red team: path traversal", () => {
  test("blocks dot-dot, encoded dots and encoded slashes in path parameters", () => {
    expect(() => pathSegment("../../admin", "name")).toThrow("Path traversal blocked");
    expect(() => pathSegment("%2e%2e%2fadmin", "name")).toThrow("Path traversal blocked");
    expect(() => pathSegment("%252e%252e%252fadmin", "name")).toThrow("Path traversal blocked");
    expect(() => pathSegment("a/b", "name")).toThrow("Path traversal blocked");
    expect(() => pathSegment("a%2fb", "name")).toThrow("Path traversal blocked");
    expect(() => pathSegment("a\\b", "name")).toThrow("Path traversal blocked");
    expect(() => pathSegment("..", "name")).toThrow("Path traversal blocked");
    expect(pathSegment("plan one", "name")).toBe("plan%20one");
    expect(() => pathSegment("", "name")).toThrow("Missing required path parameter");
    expect(() => pathSegment("x".repeat(300), "name")).toThrow("too long");
    expect(() => pathSegment("bad\u0000value", "name")).toThrow("Invalid control character");
    expect(decodeRepeatedly("%252e%252e")).toBe("..");
  });

  test("traversal cannot escape the farm path in the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch });
    await expect(
      client.rebootWorker({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        name: "plan",
        workerName: "../../../subscriptions/other",
      })
    ).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ / constructor / prototype keys at any depth", () => {
    expect(() => assertSafeJson(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow("forbidden key");
    expect(() => assertSafeJson({ a: { constructor: { prototype: {} } } })).toThrow("forbidden key");
    expect(() => assertSafeJson([{ nested: [{ prototype: 1 }] }])).toThrow("forbidden key");
    expect(() => assertSafeJson({ ok: { fine: [1, "two", true, null] } })).not.toThrow();
  });

  test("polluted payloads never reach the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"properties":{"__proto__":{"isAdmin":true}}}') as Record<string, unknown>;
    await expect(
      client.createOrUpdate({ subscriptionId: "sub", resourceGroupName: "rg", name: "plan", body: hostile })
    ).rejects.toThrow("forbidden key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });

  test("MCP schema rejects prototype-polluting tool input", async () => {
    const { fetch } = mockFetch(() => json(PLAN));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const polluting = JSON.parse('{"subscriptionId":"sub","__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    const result = await server.callTool("app_service_plans_list", polluting);
    expect(result.isError).toBe(true);
  });
});

describe("red team: CRLF / header injection", () => {
  test("rejects CRLF and NUL in header values and invalid header names", () => {
    expect(() => headerValue("value\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => headerValue("value\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => headerValue("value\u0000")).toThrow("Invalid CRLF sequence");
    expect(() => headerValue("x".repeat(9000))).toThrow("too long");
    expect(headerValue("plain value")).toBe("plain value");
    expect(() => headerName("X-Bad Name")).toThrow("Invalid header name");
    expect(() => headerName("X-Bad:Name")).toThrow("Invalid header name");
    expect(headerName("X-Good-Name")).toBe("X-Good-Name");
  });

  test("hostile custom headers are rejected before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("bearer token with CRLF is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Evil: 1", maxRetries: 0 });
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("query values reject control characters", () => {
    expect(() => queryValue("$filter", "a\r\nb")).toThrow("Invalid control character");
    expect(() => queryValue("$filter", "x".repeat(5000))).toThrow("too long");
    expect(queryValue("$filter", "name.value eq 'Cpu'")).toBe("name.value eq 'Cpu'");
  });
});

describe("red team: ReDoS / oversized payload / deep nesting", () => {
  test("rejects deep nesting and node bombs in linear time", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow("maximum JSON nesting depth");
    const wide = Array.from({ length: 60_000 }, () => "x");
    expect(() => assertSafeJson(wide)).toThrow("maximum number of JSON nodes");
    expect(() => assertSafeJson("y".repeat(1_100_000))).toThrow("oversized string");
  });

  test("MCP schemas reject oversized identifiers without backtracking", async () => {
    const { fetch } = mockFetch(() => json(PLAN));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = Date.now();
    const result = await server.callTool("app_service_plans_get", {
      subscriptionId: "a".repeat(100_000),
      resourceGroupName: "rg",
      name: "plan",
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
    const traversal = await server.callTool("app_service_plans_get", {
      subscriptionId: "sub",
      resourceGroupName: "../../etc",
      name: "plan",
    });
    expect(traversal.isError).toBe(true);
    expect(traversal.content[0]?.text).toContain("path traversal");
  });
});

describe("red team: token leakage", () => {
  test("API error messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: `denied for Bearer ${SECRET}` }, 401));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.list({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).toContain("401");
      expect(error.message).not.toContain(SECRET);
    }
  });

  test("redaction helpers strip credentials from free text", () => {
    const redactedError = redactText(`Authorization: Bearer ${SECRET}`, SECRET);
    expect(redactedError).not.toContain(SECRET);
    expect(redactedError).toContain("[redacted]");
  });

  test("structured logs redact credential-bearing keys and values", () => {
    const logged = safeToolLog("app_service_plans_get", { accessToken: SECRET, subscriptionId: "sub" });
    expect(logged).not.toContain(SECRET);
    const redacted = redactSecrets({ nested: { sendKeyValue: SECRET }, list: [SECRET] }, SECRET);
    expect(JSON.stringify(redacted)).not.toContain(SECRET);
  });
});

describe("red team: OAuth refresh race", () => {
  test("concurrent requests share a single refresh (no race, no double spend)", async () => {
    const { fetch, calls } = mockFetch(() => json(PLAN_COLLECTION));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        const issued = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.list({ subscriptionId: "sub" }),
      client.list({ subscriptionId: "sub" }),
      client.list({ subscriptionId: "sub" }),
      client.list({ subscriptionId: "sub" }),
    ]);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    const { fetch } = mockFetch(() => json(PLAN_COLLECTION));
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
      maxRetries: 0,
    });
    await expect(client.list({ subscriptionId: "sub" })).rejects.toThrow("refresh failed");
    await expect(client.list({ subscriptionId: "sub" })).resolves.toEqual(PLAN_COLLECTION);
    expect(attempts).toBe(2);
  });
});

describe("red team: MCP catalogue integrity", () => {
  test("every tool schema is strict and bounded", () => {
    expect(MCP_TOOLS).toHaveLength(29);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ extraKey: 1 }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });
});
