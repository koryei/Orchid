import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MAX_JSON_DEPTH, sanitizeJsonValue } from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SECRET = "sk_live_super_secret_value";

describe("redteam: SSRF and origin override", () => {
  test("host-injection in a path parameter cannot move the request off-origin", () => {
    const client = new OrchidClient({ baseUrl: "https://unify.apideck.com" });
    const url = client.buildUrl("/vault/consumers/{consumer_id}", {
      consumer_id: "//evil.example/steal",
    });
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.host).toBe("unify.apideck.com");
    expect(url.pathname.startsWith("/vault/consumers/")).toBe(true);

    const atUrl = client.buildUrl("/vault/consumers/{consumer_id}", {
      consumer_id: "me@evil.example",
    });
    expect(atUrl.origin).toBe("https://unify.apideck.com");
    expect(atUrl.username).toBe("");
  });

  test("base URLs with credentials or a non-HTTP scheme are refused", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@unify.apideck.com" }).buildUrl("/vault/logs")
    ).toThrow("credentials are rejected");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are rejected", () => {
    const client = new OrchidClient();
    const hostile = ["../admin", "..%2fadmin", "%2e%2e/admin", "%2E%2E%2Fadmin", "a/../../b", ".."];
    for (const value of hostile) {
      expect(() => client.buildUrl("/vault/consumers/{consumer_id}", { consumer_id: value })).toThrow(
        "Path traversal rejected"
      );
    }
  });

  test("control characters and oversized path parameters are rejected", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/vault/consumers/{consumer_id}", { consumer_id: "a\nb" })).toThrow(
      "Control character"
    );
    expect(() =>
      client.buildUrl("/vault/consumers/{consumer_id}", { consumer_id: "a".repeat(300) })
    ).toThrow("too long");
    expect(() => client.buildUrl("/vault/consumers/{consumer_id}", { consumer_id: "" })).toThrow(
      "Empty path parameter"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in a JSON body are stripped before the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"__proto__":{"isAdmin":true},"constructor":{"x":1},"enabled":true}');
    await client.connectionsUpdate({ unifiedApi: "crm", serviceId: "pipedrive", body });
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["enabled"]);
    expect(sent.enabled).toBe(true);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(Object.getPrototypeOf(sent)).toBe(Object.prototype);
  });

  test("polluting keys in query parameters are refused", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/vault/logs", undefined, {
        filter: JSON.parse('{"__proto__":"x"}') as Record<string, string>,
      })
    ).toThrow("Unsafe query filter key");
    expect(() =>
      client.buildUrl("/vault/logs", undefined, JSON.parse('{"__proto__":"x"}'))
    ).toThrow("Unsafe query key");
  });

  test("MCP schemas refuse polluting keys inside bodies", async () => {
    const { fetch } = mockFetch(() => json({ data: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool(
      "consumers_add",
      JSON.parse('{"body":{"__proto__":{"isAdmin":true}}}')
    );
    expect(result.isError).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in custom header values and invalid header names are refused", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const injected = new OrchidClient({ fetch, headers: { "x-custom": "a\r\nX-Evil: 1" } });
    await expect(injected.connectionsAll()).rejects.toThrow("Invalid CRLF sequence");
    const badName = new OrchidClient({ fetch, headers: { "Bad Header": "v" } });
    await expect(badName.connectionsAll()).rejects.toThrow("Invalid header name");
  });

  test("CRLF in query values is refused instead of being reflected", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/vault/callback", undefined, { state: "a\r\nSet-Cookie: x=1" })
    ).toThrow("Control character in query parameter");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  const hostileInputs = (): unknown[] => {
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 40; i += 1) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    return [
      { body: { blob: "a".repeat(100_000) } },
      { body: deep },
      { body: { list: Array.from({ length: 10_000 }, () => "x") } },
      { consumerId: "a".repeat(100_000) },
      { consumerId: "a".repeat(5_000) + "!" },
    ];
  };

  test("bounded MCP schemas reject huge, deep and long inputs quickly", async () => {
    const { fetch } = mockFetch(() => json({ data: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tools = ["sessions_create", "consumers_one"];
    const started = Date.now();
    for (const input of hostileInputs()) {
      for (const name of tools) {
        const result = await server.callTool(name, input);
        expect(result.isError).toBe(true);
      }
    }
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("sanitizeJsonValue refuses nesting deeper than the cap", () => {
    const build = (depth: number): Record<string, unknown> => {
      const root: Record<string, unknown> = {};
      let cursor = root;
      for (let i = 0; i < depth; i += 1) {
        const next: Record<string, unknown> = {};
        cursor.child = next;
        cursor = next;
      }
      return root;
    };
    expect(() => sanitizeJsonValue(build(MAX_JSON_DEPTH + 3))).toThrow("nesting too deep");
    expect(() => sanitizeJsonValue({ s: "x".repeat(10_000) })).toThrow("string too long");
    expect(() => sanitizeJsonValue(Array.from({ length: 1_000 }, () => 1))).toThrow("array too large");
  });
});

describe("redteam: auth token leakage and OAuth refresh race", () => {
  test("error messages never contain the API key", async () => {
    const { fetch } = mockFetch(() => json({ message: `bad key ${SECRET}` }, 401));
    const client = new OrchidClient({ fetch, apiKey: SECRET, maxRetries: 0 });
    const error = await client.connectionsAll().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes(SECRET)).toBe(false);
    expect(message).toContain("HTTP 401");
  });

  test("network failures redact the API key from the propagated message", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`socket hang up while sending ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: failing, apiKey: SECRET, maxRetries: 0 });
    const error = await client.logsAll().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message.includes(SECRET)).toBe(false);
    expect(message).toContain("[REDACTED]");
  });

  test("concurrent token refreshes are single-flight (one request, no race)", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json({ data: { id: "crm+pipedrive" } });
    };
    const client = new OrchidClient({ fetch });
    const [first, second, third] = await Promise.all([
      client.connectionsToken({ unifiedApi: "crm", serviceId: "pipedrive" }),
      client.connectionsToken({ unifiedApi: "crm", serviceId: "pipedrive" }),
      client.connectionsToken({ unifiedApi: "crm", serviceId: "pipedrive" }),
    ]);
    expect(calls).toBe(1);
    expect(first).toEqual(second);
    expect(second).toEqual(third);
    await client.connectionsToken({ unifiedApi: "crm", serviceId: "pipedrive" });
    expect(calls).toBe(2);
  });

  test("MCP tool errors redact bearer tokens from the response text", async () => {
    const { fetch } = mockFetch(() => json({ message: `Bearer ${SECRET} expired` }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: SECRET, maxRetries: 0 }));
    const result = await server.callTool("consumers_one", { consumerId: "c1" });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text.includes(SECRET)).toBe(false);
    expect(text).toContain("401");
  });

  test("an aborted signal is honoured before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = createClient({ fetch });
    const controller = new AbortController();
    controller.abort();
    await expect(client.logsAll({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(0);
  });
});
