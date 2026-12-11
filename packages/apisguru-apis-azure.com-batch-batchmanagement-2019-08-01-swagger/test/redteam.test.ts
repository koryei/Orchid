import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  TokenManager,
  type FetchLike,
  type Pool,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  assertSafeJsonValue,
  encodePathSegment,
  redactSecrets,
  safeJsonParse,
  sanitizeHeaderValue,
  serializeJsonBody,
} from "../src/security";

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

const POOL: Pool = {
  etag: 'W/"0x8D4EDFEBFADF4AB"',
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/pools/testpool",
  name: "testpool",
  properties: { allocationState: "Steady", provisioningState: "Succeeded", vmSize: "STANDARD_D4" },
  type: "Microsoft.Batch/batchAccounts/pools",
};

const ACCOUNT_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" };

describe("redteam: SSRF and origin override", () => {
  test("an absolute path parameter cannot retarget the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch });
    await expect(
      client.poolGet({ ...ACCOUNT_PARAMS, poolName: "http://evil.example/steal" })
    ).rejects.toThrow("Absolute URI blocked");
    expect(calls).toHaveLength(0);
  });

  test("a protocol-relative path parameter is neutralised by segment encoding", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch });
    await client.poolGet({ ...ACCOUNT_PARAMS, poolName: "//evil.example/x" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toContain("%2F%2Fevil.example");
  });

  test("a base URL with embedded credentials is rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "must not embed credentials"
    );
  });

  test("a base URL carrying a query or fragment is rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com?next=evil" })).toThrow(
      "must not contain a query or fragment"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com#frag" })).toThrow(
      "must not contain a query or fragment"
    );
  });

  test("buildUrl refuses non-network protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://files.example" });
    expect(() => client.buildUrl("/providers/Microsoft.Batch/operations")).toThrow("Unsupported protocol");
  });

  test("query parameters cannot smuggle CRLF or control characters", () => {
    const client = new OrchidClient({});
    expect(() => client.buildUrl("/x", { "$filter": "a\r\nHost: evil.example" })).toThrow(
      "Invalid control character in query parameter value"
    );
  });
});

describe("redteam: path traversal in path parameters", () => {
  const payloads = ["../secret", "..", "%2e%2e%2fsecret", "a/../../b", "..\\windows", "%00null"];

  for (const payload of payloads) {
    test(`rejects traversal payload ${JSON.stringify(payload)}`, () => {
      expect(() => encodePathSegment(payload, "poolName")).toThrow("Path traversal blocked");
    });
  }

  test("an encoded slash cannot add path segments", () => {
    expect(() => encodePathSegment("a%2Fb", "poolName")).toThrow("Path traversal blocked");
    expect(encodePathSegment("a b", "poolName")).toBe("a%20b");
  });

  test("the MCP pool_get tool rejects traversal before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("pool_get", { ...ACCOUNT_PARAMS, poolName: "../../subscriptions" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });

  test("the SDK refuses traversal in the account segment", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch });
    await expect(client.batchAccountGet({ ...ACCOUNT_PARAMS, accountName: "..%2F..%2Fother" })).rejects.toThrow(
      "Path traversal blocked"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("a __proto__ request body key is rejected before serialization", () => {
    const hostile = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}');
    expect(() => serializeJsonBody(hostile)).toThrow("Prototype pollution blocked");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are rejected", () => {
    const hostile = JSON.parse('{"constructor":{"prototype":{"isAdmin":true}}}');
    expect(() => assertSafeJsonValue(hostile)).toThrow("Prototype pollution blocked");
  });

  test("a response body cannot pollute Object.prototype", async () => {
    const { fetch } = mockFetch(() => json(JSON.parse('{"value":[],"__proto__":{"injected":"yes"}}')));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(({} as Record<string, unknown>).injected).toBeUndefined();
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(safeJsonParse('{"__proto__":{"x":1}}')).toEqual({});
  });

  test("objects with a custom prototype are rejected", () => {
    const custom = Object.create({ inherited: true }) as Record<string, unknown>;
    custom.own = 1;
    expect(() => assertSafeJsonValue(custom)).toThrow("custom prototype");
  });

  test("the MCP schema rejects a prototype-polluting body", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("pool_create", {
      ...ACCOUNT_PARAMS,
      poolName: "testpool",
      body: JSON.parse('{"properties":{"__proto__":{"admin":true}}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Prototype pollution blocked");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("custom header names are validated against the RFC 7230 token grammar", () => {
    expect(() => new OrchidClient({ headers: { "X-Evil\r\nHost": "a" } })).toThrow("Invalid header name");
    expect(() => new OrchidClient({ headers: { "X Good": "a" } })).toThrow("Invalid header name");
  });

  test("custom header values cannot inject a second header", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "ok\r\nX-Evil: 1" } })).toThrow(
      "Invalid CRLF sequence"
    );
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0007b")).toThrow("Invalid control character");
  });

  test("If-Match entity headers are sanitized", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch });
    await expect(
      client.poolUpdate({ ...ACCOUNT_PARAMS, poolName: "testpool", ifMatch: "*\r\nX-Evil: 1", body: {} })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("a token containing CRLF is refused by the token manager", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("the MCP schema rejects CRLF in path and entity parameters", () => {
    const poolGet = MCP_TOOLS.find((entry) => entry.name === "pool_get");
    const poolUpdate = MCP_TOOLS.find((entry) => entry.name === "pool_update");
    if (!poolGet || !poolUpdate) {
      throw new Error("expected pool tools");
    }
    expect(poolGet.inputSchema.safeParse({ ...ACCOUNT_PARAMS, poolName: "p\r\nX: 1" }).success).toBe(false);
    expect(
      poolUpdate.inputSchema.safeParse({
        ...ACCOUNT_PARAMS,
        poolName: "p",
        ifMatch: "a\nb",
        body: {},
      }).success
    ).toBe(false);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("a deeply nested JSON object is rejected in bounded time", () => {
    let nested: Record<string, unknown> = { leaf: true };
    for (let index = 0; index < MAX_JSON_DEPTH + 20; index += 1) {
      nested = { child: nested };
    }
    const started = Date.now();
    expect(() => assertSafeJsonValue(nested)).toThrow("Payload nesting too deep");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("an oversized array is rejected", () => {
    expect(() => assertSafeJsonValue({ items: new Array(5_000).fill(1) })).toThrow("Payload array too large");
  });

  test("a pathological string is validated in linear time", () => {
    const hostile = `${"a".repeat(200_000)}${"!".repeat(200_000)}`;
    const started = Date.now();
    expect(() => sanitizeHeaderValue(hostile)).toThrow("Header value too long");
    expect(() => encodePathSegment(hostile, "poolName")).not.toThrow();
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("oversized response bodies are rejected without unbounded buffering", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response("{}", {
          status: 200,
          headers: { "Content-Length": String(64 * 1024 * 1024) },
        })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("maximum accepted size");
  });

  test("every MCP schema rejects oversized strings quickly", () => {
    const huge = "x".repeat(2_000_000);
    const started = Date.now();
    for (const entry of MCP_TOOLS) {
      expect(
        entry.inputSchema.safeParse({ ...ACCOUNT_PARAMS, poolName: huge, subscriptionId: huge }).success
      ).toBe(false);
    }
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages redact bearer credentials", async () => {
    const { fetch } = mockFetch(
      () => json({ error: { message: "rejected token Bearer sk-live-SECRET-123456" } }, 400)
    );
    const client = new OrchidClient({ fetch, accessToken: "sk-live-SECRET-123456", maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes("sk-live-SECRET-123456")).toBe(false);
    }
  });

  test("a raw text error body is redacted before it is attached", async () => {
    const { fetch } = mockFetch(
      () => new Response("upstream said: Authorization: Bearer sk-live-SECRET-9", { status: 502 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    const body = error instanceof Error ? String((error as { body?: unknown }).body) : "";
    expect(body.includes("sk-live-SECRET-9")).toBe(false);
    expect(body).toContain("[REDACTED]");
  });

  test("redactSecrets scrubs JWTs, passwords and SAS signatures", () => {
    const text = "jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl password=hunter2 sig=abc123";
    const redacted = redactSecrets(text);
    expect(redacted.includes("hunter2")).toBe(false);
    expect(redacted.includes("c2lnbmF0dXJl")).toBe(false);
    expect(redacted.includes("abc123")).toBe(false);
  });

  test("MCP error results never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token Bearer sk-live-SECRET-7" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: "sk-live-SECRET-7", maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("sk-live-SECRET-7")).toBe(false);
  });

  test("a stale rejected refresh cannot release a newer in-flight refresh", async () => {
    const resolvers: ((value: string) => void)[] = [];
    let calls = 0;
    const manager = new TokenManager(undefined, () => {
      calls += 1;
      return new Promise<string>((resolve) => {
        resolvers.push(resolve);
      });
    });
    const started = Date.now();
    const first = manager.get();
    expect(calls).toBe(1);
    resolvers[0]?.("token-1");
    await first;
    manager.invalidate();
    const second = manager.get();
    const third = manager.get();
    expect(calls).toBe(2);
    resolvers[1]?.("token-2");
    await expect(Promise.all([second, third])).resolves.toEqual(["token-2", "token-2"]);
    expect(manager.refreshCount).toBe(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("concurrent 401 responses trigger exactly one refresh", async () => {
    let issued = 0;
    const provider = async (): Promise<string> => {
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call <= 4 ? json({ error: { code: "ExpiredAuthenticationToken" } }, 401) : json(POOL)
    );
    const client = new OrchidClient({ fetch, getAccessToken: provider, maxRetries: 0 });
    await Promise.all(
      Array.from({ length: 4 }, () =>
        client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" }).catch(() => undefined)
      )
    );
    expect(calls).toHaveLength(4);
    expect(client.tokens.refreshCount).toBe(1);
    expect(issued).toBe(1);
  });
});
