import { describe, expect, test } from "bun:test";
import { OrchidClient, fillPath, type FetchLike } from "../src/client";
import { isSafeSegment } from "../src/guard";
import { createMcpServer } from "../src/mcp";

const OPERATIONS = "GET /providers/Microsoft.EventGrid/operations";
const TOPIC_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}";
const EVENT_SUBSCRIPTION_PATH =
  "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";
const SECRET = "s3cr3t-t0ken-value";

interface Recorded {
  url: string;
  method: string;
  authorization: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("Authorization"),
    });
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

function nest(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

describe("red team: SSRF and origin override", () => {
  test("a path parameter cannot override the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "topic" }));
    const client = new OrchidClient({ fetch });
    await client.request(`GET ${TOPIC_PATH}`, {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "https://evil.example.com/steal",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname).not.toContain("evil.example.com/steal");
  });

  test("a protocol-relative path keeps the configured origin", () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    const url = client.buildUrl("//evil.example.com/steal");
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("a path escaping the configured API root is rejected", () => {
    const client = new OrchidClient({
      baseUrl: "https://management.azure.com/api",
      fetch: async () => json({}),
    });
    expect(() => client.buildUrl("/../evil")).toThrow("SSRF blocked");
  });
});

describe("red team: path traversal", () => {
  test("raw and encoded dot segments are rejected", () => {
    for (const hostile of ["../admin", "..%2fadmin", "%2e%2e/admin", "a/../../b", "..\\admin"]) {
      expect(() =>
        fillPath(TOPIC_PATH, {
          subscriptionId: "sub",
          resourceGroupName: hostile,
          topicName: "topic",
        })
      ).toThrow("Unsafe path parameter rejected");
    }
  });

  test("encoded slashes inside a segment are rejected", () => {
    expect(isSafeSegment("rg%2Fother")).toBe(false);
    expect(() =>
      fillPath(EVENT_SUBSCRIPTION_PATH, {
        scope: "subscriptions/sub",
        eventSubscriptionName: "sub%2F..%2Fadmin",
      })
    ).toThrow("Unsafe path parameter rejected");
  });

  test("control characters in a path parameter are rejected", () => {
    expect(() =>
      fillPath(TOPIC_PATH, {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        topicName: "topic\nInjected-Header: 1",
      })
    ).toThrow("Unsafe path parameter rejected");
  });
});

describe("red team: prototype pollution", () => {
  test("a __proto__ body is refused and Object.prototype stays clean", async () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    const client = new OrchidClient({ fetch: async () => json({}) });
    expect(() =>
      client.request(`PUT ${TOPIC_PATH}`, {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        topicName: "topic",
        body: hostile,
      })
    ).toThrow("Prototype pollution blocked");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype in a body is refused", () => {
    const hostile = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    const client = new OrchidClient({ fetch: async () => json({}) });
    expect(() =>
      client.request(`PUT ${TOPIC_PATH}`, {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        topicName: "topic",
        body: hostile,
      })
    ).toThrow("Prototype pollution blocked");
  });

  test("the MCP schema refuses a polluting body", () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const tool = server.tools.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "topic",
      body: hostile,
    });
    expect(parsed.success).toBe(false);
  });
});

describe("red team: CRLF and header injection", () => {
  test("a header value carrying CRLF is rejected at construction", () => {
    expect(
      () => new OrchidClient({ headers: { "X-Trace": "ok\r\nX-Evil: 1" } })
    ).toThrow("Unsafe header rejected");
    expect(
      () => new OrchidClient({ headers: { "X-Evil\r\nInjected": "1" } })
    ).toThrow("Unsafe header rejected");
  });

  test("control characters in the bearer token are rejected", async () => {
    const client = new OrchidClient({
      accessToken: "bad\u0000token",
      fetch: async () => json({}),
      maxRetries: 0,
    });
    await expect(client.request(OPERATIONS)).rejects.toThrow("Unsafe header rejected");
  });

  test("CRLF in the bearer token is stripped before it is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ accessToken: "token-value\r\nX-Evil: 1", fetch });
    await client.request(OPERATIONS);
    const authorization = calls[0]?.authorization ?? "";
    expect(authorization.includes("\r")).toBe(false);
    expect(authorization.includes("\n")).toBe(false);
    expect(authorization).toBe("Bearer token-valueX-Evil: 1");
  });
});

describe("red team: ReDoS, oversized payloads and deep nesting", () => {
  test("adversarial encoded strings are rejected in linear time", () => {
    const hostile = `${"a%".repeat(400)}%2e%2e${"%".repeat(200)}`;
    const started = Date.now();
    expect(isSafeSegment(hostile)).toBe(false);
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("an oversized parameter and an oversized body are rejected", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const tool = server.tools.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: "s".repeat(2_000),
        resourceGroupName: "rg",
        topicName: "topic",
        body: {},
      }).success
    ).toBe(false);
    const oversized = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "topic",
      body: "x".repeat(70_000),
    });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("Invalid input");
  });

  test("deeply nested tool input is rejected", () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const tool = server.tools.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "topic",
      body: nest(200),
    });
    expect(parsed.success).toBe(false);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("the access token never appears in a surfaced error message", async () => {
    const client = new OrchidClient({
      accessToken: SECRET,
      maxRetries: 0,
      baseDelayMs: 1,
      fetch: async () => {
        throw new Error(`upstream rejected Bearer ${SECRET}`);
      },
    });
    const error = await client.request(OPERATIONS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("concurrent requests keep their own token and never cross over", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const first = new OrchidClient({ accessToken: "token-a", fetch });
    const second = new OrchidClient({ accessToken: "token-b", fetch });
    await Promise.all([
      first.request(OPERATIONS),
      second.request(OPERATIONS),
      first.request(OPERATIONS),
      second.request(OPERATIONS),
    ]);
    const seen = calls.map((call) => call.authorization);
    expect(seen.filter((value) => value === "Bearer token-a")).toHaveLength(2);
    expect(seen.filter((value) => value === "Bearer token-b")).toHaveLength(2);
  });
});
