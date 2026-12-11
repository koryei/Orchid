import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type TagCreateUpdateParameters } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { REDACTED, TokenGate, redactDeep, redactText } from "../src/security";
import { API_PARAMS, SERVICE_PARAMS, TAG_CONTRACT, TAG_PARAMS } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const SECRET = "super-secret-bearer-value";

describe("redteam: SSRF and origin override", () => {
  test("refuses loopback, private, link-local and metadata base URLs", () => {
    const hostile = [
      "http://127.0.0.1",
      "http://169.254.169.254/latest/meta-data",
      "http://10.0.0.7:8080",
      "http://192.168.1.1",
      "http://[::1]:9000",
      "http://localhost:3000",
      "http://api.localhost",
    ];
    for (const baseUrl of hostile) {
      const client = new OrchidClient({ baseUrl });
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "x" })).toThrow(
        "Blocked base URL host (SSRF)"
      );
    }
  });

  test("refuses credentials, query strings and non-http schemes in the base URL", () => {
    const creds = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => creds.buildUrl("/x")).toThrow("Credentials are not allowed");
    const query = new OrchidClient({ baseUrl: "https://management.azure.com?next=http://evil.test" });
    expect(() => query.buildUrl("/x")).toThrow("Query strings and fragments are not allowed");
    const file = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => file.buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("keeps the request origin fixed even with a hostile path parameter", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/tags", {
        subscriptionId: "https://evil.test/steal",
      })
    ).toThrow("Unsafe path parameter");
    const safe = client.buildUrl("/subscriptions/{subscriptionId}/tags", {
      subscriptionId: "d18d258f-bdba-4de1-8b51-e79d6c181d5e",
    });
    expect(safe.origin).toBe("https://management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("refuses ../, encoded dots and encoded slashes in path parameters", () => {
    const client = new OrchidClient();
    const hostile = ["../../etc/passwd", "%2e%2e%2fadmin", "a%2fb", "a\\b", "..%5c..%5cwin.ini", "....//"];
    for (const tagId of hostile) {
      expect(() => client.buildUrl("/tags/{tagId}", { tagId })).toThrow("Unsafe path parameter");
    }
  });

  test("refuses traversal smuggled through a non-tag path parameter", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/tags/{tagId}", { tagId: "\u2024\u2024/admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/service/{serviceName}", { serviceName: "svc/../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/tags/{tagId}", { tagId: "ok\r\nHost: evil.test" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("encodes benign values instead of dropping them", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/tags/{tagId}", { tagId: "my tag" });
    expect(url.pathname).toBe("/tags/my%20tag");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in a request body", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse(
      '{"properties":{"__proto__":{"polluted":true}}}'
    ) as unknown as TagCreateUpdateParameters;
    await expect(client.tagCreateOrUpdate(TAG_PARAMS, polluted)).rejects.toThrow("Unsafe object key");
    const nested = JSON.parse(
      '{"properties":{"displayName":"x"},"constructor":{"prototype":{"y":1}}}'
    ) as unknown as TagCreateUpdateParameters;
    await expect(client.tagCreateOrUpdate(TAG_PARAMS, nested)).rejects.toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses prototype keys smuggled through query parameter names", () => {
    const client = new OrchidClient();
    const query = JSON.parse('{"__proto__":{"x":1}}') as Record<string, string>;
    expect(() => client.buildUrl("/tags", {}, query)).toThrow("Unsafe query parameter name");
  });

  test("MCP schema rejects polluted input before it reaches the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_get");
    if (!tool) {
      throw new Error("tag_get tool missing");
    }
    const polluted = JSON.parse(
      `{"subscriptionId":"${SERVICE_PARAMS.subscriptionId}","resourceGroupName":"rg","serviceName":"apim","tagId":"t","__proto__":{"x":1}}`
    );
    const result = await tool.handler(polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in custom headers and in the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT));
    const headerClient = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nHost: evil.test" } });
    await expect(headerClient.tagGet(TAG_PARAMS)).rejects.toThrow("Invalid control or CRLF sequence");
    const tokenClient = new OrchidClient({ fetch, accessToken: "good\r\nX-Injected: 1" });
    await expect(tokenClient.tagGet(TAG_PARAMS)).rejects.toThrow("Invalid control or CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("refuses to let a caller override the Authorization or Host header", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT));
    const authClient = new OrchidClient({ fetch, headers: { Authorization: "Bearer attacker" } });
    await expect(authClient.tagGet(TAG_PARAMS)).rejects.toThrow("Reserved header cannot be overridden");
    const hostClient = new OrchidClient({ fetch, headers: { Host: "evil.test" } });
    await expect(hostClient.tagGet(TAG_PARAMS)).rejects.toThrow("Reserved header cannot be overridden");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects a long dot run in linear time", () => {
    const client = new OrchidClient();
    const hostile = `${"a".repeat(120)}${".".repeat(120)}admin`;
    const started = Date.now();
    expect(() => client.buildUrl("/tags/{tagId}", { tagId: hostile })).toThrow("Unsafe path parameter");
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("rejects oversized query values and deeply nested bodies", async () => {
    const { fetch } = mockFetch(() => json(TAG_CONTRACT));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/tags", {}, { $filter: "x".repeat(5000) })).toThrow("Unsafe query parameter");
    expect(() => client.buildUrl("/tags", {}, { $top: "1 or 1=1" })).toThrow("Invalid query parameter format");
    let nested: Record<string, unknown> = { displayName: "leaf" };
    for (let depth = 0; depth < 40; depth += 1) {
      nested = { properties: nested };
    }
    const body = nested as unknown as TagCreateUpdateParameters;
    await expect(client.tagCreateOrUpdate(TAG_PARAMS, body)).rejects.toThrow("nesting too deep");
  });

  test("MCP schema rejects oversized and over-nested tool input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(TAG_CONTRACT)).fetch }));
    const oversized = await server.callTool("tag_get", { ...TAG_PARAMS, tagId: "t".repeat(500) });
    expect(oversized.isError).toBe(true);
    let nested: unknown = { x: 1 };
    for (let depth = 0; depth < 30; depth += 1) {
      nested = { wrapper: nested };
    }
    const deep = await server.callTool("tag_get", { ...TAG_PARAMS, extra: nested });
    expect(deep.isError).toBe(true);
  });
});

describe("redteam: token leakage and refresh race", () => {
  test("error messages never contain the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: `bad token ${SECRET}` }, 500));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.tagGet(TAG_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
    }
  });

  test("redacts secrets from nested error bodies and text", () => {
    const body = { error: { message: `token ${SECRET} rejected`, detail: [SECRET] } };
    const redacted = JSON.stringify(redactDeep(body, SECRET));
    expect(redacted.includes(SECRET)).toBe(false);
    expect(redacted.includes(REDACTED)).toBe(true);
    expect(redactText(`prefix ${SECRET} suffix`, SECRET)).toBe(`prefix ${REDACTED} suffix`);
  });

  test("concurrent requests share a single OAuth refresh", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT));
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 8 }, () => client.tagGet(TAG_PARAMS)));
    expect(results).toHaveLength(8);
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("TokenGate collapses concurrent callers and invalidates on demand", async () => {
    let refreshes = 0;
    const gate = new TokenGate(async () => {
      refreshes += 1;
      return `gated-${refreshes}`;
    });
    const tokens = await Promise.all([gate.current(), gate.current(), gate.current()]);
    expect(tokens).toEqual(["gated-1", "gated-1", "gated-1"]);
    expect(gate.refreshes).toBe(1);
    gate.invalidate();
    expect(await gate.current()).toBe("gated-2");
    expect(gate.refreshes).toBe(2);
  });

  test("API and service scopes still route through the hardened builder", async () => {
    const { fetch, calls } = mockFetch(() => json(TAG_CONTRACT));
    const client = new OrchidClient({ fetch });
    await client.tagListByApi(API_PARAMS);
    await client.tagListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.pathname.endsWith("/apis/echo-api/tags")).toBe(true);
    expect(calls[1]?.url.pathname.endsWith("/service/orchid-apim/tags")).toBe(true);
  });
});
