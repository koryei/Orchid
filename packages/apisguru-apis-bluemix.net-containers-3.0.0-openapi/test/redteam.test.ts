import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers), body: init?.body });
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

const SECRET = "secret-bearer-token-for-redteam";

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL that hides a foreign host in userinfo", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://containers-api.ng.bluemix.net@evil.example/v3" }).buildUrl("/containers/json")
    ).toThrow("Credentials in base URL are not allowed");
  });

  test("keeps protocol-relative path parameters inside the configured origin", () => {
    const client = new OrchidClient({});
    const url = client.buildUrl("/containers/{name_or_id}/json", { name_or_id: "//evil.example/steal" });
    expect(url.origin).toBe("https://containers-api.ng.bluemix.net");
    expect(url.host).toBe("containers-api.ng.bluemix.net");
    expect(url.pathname.startsWith("/v3/containers/")).toBe(true);
    expect(url.pathname).not.toContain("/steal/");
  });

  test("rejects non-http protocols and embedded credentials in the base URL", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/containers/json")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@containers-api.ng.bluemix.net/v3" }).buildUrl("/containers/json")
    ).toThrow("Credentials in base URL are not allowed");
  });
});

describe("redteam: path traversal", () => {
  test("blocks dot segments, encoded traversal and backslashes in path parameters", () => {
    const client = new OrchidClient({});
    const params = ["../../admin", "%2e%2e%2fadmin", "..%5c..%5cadmin", "a\\b"];
    for (const value of params) {
      expect(() => client.buildUrl("/volumes/{name}/json", { name: value })).toThrow("Path traversal blocked");
    }
  });

  test("blocks control characters in path parameters", () => {
    const client = new OrchidClient({});
    expect(() => client.buildUrl("/volumes/{name}/json", { name: "a\rb" })).toThrow("control character");
  });

  test("MCP path-parameter schemas refuse traversal payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const value of ["../etc", "%2e%2e", "a%2fb", "a\\b", "a\rb"]) {
      const result = await server.callTool("inspect_volume", { name: value });
      expect(result.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("inspect_volume", { name: "web-container_1" });
    expect(ok.isError).toBeUndefined();
  });
});

describe("redteam: prototype pollution", () => {
  test("strips __proto__ and constructor keys from JSON bodies before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "abc" }, 201));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"name":"web","__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}}}');
    await client.call("createContainer", { body: hostile as Record<string, unknown> });
    const sent = JSON.parse(String(calls[0]?.body)) as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["name"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects unsafe query parameter names", () => {
    const client = new OrchidClient({});
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/containers/json", undefined, query)).toThrow("Unsafe query parameter name");
  });

  test("MCP body schema refuses prototype-polluting payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const hostile = JSON.parse('{"body":{"__proto__":{"polluted":true}}}');
    const result = await server.callTool("create_container_group", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF injection in custom headers and auth token", async () => {
    const { fetch } = mockFetch(() => json({}));
    const headerClient = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(headerClient.call("getVersion")).rejects.toThrow("Invalid CRLF sequence in header value");
    const tokenClient = new OrchidClient({ fetch, authToken: "token\r\nX-Admin: true" });
    await expect(tokenClient.call("getVersion")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects NUL and other control characters in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\u0000b" } });
    await expect(client.call("getVersion")).rejects.toThrow("Invalid control character in header value");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("refuses deeply nested JSON bodies without recursing unboundedly", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    let nested = "{}";
    for (let i = 0; i < 64; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const hostile = JSON.parse(nested) as Record<string, unknown>;
    await expect(client.call("updateQuota", { body: hostile })).rejects.toThrow("nesting deeper than");
  });

  test("oversized payloads are refused by the MCP body schema", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const wide = Array.from({ length: 6000 }, (_value, index) => index);
    const result = await server.callTool("create_file_share", { body: { items: wide } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Payload rejected");
  });

  test("MCP namespace schema rejects a pathological long input quickly", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const started = Date.now();
    const result = await server.callTool("set_namespace", { namespace: "a".repeat(5000) });
    const elapsed = Date.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1000);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: auth leakage and refresh race", () => {
  test("never leaks the auth token in transport error messages", async () => {
    const failingFetch: FetchLike = async () => {
      throw new Error(`transport exploded while using ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: failingFetch, authToken: SECRET, maxRetries: 0 });
    const error = await client.call("getVersion").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("concurrent 401 responses share a single token refresh", async () => {
    let refreshCalls = 0;
    const { fetch } = mockFetch((_url, init) => {
      const sent = new Headers(init?.headers).get("X-Auth-Token");
      if (sent !== "fresh-token") {
        return json({ message: "expired" }, 401);
      }
      return json({ Version: "3.0.0" });
    });
    const client = createClient({
      fetch,
      authToken: "stale-token",
      maxRetries: 1,
      refreshAuth: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    const results = await Promise.all([
      client.call("getVersion"),
      client.call("listImages"),
      client.call("getNamespace"),
      client.call("getQuota"),
    ]);
    expect(refreshCalls).toBe(1);
    expect(results).toHaveLength(4);
    expect(client.token).toBe("fresh-token");
  });

  test("a 401 without a refresh handler surfaces a sanitised ApiError", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, authToken: SECRET, maxRetries: 0 });
    const error = await client.call("getVersion").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain(SECRET);
    }
  });
});
