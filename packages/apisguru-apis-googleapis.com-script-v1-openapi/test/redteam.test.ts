import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type CreateProjectRequest,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("red team: SSRF and origin override", () => {
  test("protocol-relative and absolute-URL paths are refused", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Protocol-relative URL blocked");
    expect(() => client.buildUrl("/https://evil.test/steal")).toThrow("Absolute URL injection blocked");
    expect(() => client.buildUrl("/v1/projects\\..\\..\\admin")).toThrow("Invalid character in request path");
  });

  test("host injection inside a path parameter stays on the configured origin", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      calls.push(String(input));
      return json({ scriptId: "s" });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.getProject({ scriptId: "https://evil.test/steal" });
    const url = new URL(calls[0] ?? "");
    expect(url.origin).toBe("https://script.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/https%3A%2F%2Fevil.test%2Fsteal");
  });
});

describe("red team: path traversal", () => {
  test("dot segments, encoded dot segments and encoded slashes are refused", async () => {
    const fetchImpl: FetchLike = async () => json({});
    const client = new OrchidClient({ fetch: fetchImpl });
    await expect(client.getProject({ scriptId: "../admin" })).rejects.toThrow("Path traversal blocked");
    await expect(client.getProject({ scriptId: "%2e%2e%2fadmin" })).rejects.toThrow("Path traversal blocked");
    await expect(client.getProject({ scriptId: "..%2F..%2Fsecret" })).rejects.toThrow("Path traversal blocked");
    await expect(client.getProject({ scriptId: "a/../../b" })).rejects.toThrow("Path traversal blocked");
    await expect(client.getProject({ scriptId: ".." })).rejects.toThrow("Path traversal blocked");
  });

  test("backslashes and control characters in path parameters are refused", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    await expect(client.getProject({ scriptId: "a\\b" })).rejects.toThrow("Invalid character in path parameter");
    await expect(client.getProject({ scriptId: "a\nb" })).rejects.toThrow("Invalid character in path parameter");
  });
});

describe("red team: prototype pollution", () => {
  test("a __proto__ key in a JSON body is refused and does not pollute Object.prototype", async () => {
    let called = false;
    const client = new OrchidClient({
      fetch: async () => {
        called = true;
        return json({ scriptId: "s" });
      },
    });
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as CreateProjectRequest;
    await expect(client.createProject({ body: payload })).rejects.toThrow("Unsafe object key blocked");
    expect(called).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype keys nested in arrays are refused", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    const payload = JSON.parse('[{"constructor":{"prototype":{"admin":true}}}]') as unknown as Record<string, unknown>;
    await expect(client.runScript({ scriptId: "s", body: payload })).rejects.toThrow("Unsafe object key blocked");
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused before the request is sent", async () => {
    let called = false;
    const client = new OrchidClient({
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      fetch: async () => {
        called = true;
        return json({});
      },
    });
    await expect(client.getProject({ scriptId: "s" })).rejects.toThrow("Invalid control character in header value");
    expect(called).toBe(false);
  });

  test("CRLF in the bearer token and an invalid header name are refused", async () => {
    const client = new OrchidClient({
      accessToken: "abc\r\nX-Evil: 1",
      fetch: async () => json({}),
    });
    await expect(client.getProject({ scriptId: "s" })).rejects.toThrow("Invalid control character in header value");
    const badName = new OrchidClient({ headers: { "Bad Header": "v" }, fetch: async () => json({}) });
    await expect(badName.getProject({ scriptId: "s" })).rejects.toThrow("Invalid header name");
  });
});

describe("red team: MCP schema denial of service", () => {
  test("deeply nested tool input is refused before Zod runs", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    let deep: Record<string, unknown> = { scriptId: "s" };
    for (let level = 0; level < 40; level += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("script_projects_get", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum nesting depth");
  });

  test("oversized strings and over-long path parameters are refused", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const oversized = await server.callTool("script_projects_get", { scriptId: "a".repeat(100_000) });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("maximum length");
    const tooLong = await server.callTool("script_projects_get", { scriptId: "a".repeat(600) });
    expect(tooLong.isError).toBe(true);
  });
});

describe("red team: token leakage and refresh race", () => {
  test("error messages never contain the access token", async () => {
    const token = "super-secret-token-value";
    const client = new OrchidClient({ accessToken: token, maxRetries: 0, fetch: async () => json({ error: "bad" }, 401) });
    const error = await client.getProject({ scriptId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(token);
      expect(error.message).toBe("HTTP 401 for GET /v1/projects/{scriptId}");
    }
  });

  test("MCP tool output redacts bearer tokens from upstream failures", async () => {
    const failing: FetchLike = async () => {
      throw new Error("upstream rejected Bearer leaky-token-123456");
    };
    const server = createMcpServer(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("script_projects_get", { scriptId: "s" });
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text).not.toContain("leaky-token-123456");
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent 401 responses trigger exactly one token refresh", async () => {
    let refreshCount = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      if (authorization === "Bearer fresh-token") {
        return json({ scriptId: "ok" });
      }
      return json({ error: "expired" }, 401);
    };
    const client = new OrchidClient({
      accessToken: "stale-token",
      fetch: fetchImpl,
      maxRetries: 3,
      baseDelayMs: 1,
      refreshAccessToken: async () => {
        refreshCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { access_token: "fresh-token" };
      },
    });
    const results = await Promise.all([
      client.getProject({ scriptId: "a" }),
      client.getProject({ scriptId: "b" }),
      client.getProject({ scriptId: "c" }),
    ]);
    expect(refreshCount).toBe(1);
    expect(results.map((entry) => entry.scriptId)).toEqual(["ok", "ok", "ok"]);
  });
});
