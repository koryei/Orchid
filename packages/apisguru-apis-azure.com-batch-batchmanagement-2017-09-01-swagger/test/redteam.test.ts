import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  type BatchAccountCreateParameters,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg", accountName: "sampleacct" };
const TOKEN = "SECRET_BEARER_TOKEN_VALUE";

async function failure(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => null,
    (err: unknown) => err
  );
  expect(error).toBeInstanceOf(Error);
  return error instanceof Error ? error.message : "";
}

function nested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let index = 0; index < depth; index += 1) {
    value = { child: value };
  }
  return value;
}

describe("SSRF and origin override", () => {
  test("rejects absolute URLs smuggled through path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    for (const hostile of ["https://evil.example/steal", "//evil.example", "user@evil.example"]) {
      const message = await failure(client.batchAccountGet({ ...SCOPE, accountName: hostile }));
      expect(message).toContain("Unsafe path parameter");
    }
    expect(calls).toHaveLength(0);
  });

  test("rejects protocol-relative and backslash paths in buildUrl", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.example/token")).toThrow("Unsafe path");
    expect(() => client.buildUrl("/\\\\evil.example/token")).toThrow("Unsafe path");
    expect(() => client.buildUrl("/https://evil.example")).toThrow("Unsafe path");
    expect(client.buildUrl("/providers/Microsoft.Batch/operations").origin).toBe(
      "https://management.azure.com"
    );
  });
});

describe("path traversal", () => {
  test("blocks dot-dot, encoded and double-encoded traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    for (const hostile of ["../pools", "..%2fpools", "%2e%2e%2f", "%252e%252e%252f", "..\\pools"]) {
      const message = await failure(client.poolGet({ ...SCOPE, poolName: hostile }));
      expect(message).toContain("Unsafe path parameter");
    }
    expect(calls).toHaveLength(0);
  });

  test("blocks control characters inside path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const message = await failure(client.batchAccountGet({ ...SCOPE, accountName: "acc\u0000ount" }));
    expect(message).toContain("Unsafe path parameter");
  });
});

describe("prototype pollution", () => {
  test("blocks __proto__ payloads and keeps Object.prototype clean", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"location":"japaneast"}') as unknown as
      BatchAccountCreateParameters;
    const message = await failure(client.batchAccountCreate(SCOPE, hostile));
    expect(message).toContain("Prototype pollution attempt blocked");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("blocks constructor.prototype payloads", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const hostile = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown as JsonObject;
    const message = await failure(
      client.batchAccountUpdate(SCOPE, hostile as unknown as { tags?: Record<string, string> })
    );
    expect(message).toContain("Prototype pollution attempt blocked");
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF in the bearer token before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1", maxRetries: 0 });
    const message = await failure(client.operationsList());
    expect(message).toContain("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects control characters in query values", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/providers/Microsoft.Batch/operations", { "$filter": "a\r\nX-Injected: 1" })
    ).toThrow("Invalid control character");
  });
});

describe("resource exhaustion", () => {
  test("rejects oversized path parameters and api-version", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    expect(await failure(client.batchAccountGet({ ...SCOPE, accountName: "a".repeat(600) }))).toContain(
      "Path parameter too long"
    );
    expect(await failure(client.operationsList({ apiVersion: "1".repeat(100) }))).toContain(
      "api-version too long"
    );
  });

  test("rejects deeply nested bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const body = { location: "japaneast", properties: nested(100) as unknown as JsonObject };
    expect(await failure(client.batchAccountCreate(SCOPE, body))).toContain("Payload nesting too deep");
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized query values and payload node counts", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    expect(await failure(client.poolListByBatchAccount({ ...SCOPE, select: "a".repeat(3000) }))).toContain(
      "Query parameter too long"
    );
    const body = {
      location: "japaneast",
      properties: { items: Array.from({ length: 25_000 }, () => 1) } as unknown as JsonObject,
    };
    expect(await failure(client.batchAccountCreate(SCOPE, body))).toContain("Payload too large");
  });
});

describe("credential leakage and refresh races", () => {
  test("redacts the bearer token from transport errors", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error(`upstream rejected ${TOKEN}`);
    });
    const client = new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const message = await failure(client.operationsList());
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[redacted]");
  });

  test("redacts the bearer token from ApiError messages", async () => {
    const { fetch } = mockFetch(() => json({ error: TOKEN }, 401));
    const client = new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 });
    const message = await failure(client.operationsList());
    expect(message).toContain("HTTP 401");
    expect(message).not.toContain(TOKEN);
  });

  test("refreshes the token exactly once under concurrent calls", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      accessToken: "stale-token",
      refreshSkewMs: 0,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return { accessToken: "fresh-token", expiresInMs: 60_000 };
      },
    });
    await Promise.all([client.operationsList(), client.operationsList(), client.operationsList()]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer fresh-token")).toBe(true);
  });

  test("MCP tools refuse hostile payloads and never leak the token", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new Error(`gateway said ${TOKEN}`);
    });
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: TOKEN, maxRetries: 0 }));
    const pollutedPayload = { properties: { inner: JSON.parse('{"__proto__":{"polluted":true}}') as unknown } };
    const polluted = await server.callTool("batch_account_create", {
      ...SCOPE,
      location: "japaneast",
      body: pollutedPayload,
    });
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("Prototype pollution attempt blocked");
    const deep = await server.callTool("batch_account_create", {
      ...SCOPE,
      location: "japaneast",
      body: { properties: nested(100) },
    });
    expect(deep.isError).toBe(true);
    expect(deep.content[0]?.text).toContain("Payload nesting too deep");
    const leaked = await server.callTool("operations_list", {});
    expect(leaked.isError).toBe(true);
    expect(leaked.content[0]?.text).not.toContain(TOKEN);
    expect(calls).toHaveLength(1);
  });
});
