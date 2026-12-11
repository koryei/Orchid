import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  UnsafeInputError,
  assertNoPrototypePollution,
  encodeSegment,
  redactSecrets,
  sanitizeHeader,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const REGISTRY = "myRegistry";
const scope = { subscriptionId: SUB, resourceGroupName: RG, registryName: REGISTRY };

describe("redteam: SSRF and origin override", () => {
  test("rejects backslash origin escape and credential-bearing URLs", () => {
    const fetch = mockFetch(() => json({})).fetch;
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    expect(() => client.buildUrl("/\\evil.test/subscriptions/x")).toThrow();
    expect(() => client.buildUrl("//evil.test/subscriptions/x")).toThrow();
    const credentialBase = new OrchidClient({
      baseUrl: "https://user:pass@management.azure.com",
      fetch,
      subscriptionId: SUB,
    });
    expect(() => credentialBase.buildUrl("/subscriptions/x")).toThrow("SSRF blocked");
  });

  test("rejects non-http protocols and CRLF in request paths", () => {
    const fetch = mockFetch(() => json({})).fetch;
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd", fetch })).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    expect(() => client.buildUrl("/subscriptions/x\r\nHost: evil.test")).toThrow("CRLF");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-dot, encoded traversal and encoded slashes in path parameters", async () => {
    const fetch = mockFetch(() => json({})).fetch;
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    for (const hostile of ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2fsecret", "a%2Fb", "a%5Cb", "a\\b"]) {
      expect(() => encodeSegment(hostile)).toThrow(UnsafeInputError);
    }
    await expect(client.runsGet(scope, "..%2f..%2fadmin")).rejects.toThrow("Unsafe path parameter");
    await expect(client.tasksDelete(scope, "tasks/../../subscriptions")).rejects.toThrow();
  });

  test("still encodes benign identifiers and neutralises raw slashes", () => {
    expect(encodeSegment("run 1&x=2")).toBe("run%201%26x%3D2");
    expect(encodeSegment("ok-name_1.2")).toBe("ok-name_1.2");
    expect(encodeSegment("a/b")).toBe("a%2Fb");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in request bodies", async () => {
    const fetch = mockFetch(() => json({})).fetch;
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const protoBody = JSON.parse('{"isArchiveEnabled":true,"__proto__":{"polluted":true}}') as {
      isArchiveEnabled: boolean;
    };
    await expect(client.runsUpdate(scope, "run1", protoBody)).rejects.toThrow("Prototype pollution");
    const ctorBody = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as { tags?: Record<string, string> };
    await expect(client.tasksUpdate(scope, "myTask", ctorBody)).rejects.toThrow("Prototype pollution");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluting keys in MCP inputs without invoking handlers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const hostile = JSON.parse(
      `{"subscriptionId":"${SUB}","resourceGroupName":"rg","registryName":"reg1","runId":"r1","__proto__":{"isAdmin":true}}`
    ) as Record<string, string>;
    const result = await server.callTool("runs_get", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution");
    expect(calls).toHaveLength(0);
    expect(() => assertNoPrototypePollution({ ok: true })).not.toThrow();
  });

  test("rejects prototype-polluted JSON responses", async () => {
    const fetch = mockFetch(() => new Response('{"__proto__":{"polluted":true}}', { status: 200 })).fetch;
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.tasksList(scope)).rejects.toThrow("Prototype pollution");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in configured header values and malformed header names", () => {
    const fetch = mockFetch(() => json({})).fetch;
    expect(() => new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow("CRLF");
    expect(() => sanitizeHeader("X Bad Name", "value")).toThrow("Invalid header name");
    expect(() => sanitizeHeader("X-Trace", "a\nb")).toThrow("CRLF");
    expect(sanitizeHeader("X-Trace", "safe-value")).toEqual(["X-Trace", "safe-value"]);
  });

  test("rejects CRLF injected bearer tokens before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => "abc\r\nX-Evil: 1",
    });
    await expect(client.tasksList(scope)).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects oversized and control-character MCP inputs quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB }));
    const started = Date.now();
    const oversized = await server.callTool("tasks_get", {
      subscriptionId: SUB,
      resourceGroupName: "rg",
      registryName: "a".repeat(200_000),
    });
    const newlines = await server.callTool("tasks_get", {
      subscriptionId: SUB,
      resourceGroupName: "rg",
      registryName: "reg\n\n\n".repeat(1000),
    });
    const evilFilter = await server.callTool("runs_list", {
      subscriptionId: SUB,
      resourceGroupName: "rg",
      registryName: REGISTRY,
      filter: `${"(".repeat(5000)}${"a".repeat(50_000)}`,
    });
    expect(oversized.isError).toBe(true);
    expect(newlines.isError).toBe(true);
    expect(evilFilter.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("rejects deeply nested MCP inputs and oversized HTTP responses", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB }));
    let nested: Record<string, unknown> = { value: true };
    for (let i = 0; i < 500; i += 1) {
      nested = { child: nested };
    }
    const deep = await server.callTool("tasks_get", {
      subscriptionId: SUB,
      resourceGroupName: "rg",
      registryName: REGISTRY,
      taskName: "myTask",
      extra: nested,
    });
    expect(deep.isError).toBe(true);
    const huge = "x".repeat(5 * 1024 * 1024);
    const client = new OrchidClient({
      fetch: mockFetch(() => new Response(huge, { status: 200 })).fetch,
      subscriptionId: SUB,
      maxRetries: 0,
    });
    await expect(client.tasksList(scope)).rejects.toThrow("Response payload too large");
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redacts secrets from error text, bodies and helpers", async () => {
    expect(redactSecrets("Bearer abc123.token token=supersecret")).not.toContain("abc123.token");
    expect(redactSecrets("password=hunter2")).not.toContain("hunter2");
    expect(redactSecrets("refresh_token: rt-999")).not.toContain("rt-999");
    const client = new OrchidClient({
      fetch: mockFetch(() => new Response("denied token=leaked-value", { status: 400 })).fetch,
      subscriptionId: SUB,
      maxRetries: 0,
    });
    const error = await client.tasksList(scope).catch((err: unknown) => err);
    expect(String(error)).toContain("HTTP 400");
    expect(JSON.stringify(error)).not.toContain("leaked-value");
  });

  test("shares a single OAuth refresh across concurrent requests", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.tasksList(scope),
      client.runsList(scope),
      client.taskRunsList(scope),
      client.tasksList(scope),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("does not cache a failed refresh and retries it for the next caller", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      subscriptionId: SUB,
      getToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "good-token";
      },
    });
    await expect(client.tasksList(scope)).rejects.toThrow("refresh failed");
    await expect(client.tasksList(scope)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});
