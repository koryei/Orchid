import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  expandPath,
  joinUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const ENTERPRISE = "enterprises/LC0123456";

describe("redteam: SSRF and origin override", () => {
  test("rejects protocol-relative paths, unsupported protocols and embedded credentials", () => {
    expect(() => joinUrl("https://androidmanagement.googleapis.com", "//evil.example/steal")).toThrow("SSRF");
    expect(() => joinUrl("javascript:alert(1)", "/v1/enterprises")).toThrow("Unsupported protocol");
    expect(() => joinUrl("file:///etc/passwd", "/v1/enterprises")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://user:pass@androidmanagement.googleapis.com" });
    expect(() => client.buildUrl("/v1/enterprises")).toThrow("Credentials embedded in base URL are rejected");
  });

  test("attacker-controlled path parameters never change the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ devices: [] }));
    const client = new OrchidClient({ fetch });
    await client.devicesList("enterprises/LC0123456");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://androidmanagement.googleapis.com");
    for (const attack of ["https://evil.example/x", "https:%2F%2Fevil.example", "//evil.example", "enterprises/..\\..\\x"]) {
      expect(() => client.buildUrl("/v1/{parent}/devices", { parent: attack })).toThrow("Unsafe path parameter");
    }
    const built = client.buildUrl("/v1/{parent}/devices", { parent: "enterprises/LC01" });
    expect(built.origin).toBe("https://androidmanagement.googleapis.com");
    expect(built.pathname).toBe("/v1/enterprises/LC01/devices");
  });
});

describe("redteam: path traversal", () => {
  test("blocks dot segments, encoded traversal and encoded slashes", () => {
    for (const attack of ["../etc/passwd", "..%2Fetc", "%2e%2e/%2e%2e/secret", "enterprises/../../admin", "a/./b", "a//b"]) {
      expect(() => expandPath("/v1/{name}", { name: attack })).toThrow("Unsafe path parameter");
    }
    expect(() => expandPath("/v1/{name}", { name: "enterprises/LC01\\..\\x" })).toThrow("Unsafe path parameter");
    expect(() => expandPath("/v1/{name}", { name: "enterprises/\u0000LC01" })).toThrow("Unsafe path parameter");
    expect(() => expandPath("/v1/{name}", { name: "a".repeat(2048) })).toThrow("Path parameter too long");
  });

  test("inherited object properties cannot satisfy a path parameter", () => {
    const params: Record<string, string> = {};
    expect(() => expandPath("/v1/{toString}", params)).toThrow("Missing required path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__/constructor/prototype from outgoing JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ENTERPRISE }));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"name":"x","__proto__":{"admin":true},"constructor":{"prototype":{"admin":true}}}');
    await client.enterprisesCreate(polluted);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.name).toBe("x");
    expect(Object.keys(sent)).toEqual(["name"]);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("sanitizePayload rejects cycles and deep nesting, and rejects polluted query keys", () => {
    const cyclic: Record<string, unknown> = { a: 1 };
    cyclic.self = cyclic;
    expect(() => sanitizePayload(cyclic)).toThrow("Cyclic payload rejected");
    let deep: Record<string, unknown> = {};
    const root = deep;
    for (let i = 0; i < 80; i += 1) {
      const next: Record<string, unknown> = {};
      deep.next = next;
      deep = next;
    }
    expect(() => sanitizePayload(root)).toThrow("Payload nesting depth exceeded");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1/enterprises", {}, { ["__proto__"]: "polluted" })).toThrow("Unsafe query parameter");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and oversized header values plus malformed header names", () => {
    expect(() => sanitizeHeaderValue("Bearer token\r\nX-Evil: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("Bearer token\nX-Evil: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("value\u0000tail")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("a".repeat(9000))).toThrow("maximum permitted length");
    expect(() => sanitizeHeaderName("X-Evil\r\nInjected")).toThrow("Invalid header name");
  });

  test("constructor and request reject injected credentials before fetch", async () => {
    expect(() => new OrchidClient({ accessToken: "token\r\nX-Injected: 1" })).toThrow("CRLF");
    expect(() => new OrchidClient({ headers: { "X-Trace\r\nX-Injected": "1" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ headers: { "X-Trace": "1\r\nX-Injected: 1" } })).toThrow("CRLF");
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "  padded  " } });
    await client.webAppsList(ENTERPRISE);
    expect(calls[0]?.headers.get("X-Trace")).toBe("padded");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("redteam: ReDoS and oversized/deep nesting in MCP schemas", () => {
  test("MCP name schema rejects traversal and oversized payloads quickly", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "devices_list");
    if (!tool) {
      throw new Error("devices_list tool missing");
    }
    expect(tool.inputSchema.safeParse({ parent: "enterprises/../../etc" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "enterprises/%2e%2e/secret" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "a".repeat(4096) }).success).toBe(false);
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ parent: `${"a/".repeat(5000)}!` }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP body schema rejects deeply nested JSON without stack overflow", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 4000; i += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("web_apps_create", { parent: ENTERPRISE, body: nested });
    expect(result.isError).toBe(true);
  });

  test("MCP body schema rejects oversized JSON payloads", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const wide: Record<string, number> = {};
    for (let i = 0; i < 5000; i += 1) {
      wide[`k${i}`] = i;
    }
    const result = await server.callTool("web_apps_create", { parent: ENTERPRISE, body: wide });
    expect(result.isError).toBe(true);
  });

  test("MCP body schema rejects prototype-polluting JSON", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const polluted = JSON.parse('{"__proto__":{"admin":true}}');
    const result = await server.callTool("web_apps_create", { parent: ENTERPRISE, body: polluted });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redacts bearer tokens and credential query parameters from diagnostics", () => {
    expect(redactSecrets("Authorization: Bearer abc.def-123")).toBe("Authorization: Bearer [REDACTED]");
    expect(redactSecrets("GET /v1/x?access_token=leak&key=leak2")).toBe("GET /v1/x?access_token=[REDACTED]&key=[REDACTED]");
  });

  test("API errors and MCP tool results never echo the bearer token", async () => {
    const secret = "super-secret-token";
    const { fetch } = mockFetch(() => json({ error: { message: `bad token ${secret}` } }, 401));
    const client = new OrchidClient({ fetch, accessToken: secret });
    const error = await client.webAppsList(ENTERPRISE).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String(error instanceof Error ? error.message : "")).not.toContain(secret);
    const server = createMcpServer(client);
    const result = await server.callTool("web_apps_list", { parent: ENTERPRISE });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });

  test("concurrent requests collapse into a single OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ devices: [] }));
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.devicesList(ENTERPRISE),
      client.devicesList(ENTERPRISE),
      client.devicesList(ENTERPRISE),
      client.devicesList(ENTERPRISE),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
  });

  test("a failing refresh surfaces once and a later call can retry", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ devices: [] }));
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered-token";
      },
    });
    await expect(client.devicesList(ENTERPRISE)).rejects.toThrow("refresh failed");
    await expect(client.devicesList(ENTERPRISE)).resolves.toEqual({ devices: [] });
    expect(attempts).toBe(2);
  });

  test("empty tokens from the provider are rejected instead of sent", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, getAccessToken: () => "" });
    await expect(client.webAppsList(ENTERPRISE)).rejects.toThrow("OAuth token provider returned an empty token");
  });
});
