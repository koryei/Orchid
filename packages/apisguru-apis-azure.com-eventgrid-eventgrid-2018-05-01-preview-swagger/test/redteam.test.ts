import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type FetchLike,
  type Topic,
  type TopicUpdateParameters,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { assertSafePayload, redactSecrets } from "../src/security";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";
const TOKEN = "super-secret-token-value";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recorder(status = 200, payload: unknown = { value: [] }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function hostileJson(text: string): unknown {
  return JSON.parse(text);
}

describe("red-team: SSRF and origin override", () => {
  test("absolute-URL path parameters cannot retarget the request origin", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    const evil = "https://attacker.test/collect";
    await expect(client.topicsListBySubscription(evil)).rejects.toThrow("Invalid slash in path parameter");
    expect(calls).toHaveLength(0);
    const url = client.buildUrl("/providers/Microsoft.EventGrid/operations", { next: evil });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("next")).toBe(evil);
    expect(() => client.buildUrl("//attacker.test/collect")).toThrow("Invalid duplicate slash");
  });
});

describe("red-team: path traversal", () => {
  test.each(["..", "%2e%2e", ".%2e", "%2e."])("refuses %s in a path parameter", async (payload) => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch });
    const subscription = `sub${payload}etc`;
    const error = await client.topicsGet(subscription, RG, TOPIC).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Path traversal rejected");
    }
  });

  test("refuses encoded slashes and backslashes in a path parameter", async () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch });
    await expect(client.topicsGet(SUB, "rg%2Fother", TOPIC)).rejects.toThrow("Invalid encoded separator");
    await expect(client.topicsGet(SUB, "rg\\other", TOPIC)).rejects.toThrow("Invalid path separator");
  });

  test("buildUrl refuses a traversing path", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/providers/Microsoft.EventGrid/../../secrets")).toThrow(
      "Path traversal rejected in request path"
    );
    expect(() => client.buildUrl("/providers//Microsoft.EventGrid/operations")).toThrow("duplicate slash");
  });
});

describe("red-team: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in a request body", async () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch });
    const polluted = hostileJson('{"tags":{"__proto__":{"polluted":true}}}') as TopicUpdateParameters;
    await expect(client.topicsUpdate(SUB, RG, TOPIC, polluted)).rejects.toThrow(
      "Payload rejected: forbidden key __proto__"
    );
    const nested = hostileJson('{"location":"westus2","constructor":{"prototype":{"polluted":true}}}') as Topic;
    await expect(client.topicsCreateOrUpdate(SUB, RG, TOPIC, nested)).rejects.toThrow(
      "Payload rejected: forbidden key constructor"
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses prototype keys in query parameters", () => {
    const client = new OrchidClient();
    const query = hostileJson('{"constructor":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.EventGrid/operations", query)).toThrow(
      "Invalid query parameter name: constructor"
    );
  });

  test("assertSafePayload accepts plain data and refuses cycles", () => {
    expect(() => assertSafePayload({ a: [1, "two", { b: null }] })).not.toThrow();
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(() => assertSafePayload(cyclic)).toThrow("cyclic reference");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("refuses CRLF in custom header values and bad header names", async () => {
    const { fetch } = recorder();
    const injected = new OrchidClient({ fetch, headers: { "x-test": "value\r\nx-evil: 1" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    const badName = new OrchidClient({ fetch, headers: { "x bad:name": "value" } });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");
  });

  test("refuses CRLF and NUL in path parameters", async () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch });
    await expect(client.topicsGet(SUB, "rg\r\nx-evil: 1", TOPIC)).rejects.toThrow("Invalid control character");
    await expect(client.topicsGet(SUB, "rg\u0000", TOPIC)).rejects.toThrow("Invalid control character");
  });

  test("refuses CRLF smuggled through a refreshed credential", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch, getToken: () => Promise.resolve("abc\r\nx-evil: 1") });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: ReDoS and denial of service in MCP schemas", () => {
  test("rejects deeply nested tool input without stack exhaustion", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recorder().fetch }));
    let deep: unknown = "leaf";
    for (let level = 0; level < 200; level += 1) {
      deep = { next: deep };
    }
    const result = await server.callTool("topics_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: TOPIC,
      body: deep,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("nesting too deep");
  });

  test("rejects oversized strings and arrays in bounded schemas", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recorder().fetch }));
    const huge = await server.callTool("topic_types_get", { topicTypeName: "a".repeat(5000) });
    expect(huge.isError).toBe(true);
    const manyLabels = await server.callTool("event_subscriptions_update", {
      scope: `subscriptions/${SUB}`,
      eventSubscriptionName: "sub1",
      body: { labels: new Array(1000).fill("label") },
    });
    expect(manyLabels.isError).toBe(true);
  });

  test("path-parameter regexes stay linear on adversarial input", () => {
    const adversarial = `${"a/".repeat(2000)}!`;
    const client = new OrchidClient();
    const start = Date.now();
    expect(() =>
      client.buildUrl(`/subscriptions/${adversarial}/providers/Microsoft.EventGrid/topics`)
    ).not.toThrow();
    expect(Date.now() - start).toBeLessThan(1000);
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("error messages never contain the credential", async () => {
    const { fetch } = recorder(401, { message: `denied for Bearer ${TOKEN}`, access_token: TOKEN });
    const client = new OrchidClient({
      fetch,
      headers: { authorization: `Bearer ${TOKEN}` },
      maxRetries: 0,
    });
    const error = await client.topicsGet(SUB, RG, TOPIC).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
    }
    expect(redactSecrets(`Bearer ${TOKEN}`)).not.toContain(TOKEN);
  });

  test("concurrent calls share a single credential refresh", async () => {
    const { fetch, calls } = recorder();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return TOKEN;
      },
    });
    await Promise.all([
      client.operationsList(),
      client.topicTypesList(),
      client.topicsListBySubscription(SUB),
      client.topicsGet(SUB, RG, TOPIC),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("authorization")).toBe(`Bearer ${TOKEN}`);
    }
  });

  test("a failed refresh is retried by the next call instead of being cached", async () => {
    const { fetch } = recorder();
    let attempts = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return TOKEN;
      },
    });
    await expect(client.operationsList()).rejects.toThrow("refresh failed");
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});
