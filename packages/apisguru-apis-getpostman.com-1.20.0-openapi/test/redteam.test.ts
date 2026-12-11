import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, fillPath, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { isSafePathValue, payloadProblem, redactSecrets } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function capture(handler?: () => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler ? handler() : new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  return { fetch: fetchImpl, calls };
}

describe("SSRF and origin override", () => {
  test("a host smuggled through userinfo is refused", () => {
    const client = new OrchidClient({ baseUrl: "https://api.getpostman.com@evil.test" });
    expect(() => client.buildUrl("/me")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("protocol relative and control character paths are refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.test/me")).toThrow("Unsafe request path");
    expect(() => client.buildUrl("/me\r\nHost: evil.test")).toThrow("Unsafe request path");
    expect(client.buildUrl("/me").toString()).toBe("https://api.getpostman.com/me");
  });

  test("an http base URL still pins the origin of the built URL", () => {
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:8080" });
    const url = client.buildUrl("/mocks", { workspace: "ws-1" });
    expect(url.origin).toBe("http://127.0.0.1:8080");
    expect(url.pathname).toBe("/mocks");
  });
});

describe("Path traversal", () => {
  test("plain, encoded and double encoded traversal are refused", () => {
    for (const hostile of ["..", "../me", "%2e%2e", "%2e%2e%2fme", "%252e%252e%252fme", "a%2Fb", "a\\b"]) {
      expect(() => fillPath("/mocks/{mock_uid}", { mock_uid: hostile })).toThrow("Unsafe path parameter");
    }
  });

  test("a hostile path parameter never reaches the transport", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch });
    await expect(client.singleMock({ mock_uid: "%2e%2e" })).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("the MCP schema refuses traversal before any request", async () => {
    const { fetch, calls } = capture();
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const hostile of ["../../me", "%252e%252e%252fme", "a%2Fb"]) {
      const result = await server.callTool("single_mock", { mock_uid: hostile });
      expect(result.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
    expect(isSafePathValue("mock-1")).toBe(true);
  });
});

describe("Prototype pollution", () => {
  test("pollution keys are stripped from a JSON body", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"name":"ok"}');
    await client.createMock(hostile as Record<string, unknown>);
    const body = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(body)).toEqual(["name"]);
    expect(body.name).toBe("ok");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(body)).toBe(Object.prototype);
  });

  test("pollution keys are dropped from the query string", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"workspace":"ws-1","__proto__":{"polluted":true}}');
    await client.getAllApIs(hostile as Record<string, string>);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("workspace")).toBe("ws-1");
    expect(url.searchParams.has("__proto__")).toBe(false);
  });

  test("the MCP schema rejects pollution keys instead of forwarding them", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: capture().fetch }));
    const tool = tools.find((entry) => entry.name === "create_mock");
    if (!tool) throw new Error("create_mock tool missing");
    const hostile = JSON.parse('{"mock":{"__proto__":{"polluted":true}}}');
    expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    expect(tool.inputSchema.safeParse({ mock: { name: "clean" } }).success).toBe(true);
    expect(payloadProblem(JSON.parse('{"safe":{"nested":1}}'))).toBeNull();
  });
});

describe("CRLF and header injection", () => {
  test("CRLF in custom headers, api key and bearer token is refused", async () => {
    const { fetch } = capture();
    const headersClient = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nX-Injected: 1" } });
    await expect(headersClient.allMocks()).rejects.toThrow("Invalid CRLF sequence");
    const keyClient = new OrchidClient({ fetch, apiKey: "PMAK-1\r\nX-Injected: 1" });
    await expect(keyClient.allMocks()).rejects.toThrow("Invalid CRLF sequence");
    const tokenClient = new OrchidClient({ fetch, auth: { token: () => "abc\r\nX-Injected: 1" } });
    await expect(tokenClient.allMocks()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("ReDoS, oversized and deeply nested payloads", () => {
  test("deep nesting and huge payloads are refused before serialisation", async () => {
    const { fetch, calls } = capture();
    const client = new OrchidClient({ fetch });
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { child: deep };
    }
    await expect(client.createWorkspace({ workspace: deep })).rejects.toThrow("nesting is too deep");
    await expect(client.createWorkspace({ workspace: { blob: "x".repeat(1_000_001) } })).rejects.toThrow(
      "Payload text is too large"
    );
    await expect(client.getAllApIs({ name: "y".repeat(5_000) })).rejects.toThrow("Query parameter too long");
    expect(calls).toHaveLength(0);
  });

  test("the MCP body schema refuses deep nesting without recursion blow-up", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: capture().fetch }));
    const tool = tools.find((entry) => entry.name === "create_workspace");
    if (!tool) throw new Error("create_workspace tool missing");
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({ workspace: deep });
    expect(parsed.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
    const wide: Record<string, number> = {};
    for (let i = 0; i < 25_000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(tool.inputSchema.safeParse({ workspace: wide }).success).toBe(false);
  });
});

describe("Token leakage and OAuth refresh races", () => {
  test("a thrown transport error never echoes the bearer token", async () => {
    const secret = "s3cr3t-oauth-token";
    const failing: FetchLike = async () => {
      throw new Error(`upstream refused Bearer ${secret}`);
    };
    const client = new OrchidClient({ fetch: failing, auth: { token: () => secret }, maxRetries: 0 });
    const error = await client.allMocks().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[redacted]");
    }
    expect(redactSecrets("PMAK-abcdef123456 leaked")).not.toContain("abcdef123456");
  });

  test("concurrent 401s share one refresh and leak no token in the failure text", async () => {
    let current = "stale";
    let refreshes = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === `Bearer ${current}` && current === "stale") {
        return new Response(JSON.stringify({ error: { name: "authenticationError" } }), { status: 401 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      maxRetries: 0,
      auth: {
        token: () => current,
        refresh: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          current = `fresh-${refreshes}`;
          return current;
        },
      },
    });
    const results = await Promise.all([client.allMocks(), client.allMonitors(), client.allWorkspaces()]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
    const error = await client
      .call("GET", "/me", { options: { signal: AbortSignal.abort() } })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("fresh-1");
    }
  });

  test("an ApiError keeps the status but not the credential", async () => {
    const secret = "secret-token-value";
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ error: { name: "instanceNotFoundError" } }), { status: 404 });
    const client = new OrchidClient({ fetch: fetchImpl, auth: { token: () => secret }, maxRetries: 0 });
    const error = await client.singleMock({ mock_uid: "m1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.message).not.toContain(secret);
    }
  });
});
