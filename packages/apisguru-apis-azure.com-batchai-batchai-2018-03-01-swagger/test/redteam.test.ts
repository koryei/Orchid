import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BatchAIClient,
  assertNoPrototypePollution,
  assertSafeHeader,
  buildPath,
  createClient,
  parseBaseUrl,
  redactSecrets,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, parseToolInput } from "../src/mcp.js";
import { clusterCreateParametersSchema } from "../src/schemas.js";

interface RecordedCall {
  url: string;
  method: string;
  auth: string | null;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), method: init?.method ?? "GET", auth: headers.get("authorization") });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const slowRefresh = async (): Promise<string> => {
  await new Promise((resolve) => setTimeout(resolve, 5));
  return "fresh-token-value";
};

describe("redteam: SSRF and origin override", () => {
  test("rejects userinfo, traversal and non-http origins in baseUrl", async () => {
    expect(() => parseBaseUrl("https://user:pass@management.azure.com")).toThrow("embedded credentials");
    expect(() => parseBaseUrl("https://management.azure.com/../evil")).toThrow("traversal");
    expect(() => parseBaseUrl("file:///etc/passwd")).toThrow("Unsupported protocol");
    expect(() => parseBaseUrl("https://management.azure.com\r\nHost: evil")).toThrow("Invalid characters");

    const mock = makeFetch([jsonResponse({})]);
    const traversalClient = createClient({ fetch: mock.fetch, baseUrl: "https://management.azure.com/../evil" });
    await expect(traversalClient.listOperations()).rejects.toThrow("traversal");
    const credentialClient = createClient({ fetch: mock.fetch, baseUrl: "https://user:pass@management.azure.com" });
    await expect(credentialClient.listOperations()).rejects.toThrow("embedded credentials");
    expect(mock.calls.length).toBe(0);
  });

  test("a hostile subscription id cannot rewrite the request origin or path", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listClusters({ subscriptionId: "https://evil.example/steal" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.listClusters({ subscriptionId: "sub%2f..%2f..%2fadmin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.listClusters({ subscriptionId: "evil.example:443" })).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);

    await client.listClusters({ subscriptionId: "sub-1" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.BatchAI/clusters");
  });
});

describe("redteam: path traversal", () => {
  test("blocks dot segments, encoded slashes and backslashes", () => {
    for (const payload of ["../admin", "..%2fadmin", "%2e%2e/admin", "a\\b", "a%5c..", "a\r\nX-Injected: 1"]) {
      expect(() => sanitizePathParam(payload)).toThrow("Unsafe path parameter");
    }
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: "../.." })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => sanitizePathParam("a".repeat(5000))).toThrow("Unsafe path parameter");
  });

  test("a traversal attempt in a path parameter never reaches fetch", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getJob({ subscriptionId: "sub-1", resourceGroupName: "rg", jobName: "../../secrets" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);

    await client.getJob({ subscriptionId: "sub-1", resourceGroupName: "rg", jobName: "job-1" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.BatchAI/jobs/job-1"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype payloads", () => {
    const protoPayload: unknown = JSON.parse('{"location":"eastus","__proto__":{"polluted":true}}');
    const ctorPayload: unknown = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}');
    expect(() => assertNoPrototypePollution(protoPayload)).toThrow("Blocked key in payload");
    expect(() => assertNoPrototypePollution(ctorPayload)).toThrow("Blocked key in payload");
    expect(clusterCreateParametersSchema.safeParse(protoPayload).success).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluted request parameters and bodies before any network call", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const pollutedParams = JSON.parse('{"subscriptionId":"sub-1","__proto__":{"x":1}}') as unknown as {
      subscriptionId: string;
    };
    const pollutedBody: unknown = JSON.parse('{"location":"eastus","properties":{"__proto__":{"x":1}}}');

    await expect(client.listClusters(pollutedParams)).rejects.toThrow("Blocked key");
    await expect(
      client.createCluster({
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
        clusterName: "c1",
        body: pollutedBody,
      })
    ).rejects.toThrow("Blocked key in payload");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in header names and values", () => {
    expect(() => assertSafeHeader("x-test", "a\r\nX-Evil: 1")).toThrow("Invalid CRLF");
    expect(() => assertSafeHeader("x-test", "a\u0000b")).toThrow("Invalid CRLF");
    expect(() => assertSafeHeader("bad header", "ok")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("x-ok", "fine")).not.toThrow();
  });

  test("CRLF in a header value aborts the request and is never sent", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { authorization: "Bearer ok\r\nX-Evil: 1" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("control characters in query values are rejected", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listClusters({ subscriptionId: "sub-1", filter: "a\r\nb" })).rejects.toThrow(
      "Invalid control character"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested input", () => {
  test("oversized path and body fields are refused by the Zod schemas", () => {
    const huge = "a".repeat(100_000);
    const longKey = "k".repeat(5000);
    const oversizedNodeSetup: unknown = JSON.parse(`{"${longKey}":true}`);
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Clusters_Create");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(
      tool.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        clusterName: huge,
        body: { location: "eastus" },
      }).success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        clusterName: "c",
        body: { location: huge },
      }).success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        clusterName: "c",
        body: {
          location: "eastus",
          properties: { vmSize: "NC6", userAccountSettings: { adminUserName: "a" }, nodeSetup: oversizedNodeSetup },
        },
      }).success
    ).toBe(false);
    expect(
      tool.inputSchema.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        clusterName: "c",
        body: {
          location: "eastus",
          properties: { vmSize: "NC6", userAccountSettings: { adminUserName: "a" }, nodeSetup: { ok: { deeper: true } } },
        },
      }).success
    ).toBe(true);
  });

  test("deeply nested JSON is rejected without exhausting the stack", () => {
    let nested: unknown = {};
    for (let i = 0; i < 400; i++) {
      nested = { a: nested };
    }
    expect(() => assertNoPrototypePollution(nested)).toThrow("Input nesting too deep");
    expect(clusterCreateParametersSchema.safeParse({ location: "eastus", tags: { a: nested } }).success).toBe(false);
  });

  test("an oversized tool input is refused before schema parsing", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Jobs_List");
    expect(tool).toBeDefined();
    if (!tool) return;
    const oversized = { subscriptionId: "s".repeat(300_000) };
    expect(() => parseToolInput(tool.inputSchema, oversized)).toThrow("maximum allowed size");
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const secret = "super-secret-token-value";
    const mock = makeFetch([jsonResponse({ error: `invalid token ${secret}` }, 401)]);
    const client = createClient({ fetch: mock.fetch, token: secret, baseDelayMs: 1 });

    const error = await client.listOperations().catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(ApiError);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(secret);
    expect(message).toBe("HTTP 401");
    expect(mock.calls[0]?.auth).toBe(`Bearer ${secret}`);
  });

  test("redactSecrets masks bearer tokens and secret assignments", () => {
    const redacted = redactSecrets("failed with Bearer abc123.def and token=zzz999");
    expect(redacted).not.toContain("abc123.def");
    expect(redacted).not.toContain("zzz999");
    expect(redacted).toContain("[REDACTED]");
  });

  test("concurrent requests share exactly one OAuth refresh", async () => {
    let refreshes = 0;
    const countingRefresh = async (): Promise<string> => {
      refreshes += 1;
      return slowRefresh();
    };
    const mock = makeFetch([jsonResponse({ value: [] }), jsonResponse({ value: [] }), jsonResponse({ value: [] })]);
    const client = new BatchAIClient({ fetch: mock.fetch, refreshToken: countingRefresh });

    await Promise.all([client.listOperations(), client.listOperations(), client.listOperations()]);

    expect(refreshes).toBe(1);
    for (const call of mock.calls) {
      expect(call.auth).toBe("Bearer fresh-token-value");
    }
  });

  test("a rejected refresh surfaces a redacted error and never leaks the token", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new BatchAIClient({
      fetch: mock.fetch,
      refreshToken: async () => {
        throw new Error("refresh failed for Bearer leaked-token-value");
      },
    });

    const error = await client.listOperations().catch((thrown: unknown) => thrown);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("leaked-token-value");
    expect(mock.calls.length).toBe(0);
  });
});
