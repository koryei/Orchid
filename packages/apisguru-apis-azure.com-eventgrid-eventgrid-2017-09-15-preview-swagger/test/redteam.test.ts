import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type Topic } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  MAX_PARAM_LENGTH,
  RefreshGate,
  assertSafeStructure,
  assertSafeHost,
  hasPollutedKeys,
  redactSecrets,
  toSafeJsonValue,
} from "../src/security";

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): FetchLike {
  return async (input, init) => handler(new URL(input instanceof Request ? input.url : String(input)), init);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function catchError(fn: () => unknown): Error {
  try {
    fn();
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    throw new Error("non-error thrown");
  }
  throw new Error("expected the attack to be refused");
}

async function catchRejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    throw new Error("non-error rejection");
  }
  throw new Error("expected the attack to be refused");
}

const TOPIC_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", topicName: "topic1" };

describe("red-team: SSRF and origin override", () => {
  test("refuses loopback, link-local metadata and internal hosts", () => {
    const metadata = new OrchidClient({ baseUrl: "http://169.254.169.254" });
    expect(catchError(() => metadata.buildUrl("/providers/Microsoft.EventGrid/topics")).message).toContain(
      "SSRF blocked"
    );
    const loopback = new OrchidClient({ baseUrl: "http://127.0.0.1:8080" });
    expect(catchError(() => loopback.buildUrl("/x")).message).toContain("SSRF blocked");
    expect(catchError(() => assertSafeHost("localhost")).message).toContain("SSRF blocked");
    expect(catchError(() => assertSafeHost("metadata.google.internal")).message).toContain("SSRF blocked");
    expect(catchError(() => assertSafeHost("evil.internal")).message).toContain("SSRF blocked");
    expect(assertSafeHost("management.azure.com")).toBe("management.azure.com");
  });

  test("refuses credential-bearing and protocol-downgrade base URLs", () => {
    const withCreds = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(catchError(() => withCreds.buildUrl("/x")).message).toContain("must not embed credentials");
    const ftp = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(catchError(() => ftp.buildUrl("/x")).message).toContain("Unsupported protocol");
    const withQuery = new OrchidClient({ baseUrl: "https://management.azure.com/?next=//evil.test" });
    expect(catchError(() => withQuery.buildUrl("/x")).message).toContain("query string");
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("refuses dot-dot, encoded separators, backslashes and absolute URLs", async () => {
    const client = new OrchidClient();
    const attacks = [
      "../../../etc/passwd",
      "..%2f..%2fadmin",
      "%2e%2e%2fproviders",
      "topics\\..\\secrets",
      "https://evil.test/topic",
      "//evil.test/topic",
      "topic\u0000name",
    ];
    for (const topicName of attacks) {
      const error = await catchRejection(client.topicsGet({ ...TOPIC_PARAMS, topicName }));
      expect(error.message).toContain("path parameter");
    }
    const oversized = "a".repeat(MAX_PARAM_LENGTH + 10);
    const error = await catchRejection(client.topicsGet({ ...TOPIC_PARAMS, topicName: oversized }));
    expect(error.message).toContain("exceeds");
  });

  test("keeps legitimate paths working while refusing traversal in scope values", async () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/sub/providers/Microsoft.EventGrid/topics");
    expect(url.origin).toBe("https://management.azure.com");
    const error = await catchRejection(
      client.eventSubscriptionsGet({ scope: "subscriptions/../../admin", eventSubscriptionName: "s" })
    );
    expect(error.message).toContain("path traversal");
  });
});

describe("red-team: prototype pollution", () => {
  test("refuses __proto__ and constructor keys in request bodies", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})) });
    const polluted = JSON.parse('{"location":"westus2","__proto__":{"isAdmin":true}}') as Topic;
    const error = await catchRejection(client.topicsCreateOrUpdate({ ...TOPIC_PARAMS, body: polluted }));
    expect(error.message).toContain("forbidden key");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();

    const ctor = JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}') as unknown;
    expect(catchError(() => assertSafeStructure(ctor)).message).toContain("forbidden key");
    expect(hasPollutedKeys(JSON.parse('{"__proto__":{}}'))).toBe(true);
    expect(hasPollutedKeys({ safe: 1 })).toBe(false);
  });

  test("sanitising copy drops polluted keys instead of merging them", () => {
    const hostile = JSON.parse('{"__proto__":{"isAdmin":true},"tags":{"a":"b"}}') as unknown;
    const safe = toSafeJsonValue(hostile) as Record<string, unknown>;
    expect(Object.keys(safe)).toEqual(["tags"]);
    expect(Object.getPrototypeOf(safe)).toBeNull();
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("refuses CRLF in the bearer token and in custom headers", async () => {
    const tokenClient = new OrchidClient({
      accessToken: "abc\r\nX-Injected: 1",
      fetch: mockFetch(() => json({})),
    });
    expect((await catchRejection(tokenClient.topicTypesList())).message).toContain("CRLF");

    const headerClient = new OrchidClient({
      headers: { "X-Trace": "ok\nSet-Cookie: session=1" },
      fetch: mockFetch(() => json({})),
    });
    expect((await catchRejection(headerClient.topicTypesList())).message).toContain("CRLF");

    const nameClient = new OrchidClient({
      headers: { "X Bad Header": "value" },
      fetch: mockFetch(() => json({})),
    });
    expect((await catchRejection(nameClient.topicTypesList())).message).toContain("Invalid header name");
  });

  test("refuses CRLF in query values", () => {
    const client = new OrchidClient();
    expect(catchError(() => client.buildUrl("/x", { "api-version": "1\r\nX: y" })).message).toContain(
      "Invalid api-version"
    );
    expect(catchError(() => client.buildUrl("/x", { other: "a\r\nb" })).message).toContain("CRLF");
  });
});

describe("red-team: ReDoS, oversized and deep payloads", () => {
  test("validates adversarial api-version input in linear time", () => {
    const client = new OrchidClient();
    const hostile = `1${"!".repeat(200_000)}`;
    const started = performance.now();
    expect(catchError(() => client.buildUrl("/x", { "api-version": hostile })).message).toContain(
      "Invalid api-version"
    );
    expect(performance.now() - started).toBeLessThan(250);
  });

  test("refuses deeply nested and oversized structures", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    expect(catchError(() => assertSafeStructure(deep)).message).toContain("nesting depth");

    const wide: unknown[] = new Array(25_000).fill(0);
    expect(catchError(() => assertSafeStructure(wide)).message).toContain("nodes");

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(catchError(() => assertSafeStructure(cyclic)).message).toContain("cyclic");

    assertSafeStructure({ a: [1, 2, { b: "c" }] });
  });

  test("MCP tools reject hostile input without crashing the server", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})) }));
    const polluted = await server.callTool("topics_get", JSON.parse('{"subscriptionId":"s","__proto__":{}}'));
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("Invalid input");

    const traversal = await server.callTool("topics_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      topicName: "../../secrets",
    });
    expect(traversal.isError).toBe(true);
    expect(traversal.content[0]?.text).toContain("forbidden characters");

    const oversized = await server.callTool("topic_types_get", { topicTypeName: "t".repeat(4000) });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("Invalid input");
  });
});

describe("red-team: token leakage and refresh race", () => {
  test("error messages never contain the access token", async () => {
    const secret = "sk-live-SUPERSECRET-1234567890";
    const client = new OrchidClient({
      accessToken: secret,
      fetch: mockFetch(() => json({ error: `token ${secret} rejected` }, 401)),
    });
    const error = await catchRejection(client.topicTypesList());
    expect(error instanceof ApiError).toBe(true);
    expect(error.message).not.toContain(secret);
    expect(error.message).toContain("HTTP 401");

    const redacted = redactSecrets(`Bearer ${secret} and sig=abcdef`);
    expect(redacted).not.toContain(secret);
    expect(redacted).toContain("[redacted]");
  });

  test("concurrent refresh attempts are coalesced into a single in-flight call", async () => {
    const gate = new RefreshGate(1, 1000);
    let calls = 0;
    let resolveTask: (value: number) => void = () => undefined;
    const task = (): Promise<number> => {
      calls += 1;
      return new Promise<number>((resolve) => {
        resolveTask = resolve;
      });
    };
    const first = gate.run(task);
    const second = gate.run(task);
    expect(calls).toBe(1);
    expect(gate.pending).toBe(1);
    expect(gate.tryAcquire()).toBe(false);
    resolveTask(7);
    expect(await first).toBe(7);
    expect(await second).toBe(7);
    expect(gate.pending).toBe(0);
    expect(await gate.run(async () => 8)).toBe(8);
  });
});
