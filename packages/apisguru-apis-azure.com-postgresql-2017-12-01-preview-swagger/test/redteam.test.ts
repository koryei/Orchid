import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createRefreshMutex, isPrivateHost, parseJsonSafe, redact, safeJson } from "../src/guard";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | null;
}

const SUB = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const scope = { subscriptionId: SUB, resourceGroupName: "TestGroup", serverName: "testserver" };

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("a foreign baseUrl origin is refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, baseUrl: "https://attacker.example" });
    await expect(client.serversList({ subscriptionId: SUB })).rejects.toThrow("Untrusted origin blocked");
    expect(calls).toHaveLength(0);
  });

  test("metadata / loopback targets are blocked even on an allowed origin", () => {
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1" });
    expect(() => client.buildUrl("/x")).toThrow("Private network target blocked");
    expect(isPrivateHost("169.254.169.254")).toBe(true);
    expect(isPrivateHost("2130706433")).toBe(true);
    expect(isPrivateHost("0x7f.1")).toBe(true);
    expect(isPrivateHost("management.azure.com")).toBe(false);
  });

  test("embedded credentials and non-http protocols are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/x")).toThrow(
      "must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  for (const hostile of ["../../../etc/passwd", "..%2f..%2fsecrets", "%2e%2e/admin", "a/b", "x\u0000y"]) {
    test(`path parameter ${JSON.stringify(hostile)} is refused`, async () => {
      const { fetch, calls } = mockFetch();
      const client = new OrchidClient({ fetch });
      await expect(client.databasesGet({ ...scope, databaseName: hostile })).rejects.toThrow(
        "Unsafe path parameter: databaseName"
      );
      expect(calls).toHaveLength(0);
    });
  }

  test("dot segments cannot escape the API root through buildUrl", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/providers/../../etc/passwd")).toThrow("Path traversal blocked");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ keys are stripped by safeJson and never reach Object.prototype", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => safeJson(payload)).toThrow("Forbidden key in payload");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype nesting is rejected and the body is never sent", async () => {
    const payload = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}');
    expect(() => parseJsonSafe(JSON.stringify(payload))).toThrow("Forbidden key in payload");
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(
      client.databasesCreateOrUpdate({ ...scope, databaseName: "db1" }, payload as never)
    ).rejects.toThrow("Forbidden key in payload");
    expect(calls).toHaveLength(0);
  });

  test("MCP schema rejects an __proto__ key instead of merging it into the input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    const input = JSON.parse('{"subscriptionId":"s","resourceGroupName":"g","serverName":"n","__proto__":{"x":1}}');
    const result = await server.callTool("servers_get", input);
    expect(result.isError).toBe(true);
  });

  test("deeply nested payloads are rejected as a denial-of-service vector", () => {
    let nested: unknown = "leaf";
    for (let depth = 0; depth < 200; depth += 1) {
      nested = { child: nested };
    }
    expect(() => safeJson(nested)).toThrow("Payload nesting too deep");
  });
});

describe("redteam: header and CRLF injection", () => {
  test("CRLF in an access token is refused before fetch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessToken: "good\r\nX-Injected: evil" });
    await expect(client.serversGet(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a custom header value is refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\nSet-Cookie: pwned=1" } });
    await expect(client.serversGet(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("a header name with a colon is refused", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Evil: Host": "value" } });
    await expect(client.serversGet(scope)).rejects.toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("MCP path schemas reject oversized input quickly", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    const tool = server.tools.find((entry) => entry.name === "servers_get");
    if (!tool) {
      throw new Error("servers_get tool missing");
    }
    const started = Date.now();
    const parsed = tool.inputSchema.safeParse({ ...scope, serverName: "a".repeat(100_000) });
    expect(parsed.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("MCP path schemas reject traversal characters", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    const tool = server.tools.find((entry) => entry.name === "databases_get");
    if (!tool) {
      throw new Error("databases_get tool missing");
    }
    expect(tool.inputSchema.safeParse({ ...scope, databaseName: "../../etc" }).success).toBe(false);
  });

  test("oversized JSON text is refused before parsing", () => {
    expect(() => parseJsonSafe(" ".repeat(1_000_001))).toThrow("Payload too large");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redact removes bearer tokens and secret assignments", () => {
    const message = redact("failed with Authorization: Bearer super-secret-token and password=hunter2");
    expect(message).not.toContain("super-secret-token");
    expect(message).not.toContain("hunter2");
  });

  test("API errors never echo the access token", async () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.secret.signature";
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ message: `invalid token ${token}` }), { status: 401 });
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.serversGet(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(token)).toBe(false);
      expect(error.message.includes("401")).toBe(true);
    }
  });

  test("MCP error results never echo the access token", async () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.secret.signature";
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ error: `token=${token}` }), { status: 401 });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 }));
    const result = await server.callTool("servers_get", scope);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(token)).toBe(false);
  });

  test("concurrent refreshes collapse into a single token request", async () => {
    const mutex = createRefreshMutex();
    let issued = 0;
    const refresh = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    };
    const results = await Promise.all([mutex.run(refresh), mutex.run(refresh), mutex.run(refresh)]);
    expect(issued).toBe(1);
    expect(results).toEqual(["fresh-token", "fresh-token", "fresh-token"]);
  });
});
