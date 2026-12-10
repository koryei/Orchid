import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  inspectJsonPayload,
  pathParamProblem,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, pathParamsOf } from "../src/mcp";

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

const OPERATION: JsonObject = { kind: "sql#operation", name: "op-1", status: "DONE" };

describe("red-team: SSRF and origin override", () => {
  test("hostile paths never escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://sqladmin.googleapis.com" });
    expect(client.buildUrl("/v1/flags").origin).toBe("https://sqladmin.googleapis.com");
    const absolute = new OrchidClient({ baseUrl: "https://evil.example" }).buildUrl(
      "https://sqladmin.googleapis.com/v1/flags"
    );
    expect(absolute.origin).toBe("https://evil.example");
    expect(absolute.pathname.startsWith("/https://sqladmin.googleapis.com")).toBe(true);
    expect(() => client.buildUrl("//evil.example/v1/flags")).toThrow("Protocol-relative paths are not allowed");
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pw@sqladmin.googleapis.com" }).buildUrl("/v1/flags")
    ).toThrow("Credentials in base URL are not allowed");
    expect(() =>
      new OrchidClient({ baseUrl: "https://sqladmin.googleapis.com\r\nHost: evil" }).buildUrl("/v1/flags")
    ).toThrow("Invalid base URL");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/v1/flags")).toThrow(
      "Unsupported protocol: file:"
    );
  });

  test("rejects prototype-polluted query parameter names", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1/flags", { constructor: "x" })).toThrow(
      "Invalid query parameter name: constructor"
    );
    expect(() => client.buildUrl("/v1/flags", { project: "x" })).not.toThrow();
  });
});

describe("red-team: path traversal", () => {
  test("blocks dot-segments, encoded dots, encoded slashes and backslashes", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = ["../../etc/passwd", "..", "%2e%2e/admin", "a/../b", "..\\windows", "a%2e%2e/b", "x\\y"];
    for (const instance of hostile) {
      expect(pathParamProblem("instance", instance)).not.toBeNull();
      await expect(client.getInstance({ project: "p", instance })).rejects.toThrow("Path traversal blocked");
    }
    expect(calls).toHaveLength(0);
  });

  test("blocks traversal in the endpoint path and oversized path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1/../secret")).toThrow("Path traversal blocked in endpoint path");
    expect(() => client.buildUrl("/v1/%2e%2e/secret")).toThrow("Path traversal blocked in endpoint path");
    const oversized = "a".repeat(1025);
    expect(pathParamProblem("project", oversized)).toBe("Path parameter too long: project");
    expect(pathParamProblem("project", "bad\u0000value")).toBe("Invalid control character in path parameter: project");
    expect(pathParamProblem("project", "safe-value")).toBeNull();
  });

  test("every MCP path parameter is guarded by the Zod schema", () => {
    for (const tool of MCP_TOOLS) {
      const params = pathParamsOf(tool.path);
      const base: Record<string, string> = {};
      for (const param of params) {
        base[param] = "ok-value";
      }
      expect(tool.inputSchema.safeParse(base).success).toBe(true);
      for (const param of params) {
        const hostile = { ...base, [param]: "../../etc/passwd" };
        expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
      }
    }
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"settings":{"__proto__":{"isAdmin":true}}}') as JsonObject;
    await expect(client.insertInstance({ project: "p", body: polluted })).rejects.toThrow(
      "Prototype pollution blocked"
    );
    const nested = JSON.parse('{"a":[{"constructor":{"prototype":{"polluted":1}}}]}') as JsonObject;
    await expect(client.insertInstance({ project: "p", body: nested })).rejects.toThrow(
      "Prototype pollution blocked"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP body schema rejects polluted payloads before the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sql_instances_insert", {
      project: "p",
      body: JSON.parse('{"__proto__":{"polluted":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF, NUL and malformed header names/values", () => {
    expect(() => sanitizeHeaderValue("a\r\nSet-Cookie: x=1")).toThrow("Invalid CRLF sequence in header value");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence in header value");
    expect(() => sanitizeHeaderName("X-Test\r\nInjected")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Test")).toThrow("Invalid header name");
    expect(sanitizeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
    expect(sanitizeHeaderValue("safe")).toBe("safe");
  });

  test("rejects CRLF in bearer tokens before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(client.listFlags()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("MCP query schema rejects control characters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "sql_users_get");
    if (!tool) {
      throw new Error("sql_users_get tool missing");
    }
    expect(tool.inputSchema.safeParse({ project: "p", instance: "i", name: "u", host: "a\r\nb" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ project: "p", instance: "i", name: "u", host: "%" }).success).toBe(true);
  });
});

describe("red-team: ReDoS and denial of service", () => {
  test("inspectJsonPayload is iterative and bounds depth and node count", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 5_000; i += 1) {
      deep = { child: deep };
    }
    expect(inspectJsonPayload(deep)).toBe("Maximum JSON depth of 32 exceeded");
    const wide = Array.from({ length: 30_000 }, (_value, index) => ({ index }));
    expect(inspectJsonPayload(wide)).toBe("Maximum JSON node count of 20000 exceeded");
    expect(inspectJsonPayload({ a: [1, 2, { b: "c" }] })).toBeNull();
  });

  test("oversized query values are rejected quickly by the MCP schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "sql_instances_list");
    if (!tool) {
      throw new Error("sql_instances_list tool missing");
    }
    const hostile = "a".repeat(50_000);
    const started = performance.now();
    expect(tool.inputSchema.safeParse({ project: "p", filter: hostile }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(250);
  });

  test("deeply nested MCP body input is rejected without overflowing the stack", async () => {
    const { fetch } = mockFetch(() => json(OPERATION));
    const server = createMcpServer(new OrchidClient({ fetch }));
    let nested: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 2_000; i += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("sql_instances_insert", { project: "p", body: nested });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Maximum JSON depth");
  });
});

describe("red-team: token leakage and OAuth refresh race", () => {
  test("redacts bearer tokens and query secrets from error messages", () => {
    const redacted = redactSecrets("failed with Bearer super-secret-token and access_token=abc123", [
      "super-secret-token",
    ]);
    expect(redacted).not.toContain("super-secret-token");
    expect(redacted).not.toContain("abc123");
    expect(redacted).toContain("[REDACTED]");
  });

  test("network errors never leak the access token", async () => {
    const token = "ya29.super-secret-token-value";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket hang up while sending Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.listFlags().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error instanceof Error ? error.message : error)).not.toContain(token);
  });

  test("concurrent requests share exactly one in-flight token refresh", async () => {
    let refreshes = 0;
    let release: (token: string) => void = () => undefined;
    const gate = new Promise<string>((resolve) => {
      release = resolve;
    });
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        refreshes += 1;
        return gate;
      },
    });
    const pending = [
      client.listFlags(),
      client.listFlags(),
      client.listFlags(),
      client.listFlags(),
      client.listFlags(),
    ];
    await Promise.resolve();
    release("fresh-token");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer fresh-token")).toBe(true);
  });

  test("MCP error results never echo the bearer token", async () => {
    const token = "ya29.mcp-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${token}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 }));
    const result = await server.callTool("sql_flags_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(token);
  });
});
