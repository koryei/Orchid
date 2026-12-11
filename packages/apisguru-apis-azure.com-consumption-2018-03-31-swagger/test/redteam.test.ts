import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
  OAuthTokenManager,
  SDK_ENDPOINTS,
  TokenRefreshError,
  isUnsafeKey,
  redactSecrets,
  sanitizeValue,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, inspectInput } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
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

describe("redteam: SSRF and origin override", () => {
  test("a host in a path parameter cannot retarget the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.marketplacesList({ subscriptionId: "sub-1@evil.test" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.pathname).toContain("/subscriptions/sub-1%40evil.test/");
  });

  test("an absolute URL smuggled through a path parameter stays path-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.budgetsGet({ subscriptionId: "sub-1", budgetName: "https://evil.test/steal" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.endsWith("/budgets/https%3A%2F%2Fevil.test%2Fsteal")).toBe(true);
  });

  test("the resolved base URL never carries credentials", () => {
    const client = new ConsumptionClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/providers/Microsoft.Consumption/operations");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.username).toBe("");
    expect(url.password).toBe("");
  });

  test("query values cannot inject an alternate origin or host", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.marketplacesList({ subscriptionId: "sub-1", filter: "@evil.test:443/#" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("$filter")).toBe("@evil.test:443/#");
  });

  test("non-http protocols are refused before any fetch happens", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    for (const baseUrl of ["file:///etc/passwd", "ftp://example.test", "javascript:alert(1)"]) {
      const client = new ConsumptionClient({ fetch, baseUrl });
      expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow();
    }
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are all percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    const hostile = ["../../admin", "..%2f..%2fadmin", "%2e%2e/%2e%2e/admin", "....//....//x", "..\\..\\admin"];
    for (const value of hostile) {
      await client.marketplacesList({ subscriptionId: value });
    }
    expect(calls).toHaveLength(hostile.length);
    calls.forEach((call, index) => {
      const raw = hostile[index] ?? "";
      const url = new URL(call.url);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.pathname).toBe(
        `/subscriptions/${encodeURIComponent(raw)}/providers/Microsoft.Consumption/marketplaces`
      );
      expect(url.pathname.split("/").includes("admin")).toBe(false);
    });
  });

  test("a traversal attempt in a nested budget path cannot escape the base path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ConsumptionClient({ fetch });
    await client.budgetsDelete({
      subscriptionId: "../..",
      resourceGroupName: "../..",
      budgetName: "....//....//etc/passwd",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.startsWith("/subscriptions/..%2F..")).toBe(true);
    expect(url.pathname).not.toContain("/etc/passwd");
  });

  test("control characters in a path parameter are rejected before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await expect(client.marketplacesList({ subscriptionId: "sub\u0000-1" })).rejects.toThrow(
      "Control character in path parameter"
    );
    await expect(client.marketplacesList({ subscriptionId: "sub\n-1" })).rejects.toThrow(
      "Control character in path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("oversized path parameters are refused instead of building a giant URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await expect(client.marketplacesList({ subscriptionId: "a".repeat(5000) })).rejects.toThrow(
      "Path parameter too long"
    );
    expect(calls).toHaveLength(0);
  });

  test("every declared endpoint path is a rooted provider path free of traversal", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.path.split("/").includes("..")).toBe(false);
      expect(endpoint.path.includes("\\")).toBe(false);
      expect(endpoint.path.includes("//")).toBe(false);
    }
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ keys are recognised as unsafe", () => {
    expect(isUnsafeKey("__proto__")).toBe(true);
    expect(isUnsafeKey("constructor")).toBe(true);
    expect(isUnsafeKey("prototype")).toBe(true);
    expect(isUnsafeKey("properties")).toBe(false);
  });

  test("sanitizeValue drops __proto__ and constructor.prototype payloads", () => {
    const hostile = JSON.parse(
      '{"amount": 1, "__proto__": {"polluted": "yes"}, "nested": {"constructor": {"prototype": {"polluted": "yes"}}}}'
    ) as Record<string, unknown>;
    const clean = sanitizeValue(hostile) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
    expect(JSON.stringify(clean)).not.toContain("polluted");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(clean.amount).toBe(1);
  });

  test("a PUT body carrying __proto__ never pollutes Object.prototype on the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "costTags1" }));
    const client = new ConsumptionClient({ fetch });
    const hostile = JSON.parse(
      '{"name": "costTags1", "__proto__": {"polluted": true}, "properties": {"costTags": [{"key": "A"}]}}'
    ) as Record<string, unknown>;
    await client.costTagsCreateOrUpdate({ billingAccountId: "12345", body: hostile as never });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toContain("name");
    expect(JSON.stringify(sent)).not.toContain("polluted");
  });

  test("a query parameter name that is a pollution vector is refused", () => {
    const client = new ConsumptionClient();
    expect(() =>
      client.buildUrl("/providers/Microsoft.Consumption/operations", { ["__proto__"]: "x" })
    ).toThrow("Unsafe query parameter name");
  });

  test("MCP input with __proto__ is refused before schema validation", async () => {
    const server = createMcpServer(new ConsumptionClient({ fetch: async () => json({ value: [] }) }));
    const hostile = JSON.parse('{"subscriptionId": "sub-1", "__proto__": {"polluted": true}}') as unknown;
    const result = await server.callTool("marketplaces_list", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("unsafe key: __proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("a response body with __proto__ does not pollute shared prototypes", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"value": [], "__proto__": {"polluted": true}}', { status: 200 })
    );
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const result = await client.operationsList();
    expect(result.value).toEqual([]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is rejected before fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("control characters and invalid header names are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const control = new ConsumptionClient({ fetch, headers: { "X-Trace": "a\u0001b" } });
    await expect(control.operationsList()).rejects.toThrow("Invalid control character");
    const badName = new ConsumptionClient({ fetch, headers: { "X-Bad Name": "v" } });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");
    const crlfName = new ConsumptionClient({ fetch, headers: { "X-Bad\r\nX-Evil": "v" } });
    await expect(crlfName.operationsList()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("CRLF inside an access token is scrubbed, never sent as a second header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await client.operationsList();
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
    expect(calls[0]?.headers.get("Authorization")?.includes("\r")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")?.includes("\n")).toBe(false);
  });

  test("CRLF in a refreshed OAuth token is scrubbed before it is cached", async () => {
    const manager = new OAuthTokenManager({ refresh: async () => "t\r\nX-Evil: 1" });
    const token = await manager.getToken();
    expect(token.includes("\r")).toBe(false);
    expect(token.includes("\n")).toBe(false);
    expect(await manager.getToken()).toBe(token);
  });

  test("CRLF in a query value is percent-encoded, not emitted raw", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.operationsList({ apiVersion: "2018-03-31\r\nX-Evil: 1" });
    expect(calls[0]?.url.includes("\r")).toBe(false);
    expect(calls[0]?.url.includes("\n")).toBe(false);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-03-31\r\nX-Evil: 1");
  });

  test("a token echoed in a diagnostic response header is redacted from the error message", async () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl";
    const { fetch } = mockFetch(() =>
      new Response("{}", { status: 504, headers: { "x-ms-error-occurred": jwt } })
    );
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("x-ms-error-occurred=");
      expect(error.message).not.toContain(jwt);
    }
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested MCP input is refused without blowing the stack", async () => {
    let nested: Record<string, unknown> = { value: 1 };
    for (let index = 0; index < 500; index += 1) {
      nested = { child: nested };
    }
    expect(inspectInput(nested)).toBe("input nested too deeply");
    const server = createMcpServer(new ConsumptionClient({ fetch: async () => json({ value: [] }) }));
    const result = await server.callTool("marketplaces_list", nested);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("input nested too deeply");
  });

  test("oversized MCP string input is refused in bounded time", async () => {
    const huge = "a".repeat(20_000);
    const started = performance.now();
    const server = createMcpServer(new ConsumptionClient({ fetch: async () => json({ value: [] }) }));
    const result = await server.callTool("marketplaces_list", { subscriptionId: huge });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(2_000);
  });

  test("a long adversarial filter string is validated in linear time", () => {
    const adversarial = `${"a".repeat(2_000)}${"!".repeat(500)}`;
    const tool = MCP_TOOLS.find((entry) => entry.name === "marketplaces_list");
    if (!tool) {
      throw new Error("marketplaces_list tool missing");
    }
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({ subscriptionId: "sub-1", filter: adversarial });
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(500);
    expect(parsed.success).toBe(false);
  });

  test("repeated hostile characters in an OData filter do not cause catastrophic backtracking", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    const evil = `${"a".repeat(4_000)}!`;
    const started = performance.now();
    await client.marketplacesList({ subscriptionId: "sub-1", filter: evil });
    expect(performance.now() - started).toBeLessThan(2_000);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")?.length).toBe(evil.length);
  });

  test("oversized JSON bodies are refused before parsing", async () => {
    const { fetch } = mockFetch(() => new Response(`"${"x".repeat(11 * 1024 * 1024)}"`, { status: 200 }));
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Response body too large");
    }
  });

  test("a deeply nested request body is refused instead of being serialised", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "b1" }));
    const client = new ConsumptionClient({ fetch });
    let body: Record<string, unknown> = { value: "x" };
    for (let index = 0; index < 200; index += 1) {
      body = { nested: body };
    }
    const error = await client
      .costTagsCreateOrUpdate({ billingAccountId: "1", body: body as never })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Payload nested too deeply");
    }
    expect(calls).toHaveLength(0);
  });

  test("non-finite numbers are rejected by the strict MCP budget schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "budgets_create_or_update");
    if (!tool) {
      throw new Error("budgets_create_or_update tool missing");
    }
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "sub-1",
      budgetName: "b1",
      body: {
        properties: {
          amount: Number.POSITIVE_INFINITY,
          category: "Cost",
          timeGrain: "Monthly",
          timePeriod: { startDate: "2017-10-01T00:00:00Z" },
        },
      },
    });
    expect(parsed.success).toBe(false);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("a bearer token is never echoed in an error message", async () => {
    const secret = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
    const { fetch } = mockFetch(
      () => new Response(`{"error": {"message": "invalid token ${secret}"}}`, { status: 401 })
    );
    const client = new ConsumptionClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(error.message).not.toContain("eyJ");
    }
  });

  test("redactSecrets masks JWTs, bearer headers and token query values", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
    expect(redactSecrets(`token=${jwt}`)).not.toContain(jwt);
    expect(redactSecrets("Authorization: Bearer abc123")).toContain("Bearer [redacted]");
    expect(redactSecrets("access_token=leaked&x=1")).toContain("access_token=[redacted]");
  });

  test("a refresh failure wraps the cause without leaking the underlying token", async () => {
    const manager = new OAuthTokenManager({
      refresh: async () => {
        throw new Error("refresh rejected for eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl");
      },
    });
    const error = await manager.getToken().catch((err: unknown) => err);
    expect(error instanceof TokenRefreshError).toBe(true);
    if (error instanceof TokenRefreshError) {
      expect(error.message).not.toContain("eyJ");
      expect(error.cause instanceof Error).toBe(true);
    }
  });

  test("concurrent refresh race performs exactly one refresh and shares one token", async () => {
    let refreshCalls = 0;
    const manager = new OAuthTokenManager({
      refresh: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshCalls}`;
      },
    });
    const tokens = await Promise.all(Array.from({ length: 50 }, () => manager.getToken()));
    expect(refreshCalls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("an empty refreshed token is rejected so no blank Authorization header is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const manager = new OAuthTokenManager({ refresh: async () => "" });
    const client = new ConsumptionClient({ fetch, tokenManager: manager, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof TokenRefreshError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("a stale token is not reused after a failed refresh (no cross-burst leak)", async () => {
    let attempt = 0;
    const manager = new OAuthTokenManager({
      refresh: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("transient");
        }
        return "fresh-token";
      },
      ttlMs: 1_000,
      expirySkewMs: 0,
    });
    await expect(manager.getToken()).rejects.toThrow("OAuth token refresh failed");
    expect(await manager.getToken()).toBe("fresh-token");
    expect(manager.refreshCalls).toBe(2);
  });

  test("MCP error results redact tokens returned by the transport", async () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl";
    const server = createMcpServer(
      new ConsumptionClient({
        fetch: async () => new Response(`{"error": {"message": "${jwt}"}}`, { status: 401 }),
        maxRetries: 0,
      })
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(jwt);
  });
});

describe("redteam: hostile transport responses", () => {
  test("a redirect response is surfaced as an error, never followed to another origin", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("", { status: 302, headers: { Location: "https://evil.test/steal" } })
    );
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(302);
    }
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });

  test("a non-Response transport value is rejected rather than trusted", async () => {
    const fetchImpl: FetchLike = async () => "not-a-response" as unknown as Response;
    const client = new ConsumptionClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
  });
});
