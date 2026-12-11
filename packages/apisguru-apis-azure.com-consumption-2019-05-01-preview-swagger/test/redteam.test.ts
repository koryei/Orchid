import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike, type PathValue } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const SCOPE = `subscriptions/${SUB_ID}`;
const SECRET = "super-secret-bearer-token-1234567890";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined) => Response = () => json({ value: [] })
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("rejects a non-http base URL before any request is issued", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(client.operationsList()).rejects.toThrow("Unsupported protocol");
    expect(calls).toHaveLength(0);
  });

  test("rejects base URL credentials used to spoof the origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com@evil.example" });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "URL credentials are not allowed"
    );
  });

  test("rejects an origin-override attempt embedded in a scope path", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/{scope}/providers/Microsoft.Consumption/tags", { scope: "@evil.example/sub" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("keeps every resolved URL on the pinned management.azure.com origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const url = client.buildUrl("/{scope}/providers/Microsoft.Consumption/budgets", { scope: SCOPE });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  const hostile: readonly string[] = [
    "../other",
    "..%2fother",
    "%2e%2e%2fother",
    "%252e%252e%252fother",
    "a/../../b",
    "a%5c..%5cb",
  ];

  test("rejects every encoded traversal variant in a path parameter", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    for (const value of hostile) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: value })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("rejects encoded slashes in a non-scope path parameter", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a%2Fb" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects NUL and CRLF inside a path parameter", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a\u0000b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a\r\nb" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects an oversized path parameter", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a".repeat(5000) })).toThrow(
      "Path parameter too long"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects a __proto__ query key", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const query = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as Record<string, PathValue>;
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations", {}, query)).toThrow(
      "Unsafe query parameter name"
    );
  });

  test("rejects a __proto__ key in an operation parameter bag", () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = JSON.parse(`{"subscriptionId":"${SUB_ID}","__proto__":{"polluted":true}}`) as unknown as {
      subscriptionId: string;
    };
    expect(() => client.forecastsList(params)).toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("rejects constructor.prototype nesting in a request body", () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown as {
      properties: Record<string, unknown>;
    };
    expect(() => client.budgetsCreateOrUpdate({ scope: SCOPE, budgetName: "b" }, body)).toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in a custom header value", async () => {
    const { fetch } = recordingFetch();
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nSet-Cookie: evil=1" }, maxRetries: 0 });
    await expect(client.tagsGet({ scope: SCOPE })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects CRLF smuggled through a query parameter", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations", {}, { filter: "a\r\nX: 1" })).toThrow(
      "Unsafe query parameter"
    );
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deeply nested MCP input without a stack overflow", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    let nested: unknown = "leaf";
    for (let index = 0; index < 64; index += 1) {
      nested = { child: nested };
    }
    const result = await server.callTool("operations_list", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
  });

  test("rejects an oversized MCP string argument quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch }));
    const started = performance.now();
    const result = await server.callTool("tags_get", { scope: `/${"a".repeat(200_000)}` });
    expect(result.isError).toBe(true);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  test("rejects a prototype-polluting MCP tool input", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const input = JSON.parse(`{"scope":"${SCOPE}","__proto__":{"polluted":true}}`) as unknown;
    const result = await server.callTool("tags_get", input);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unsafe key");
    expect(calls).toHaveLength(0);
  });

  test("every MCP tool schema exposes safeParse and refuses hostile input", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse(JSON.parse('{"__proto__":{"x":1}}')).success).toBe(false);
    }
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never echoes the bearer token in an HTTP error message", async () => {
    const { fetch } = recordingFetch(() => json({ error: { message: `bad token ${SECRET}` } }, 401));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.tagsGet({ scope: SCOPE }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
    }
  });

  test("never echoes the bearer token in a transport error message", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket closed while sending Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
    }
  });

  test("collapses a concurrent refresh race into exactly one token request", async () => {
    const { fetch, calls } = recordingFetch();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.tagsGet({ scope: SCOPE }),
      client.operationsList(),
      client.budgetsList({ scope: SCOPE }),
      client.marketplacesList({ scope: SCOPE }),
    ]);
    expect(refreshes).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});
