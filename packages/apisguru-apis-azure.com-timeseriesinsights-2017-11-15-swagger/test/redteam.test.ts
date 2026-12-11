import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { ENVIRONMENT, ENV_NAME, RESOURCE_GROUP, SUB_ID } from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME } as const;
const ENV_COLLECTION = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments";

describe("red team: SSRF and origin override", () => {
  test("refuses credential-bearing base URLs and keeps the configured origin", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/providers/x")
    ).toThrow("must not embed credentials");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/providers/x")).toThrow(
      "Unsupported protocol"
    );

    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const spoofed = client.buildUrl(ENV_COLLECTION, {
      subscriptionId: SUB_ID,
      resourceGroupName: "evil.test@attacker.example",
    });
    expect(spoofed.origin).toBe("https://management.azure.com");
    expect(spoofed.pathname).toContain("evil.test%40attacker.example");

    const absolute = client.buildUrl("//attacker.example/collect", {});
    expect(absolute.origin).toBe("https://management.azure.com");

    expect(() =>
      client.buildUrl(ENV_COLLECTION, { subscriptionId: SUB_ID, resourceGroupName: "https://attacker.example" })
    ).toThrow("Unsafe path parameter");
  });
});

describe("red team: path traversal", () => {
  test("refuses dot-dot, encoded slashes, encoded dot-dot, backslashes and control characters", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const attacks = [
      "../other",
      "..%2fother",
      "%2e%2e/other",
      "%2e%2e%2fother",
      "a\\b",
      "%2e%2e%5cother",
      "a\u0000b",
      "%2f",
      "%5c",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: attack })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("a traversal attempt never reaches the network layer", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(
      client.environmentsGet({ resourceGroupName: "../../secrets", environmentName: ENV_NAME })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("request bodies carrying __proto__ or constructor.prototype are refused", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const viaProto = JSON.parse(
      '{"location":"westus","sku":{"name":"S1","capacity":1},"properties":{"dataRetentionTime":"P31D"},"__proto__":{"polluted":"yes"}}'
    ) as unknown as Parameters<typeof client.environmentsCreateOrUpdate>[1];
    await expect(client.environmentsCreateOrUpdate(ENV_PARAMS, viaProto)).rejects.toThrow("Unsafe object key rejected");

    const viaConstructor = JSON.parse(
      '{"location":"westus","sku":{"name":"S1","capacity":1},"properties":{"dataRetentionTime":"P31D"},"constructor":{"prototype":{"polluted":"yes"}}}'
    ) as unknown as Parameters<typeof client.environmentsCreateOrUpdate>[1];
    await expect(client.environmentsCreateOrUpdate(ENV_PARAMS, viaConstructor)).rejects.toThrow(
      "Unsafe object key rejected"
    );

    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool input carrying a polluting key is refused before the handler runs", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const polluted = JSON.parse(
      `{"subscriptionId":"${SUB_ID}","resourceGroupName":"${RESOURCE_GROUP}","environmentName":"${ENV_NAME}","__proto__":{"polluted":"yes"}}`
    ) as unknown;
    const result = await server.callTool("environments_get", polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: header and query injection", () => {
  test("CRLF in header values, header names, bearer tokens and query values is refused", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const badValue = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      headers: { "X-Trace": "ok\r\nX-Injected: yes" },
    });
    await expect(badValue.operationsList()).rejects.toThrow("Invalid CRLF sequence");

    const badName = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      headers: { "X-Bad\r\nInjected": "yes" },
    });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");

    const badToken = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      maxRetries: 0,
      accessToken: "abc\r\nX-Injected: yes",
    });
    await expect(badToken.operationsList()).rejects.toThrow("Invalid CRLF sequence");

    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() =>
      client.buildUrl("/providers/Microsoft.TimeSeriesInsights/operations", {}, { $expand: "status\r\nX: y" })
    ).toThrow("Invalid CRLF sequence");
  });
});

describe("red team: resource exhaustion", () => {
  test("oversized MCP input is refused", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ENVIRONMENT)).fetch }));
    const result = await server.callTool("environments_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: "a".repeat(1_100_000),
      environmentName: ENV_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Input too large");
  });

  test("deeply nested MCP input is refused", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ENVIRONMENT)).fetch }));
    let deep: unknown = { leaf: true };
    for (let level = 0; level < 64; level += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("environments_get", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Input nesting too deep");
  });

  test("bounded Zod schemas reject pathological long strings quickly", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "environments_get");
    if (!tool) {
      throw new Error("environments_get tool missing");
    }
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({
      subscriptionId: SUB_ID,
      resourceGroupName: `${"a".repeat(200_000)}.${"(".repeat(10_000)}`,
      environmentName: ENV_NAME,
    });
    const elapsed = performance.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe("red team: token handling", () => {
  test("the bearer token never appears in SDK or MCP error text", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() =>
      json({ error: { code: "Unauthorized", message: `token ${secret} rejected` } }, 401)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: secret, maxRetries: 0 });
    const error = await client.environmentsGet(ENV_PARAMS).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect(String(error instanceof Error ? error.message : "")).not.toContain(secret);

    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${secret}`);
    };
    const server = createMcpServer(
      new OrchidClient({ fetch: failing, subscriptionId: SUB_ID, accessToken: secret, maxRetries: 0 })
    );
    const result = await server.callTool("environments_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENV_NAME,
    });
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text).not.toContain(secret);
    expect(text).toContain("[redacted]");
  });

  test("concurrent requests share one OAuth refresh and rotate only after invalidation", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        const issued = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.environmentsGet(ENV_PARAMS),
      client.environmentsGet(ENV_PARAMS),
      client.environmentsGet(ENV_PARAMS),
    ]);
    expect(refreshes).toBe(1);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-1",
    ]);
    client.invalidateToken();
    await client.environmentsGet(ENV_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[3]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});
