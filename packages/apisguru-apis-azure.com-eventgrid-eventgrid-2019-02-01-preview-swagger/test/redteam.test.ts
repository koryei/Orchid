import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  SecurityError,
  assertNoPrototypePollution,
  safeHeaderName,
  safeHeaderValue,
  safeJsonParse,
  safeScope,
  safeSegment,
  scrubSecrets,
} from "../src/security";

const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("red-team: SSRF and origin override", () => {
  test("rejects a path that escapes onto another origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow("Unsafe endpoint path");
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow("Endpoint path must be absolute");
    expect(() => client.buildUrl("/providers/Microsoft.EventGrid/operations\r\nHost: evil")).toThrow(
      "Unsafe endpoint path"
    );
  });

  test("rejects credential-bearing or query-smuggling base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com?next=http://evil" })).toThrow(
      "Base URL must not embed a query string or fragment"
    );
  });

  test("keeps every request pinned to the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/providers/Microsoft.EventGrid/operations", { "api-version": "2019-02-01-preview" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });
});

describe("red-team: path traversal", () => {
  test("rejects raw, encoded, and mixed-separator traversal segments", () => {
    expect(() => safeSegment("../secrets", "topicName")).toThrow("Unsafe path parameter");
    expect(() => safeSegment("%2e%2e%2fsecrets", "topicName")).toThrow("Unsafe path parameter");
    expect(() => safeSegment("..%2Fsecrets", "topicName")).toThrow("Unsafe path parameter");
    expect(() => safeSegment("a\\b", "topicName")).toThrow("Unsafe path parameter");
    expect(() => safeSegment("a\u0000b", "topicName")).toThrow("Unsafe path parameter");
  });

  test("rejects traversal inside a scope while preserving legitimate segments", () => {
    expect(() => safeScope("subscriptions/1/../../etc")).toThrow("Unsafe path parameter");
    expect(() => safeScope("subscriptions/%2e%2e")).toThrow("Unsafe path parameter");
    expect(safeScope(`/subscriptions/${SUB}/resourceGroups/${RG}`)).toBe(
      `subscriptions/${SUB}/resourceGroups/${RG}`
    );
  });

  test("client refuses to issue a request for a traversal parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.topicsGet({ subscriptionId: SUB, resourceGroupName: RG, topicName: "../../subscriptions" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("MCP schema rejects traversal in path parameters before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("topics_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      topicName: "../admin",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in parsed JSON", () => {
    expect(() => safeJsonParse('{"__proto__":{"polluted":true}}')).toThrow("Prototype pollution");
    expect(() => safeJsonParse('{"a":{"constructor":{"prototype":{"polluted":true}}}}')).toThrow(
      "Prototype pollution"
    );
    const clean = safeJsonParse<{ a: number }>('{"a":1}');
    expect(clean.a).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluting keys in request bodies without touching Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"location":"westus2","__proto__":{"polluted":true}}') as object;
    await expect(
      client.topicsCreateOrUpdate({
        subscriptionId: SUB,
        resourceGroupName: RG,
        topicName: TOPIC,
        body: hostile as never,
      })
    ).rejects.toThrow("Prototype pollution");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool input with a polluting key is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_create_or_update");
    if (!tool) {
      throw new Error("topics_create_or_update tool missing");
    }
    const hostile = JSON.parse(
      `{"subscriptionId":"${SUB}","resourceGroupName":"${RG}","topicName":"${TOPIC}","body":{"location":"westus2","__proto__":{"polluted":true}}}`
    );
    const result = await tool.handler(hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution");
    expect(calls).toHaveLength(0);
    expect(assertNoPrototypePollution({ ok: { nested: [1, 2] } })).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in custom headers and auth tokens", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);

    const tokenClient = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects malformed header names and keeps valid ones intact", () => {
    expect(() => safeHeaderName("X-Bad Header")).toThrow("Invalid header name");
    expect(() => safeHeaderName("X-Bad\r\nHeader")).toThrow("Invalid header name");
    expect(safeHeaderName("X-Trace-Id")).toBe("X-Trace-Id");
    expect(() => safeHeaderValue("X-Trace", "a\nb")).toThrow("Invalid CRLF sequence");
    expect(safeHeaderValue("X-Trace", "safe-value")).toBe("safe-value");
  });
});

describe("red-team: ReDoS, oversized payloads, deep nesting", () => {
  test("rejects oversized and deeply nested JSON payloads", () => {
    expect(() => safeJsonParse("x".repeat(300_000))).toThrow("Oversized");
    let nested = "1";
    for (let i = 0; i < 60; i += 1) {
      nested = `{"a":${nested}}`;
    }
    expect(() => safeJsonParse(nested)).toThrow("nesting exceeds");
  });

  test("rejects hostile MCP inputs cheaply and rejects absurd collection sizes", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "topics_list_by_resource_group");
    if (!tool) {
      throw new Error("topics_list_by_resource_group tool missing");
    }
    const started = Date.now();
    const oversized = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      filter: "a".repeat(500_000),
    });
    expect(oversized.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);

    const tooMany = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, top: 10_000_000 });
    expect(tooMany.isError).toBe(true);
    expect(tooMany.content[0]?.text).toContain("Invalid input");
  });

  test("path segments are length bounded", () => {
    expect(() => safeSegment("a".repeat(600), "topicName")).toThrow("Oversized path parameter");
  });
});

describe("red-team: token leakage and concurrent refresh", () => {
  const SECRET = "super-secret-token-value";

  test("error messages never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).toContain("HTTP 401");
  });

  test("network errors are scrubbed of the token before surfacing", async () => {
    const failing: FetchLike = async () => {
      throw new Error(`connect failed with Authorization: Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: SECRET, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[redacted]");
    expect(scrubSecrets(`Bearer ${SECRET}`, [SECRET])).toBe("Bearer [redacted]");
  });

  test("concurrent requests do not leak one client's token into another", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      await new Promise((resolve) => setTimeout(resolve, 1));
      return json({ value: [] });
    };
    const first = createClient({ fetch: fetchImpl, accessToken: "token-first" });
    const second = createClient({ fetch: fetchImpl, accessToken: "token-second" });
    await Promise.all([
      first.operationsList(),
      second.operationsList(),
      first.operationsList(),
      second.operationsList(),
    ]);
    expect(seen.filter((value) => value === "Bearer token-first")).toHaveLength(2);
    expect(seen.filter((value) => value === "Bearer token-second")).toHaveLength(2);
  });

  test("concurrent 401 responses fail independently without sharing state", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 1 });
    const results = await Promise.all([
      client.operationsList().catch((err: unknown) => err),
      client.topicsGet({ subscriptionId: SUB, resourceGroupName: RG, topicName: TOPIC }).catch(
        (err: unknown) => err
      ),
    ]);
    expect(results.every((entry) => entry instanceof ApiError)).toBe(true);
    expect(results.every((entry) => entry instanceof Error && !entry.message.includes(SECRET))).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("SecurityError carries no payload data", () => {
    const error = (() => {
      try {
        safeSegment("../x", "topicName");
        return undefined;
      } catch (err) {
        return err;
      }
    })();
    expect(error instanceof SecurityError).toBe(true);
    expect(error instanceof Error ? error.message : "").toBe("Unsafe path parameter: topicName");
  });
});
