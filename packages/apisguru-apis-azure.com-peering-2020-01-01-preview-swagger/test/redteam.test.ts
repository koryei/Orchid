import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  sanitizeJsonValue,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const SECRET_TOKEN = "eyJhbGciOiJIUzI1NiJ9.superSecretPayloadValue.signature";

describe("redteam: SSRF and origin override", () => {
  test("rejects host-qualified and protocol-relative paths", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("//evil.example.test/steal")).toThrow("Unsafe request path");
    expect(client.buildUrl("https://evil.example.test/steal").origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("/providers/Microsoft.Peering/operations\\..\\..\\etc")).toThrow(
      "Unsafe request path"
    );
  });

  test("rejects non-http protocols and embedded base-url credentials", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://files.example.test" });
    expect(() => ftp.buildUrl("/providers/Microsoft.Peering/operations")).toThrow("Unsupported protocol");
    const fileUrl = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileUrl.buildUrl("/providers/Microsoft.Peering/operations")).toThrow();
    const withCreds = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => withCreds.buildUrl("/providers/Microsoft.Peering/operations")).toThrow(
      "Credentials must not be embedded in the base URL"
    );
  });

  test("keeps every request on the configured origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB, baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/subscriptions/x/providers/Microsoft.Peering/peerings", {
      next: "https://evil.example.test",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/x/providers/Microsoft.Peering/peerings");
    expect(url.searchParams.get("next")).toBe("https://evil.example.test");
  });
});

describe("redteam: path traversal", () => {
  const payloads = ["../secret", "..", "a/../../b", "a\\..\\b", "%2e%2e%2fadmin", "..%2fadmin", "%252e%252e%252f"];

  test("blocks raw, encoded and double-encoded traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    for (const payload of payloads) {
      await expect(client.getPeering(RG, payload)).rejects.toThrow();
      await expect(client.getPrefix(RG, "svc1", payload)).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("blocks traversal through subscription and resource group segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listPeeringsByResourceGroup("../otherRg", "..")).rejects.toThrow();
    await expect(client.listPeerAsns("sub/../other")).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("still encodes benign names with spaces, dots and unicode", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ok" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.getPeering(RG, "name.with.dots and spaces-ü");
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toContain("name.with.dots%20and%20spaces-%C3%BC");
    expect(pathname.startsWith(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Peering/peerings/`)).toBe(
      true
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJsonValue rejects __proto__, constructor and prototype keys", () => {
    const hostile = JSON.parse('{"tags":{"__proto__":{"polluted":true}}}');
    expect(() => sanitizeJsonValue(hostile)).toThrow('Forbidden payload key "__proto__"');
    expect(() => sanitizeJsonValue({ a: { constructor: { prototype: { x: 1 } } } })).toThrow(
      'Forbidden payload key "constructor"'
    );
    expect(() => sanitizeJsonValue({ prototype: {} })).toThrow('Forbidden payload key "prototype"');
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("outgoing bodies are stripped of polluting keys before serialization", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peeringName" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const body = { tags: JSON.parse('{"safe":"value","__proto__":{"polluted":true}}') };
    await client.updatePeering(RG, "peeringName", body as { tags?: Record<string, string> }).catch(() => undefined);
    for (const call of calls) {
      expect(call.body ?? "").not.toContain("__proto__");
    }
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("mcp tool input with a polluting key is rejected before reaching the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peeringName" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const hostile = JSON.parse(
      '{"resourceGroupName":"rg1","peeringName":"p1","body":{"tags":{"__proto__":{"polluted":true}}}}'
    );
    const result = await server.callTool("peerings_update", hostile);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("query parameter keys cannot pollute prototypes", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const hostileQuery = JSON.parse('{"__proto__":"x"}');
    expect(() => client.buildUrl("/providers/Microsoft.Peering/operations", hostileQuery)).toThrow(
      'Forbidden query parameter "__proto__"'
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom header values", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });

  test("rejects invalid header names", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "Bad Header\r\nName": "v" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid HTTP header name");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF and NUL inside path parameters and query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.getPeering(RG, "p1\r\nX-Evil: 1")).rejects.toThrow();
    await expect(client.getPeering(RG, "p1\u0000")).rejects.toThrow();
    expect(() =>
      client.buildUrl("/providers/Microsoft.Peering/operations", { q: "a\r\nb" })
    ).toThrow("Invalid query parameter value");
    expect(calls).toHaveLength(0);
  });

  test("a hostile token provider cannot inject headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => `${SECRET_TOKEN}\r\nX-Evil: 1`,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("mcp schemas reject oversized and deeply nested input quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB }));
    const started = Date.now();
    const oversized = await server.callTool("peerings_create_or_update", {
      resourceGroupName: RG,
      peeringName: "p1",
      body: { tags: { k: "x".repeat(50_000) } },
    });
    expect(oversized.isError).toBe(true);

    let nested: Record<string, unknown> = { value: "x" };
    for (let i = 0; i < 500; i += 1) {
      nested = { nested };
    }
    const deep = await server.callTool("peerings_create_or_update", {
      resourceGroupName: RG,
      peeringName: "p1",
      body: nested,
    });
    expect(deep.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("mcp schemas bound array and record sizes", () => {
    const tools = createMcpTools(new OrchidClient({ subscriptionId: SUB }));
    const update = tools.find((tool) => tool.name === "peerings_update");
    if (!update) {
      throw new Error("peerings_update tool missing");
    }
    const hugeTags: Record<string, string> = {};
    for (let i = 0; i < 100; i += 1) {
      hugeTags[`tag${i}`] = "v";
    }
    expect(update.inputSchema.safeParse({ resourceGroupName: RG, peeringName: "p1", body: { tags: hugeTags } }).success).toBe(
      false
    );
    expect(update.inputSchema.safeParse({ resourceGroupName: RG, peeringName: "p1", body: { tags: { a: "b" } } }).success).toBe(
      true
    );
  });

  test("oversized responses are rejected instead of buffered", async () => {
    const huge = { value: [{ name: "x".repeat(2_048) }] };
    const { fetch } = mockFetch(() => json(huge));
    const client = new OrchidClient({ fetch, maxResponseBytes: 128 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Response payload too large");
    }
  });

  test("oversized request bodies are rejected before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRequestBytes: 16 });
    await expect(
      client.createOrUpdatePeering(RG, "p1", { tags: { a: "x".repeat(500) } })
    ).rejects.toThrow("Request payload too large");
    expect(calls).toHaveLength(0);
  });

  test("excessively nested responses cannot exhaust the stack", async () => {
    let deepJson = "";
    for (let i = 0; i < 400; i += 1) {
      deepJson += '{"a":';
    }
    deepJson += "1";
    for (let i = 0; i < 400; i += 1) {
      deepJson += "}";
    }
    const { fetch } = mockFetch(() => new Response(deepJson, { status: 200 }));
    const client = new OrchidClient({ fetch, maxDepth: 8 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("nesting too deep");
    }
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redactSecrets masks bearer tokens and api keys", () => {
    const message = `Authorization: Bearer ${SECRET_TOKEN} failed; api_key=abcd1234efgh5678`;
    const redacted = redactSecrets(message);
    expect(redacted).not.toContain(SECRET_TOKEN);
    expect(redacted).not.toContain("abcd1234efgh5678");
    expect(redacted).toContain("[REDACTED]");
  });

  test("transport failures never echo the access token", async () => {
    const leakingFetch: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED with token ${SECRET_TOKEN}`);
    };
    const client = new OrchidClient({
      fetch: leakingFetch,
      maxRetries: 0,
      baseDelayMs: 1,
      getAccessToken: async () => SECRET_TOKEN,
    });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET_TOKEN);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("mcp error results are redacted and truncated", async () => {
    const leakingFetch: FetchLike = async () => {
      throw new Error(`boom token=${SECRET_TOKEN} ${"y".repeat(4_000)}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: leakingFetch, maxRetries: 0, baseDelayMs: 1 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(SECRET_TOKEN);
    expect(text.length).toBeLessThanOrEqual(512);
  });

  test("concurrent refresh storms collapse into a single flight", async () => {
    let refreshCount = 0;
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      getAccessToken: async () => {
        refreshCount += 1;
        await new Promise((resolve) => {
          setTimeout(resolve, 5);
        });
        return `token-${refreshCount}`;
      },
    });
    await Promise.all([
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
    ]);
    expect(refreshCount).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 invalidates the cached token and the next call refreshes once", async () => {
    let refreshCount = 0;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "ExpiredAuthenticationToken" } }, 401) : json({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      getAccessToken: async () => {
        refreshCount += 1;
        return `token-${refreshCount}`;
      },
    });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(refreshCount).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failed refresh is not cached as a poisoned promise", async () => {
    let attempts = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      getAccessToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });
    await expect(client.listOperations()).rejects.toThrow("Failed to acquire access token");
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});
