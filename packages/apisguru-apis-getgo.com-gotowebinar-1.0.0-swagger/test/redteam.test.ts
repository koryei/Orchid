import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SecurityError, type FetchLike } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

describe("SSRF and origin override", () => {
  test("keeps a backslash override on the trusted origin and rejects control characters in the path", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json([])).fetch });
    const url = client.buildUrl("/\\evil.test/steal");
    expect(url.origin).toBe("https://api.getgo.com");
    expect(url.host).toBe("api.getgo.com");
    expect(() => client.buildUrl("/organizers/1\r\nHost: evil.test")).toThrow("traversal rejected");
  });

  test("rejects a path that climbs out of the configured base path", () => {
    const client = new OrchidClient({ baseUrl: "https://proxy.example.test/api", fetch: mockFetch(() => json([])).fetch });
    expect(() => client.buildUrl("/../admin")).toThrow(SecurityError);
    expect(client.buildUrl("/organizers/1").pathname).toBe("/api/organizers/1");
  });

  test("rejects a non-http base URL instead of reaching another scheme", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => json([])).fetch });
    expect(() => client.buildUrl("/organizers/1")).toThrow("Unsupported protocol");
  });
});

describe("Path traversal", () => {
  test("rejects dot-segments, encoded dot-segments and encoded separators in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.getWebinar({ organizerKey: "../../admin", webinarKey: 1 })).rejects.toThrow(
      "Invalid path parameter: organizerKey"
    );
    await expect(client.getWebinar({ organizerKey: "%2e%2e%2fadmin", webinarKey: 1 })).rejects.toThrow(
      "Invalid path parameter: organizerKey"
    );
    await expect(client.getPanelists({ organizerKey: 1, webinarKey: "..%5csecret" })).rejects.toThrow(
      "Invalid path parameter: webinarKey"
    );
    expect(calls).toHaveLength(0);
  });

  test("keeps a plain separator inside one encoded segment", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getPanelists({ organizerKey: "org/1", webinarKey: "w 2" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/G2W/rest/organizers/org%2F1/webinars/w%202/panelists");
  });
});

describe("Prototype pollution", () => {
  test("rejects __proto__ and constructor keys in a request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ webinarKey: "1" }));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"subject":"x","times":[],"__proto__":{"polluted":true}}') as unknown as {
      subject: string;
      times: never[];
    };
    await expect(client.createWebinar({ organizerKey: 1, body: polluted })).rejects.toThrow("Unsafe object key rejected");
    const nested = JSON.parse('{"subject":"x","times":[],"constructor":{"prototype":{"polluted":true}}}') as unknown as {
      subject: string;
      times: never[];
    };
    await expect(client.createWebinar({ organizerKey: 1, body: nested })).rejects.toThrow("Unsafe object key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluting query parameter names", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    const params = JSON.parse('{"organizerKey":1,"__proto__":"x"}') as unknown as { organizerKey: number };
    await expect(client.getUpcomingWebinars(params)).rejects.toThrow("Unsafe query parameter rejected");
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF in per-call headers, header names and the accept parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getUpcomingWebinars({ organizerKey: 1 }, { headers: { "X-Test": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      client.getUpcomingWebinars({ organizerKey: 1 }, { headers: { "X-Bad\r\nInjected": "1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      client.createRegistrant({
        organizerKey: 1,
        webinarKey: 2,
        accept: "application/json\r\nX-Injected: 1",
        body: { firstName: "a", lastName: "b", email: "a@example.test" },
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("rejects NUL and other control characters in header values", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 }, { headers: { "X-Test": "a\u0000b" } })).rejects.toThrow(
      "Invalid control character in header value"
    );
  });
});

describe("Oversized and deeply nested payloads", () => {
  test("rejects a deeply nested JSON body before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse(JSON.stringify(deepObject(64))) as unknown as { subject: string; times: never[] };
    await expect(client.createWebinar({ organizerKey: 1, body })).rejects.toThrow("Payload nested too deeply");
    expect(calls).toHaveLength(0);
  });

  test("rejects a circular body instead of recursing forever", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const circular: Record<string, unknown> = { subject: "x", times: [] };
    circular.self = circular;
    await expect(client.createWebinar({ organizerKey: 1, body: circular as never })).rejects.toThrow(
      "Payload contains a circular reference"
    );
  });

  test("MCP schemas bound oversized strings, arrays and unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(deepObject(200)).success).toBe(false);
      expect(tool.inputSchema.safeParse({ unexpected: "x" }).success).toBe(false);
    }
    const tool = MCP_TOOLS.find((entry) => entry.name === "create_webinar");
    if (!tool) {
      throw new Error("create_webinar tool missing");
    }
    const oversized = { organizerKey: 1, body: { subject: "x".repeat(4096), times: [{ startTime: "t" }] } };
    expect(tool.inputSchema.safeParse(oversized).success).toBe(false);
  });
});

describe("Token leakage and refresh races", () => {
  test("never leaks the access token through an ApiError message or body", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ error: `invalid token ${secret}`, token: secret }, 403));
    const client = new OrchidClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await client.getUpcomingWebinars({ organizerKey: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(secret)).toBe(false);
      const serialized = JSON.stringify(error.body);
      expect(serialized.includes(secret)).toBe(false);
      expect(serialized.includes("[redacted]")).toBe(true);
    }
  });

  test("shares one OAuth refresh across concurrent 401 responses", async () => {
    let refreshes = 0;
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      return calls <= 2 ? json({ error: "expired" }, 401) : json([]);
    };
    const client = new OrchidClient({
      fetch,
      accessToken: "old-token",
      refreshAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "new-token";
      },
    });
    const results = await Promise.all([
      client.getUpcomingWebinars({ organizerKey: 1 }),
      client.getUpcomingWebinars({ organizerKey: 2 }),
    ]);
    expect(results).toEqual([[], []]);
    expect(refreshes).toBe(1);
  });

  test("never sends a token that carries a header-injection payload", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, accessToken: "ok\r\nX-Injected: 1" });
    await expect(client.getUpcomingWebinars({ organizerKey: 1 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });
});
