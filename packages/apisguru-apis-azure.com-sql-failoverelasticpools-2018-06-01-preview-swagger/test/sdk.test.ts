import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "group1";
const SERVER_NAME = "testServer";
const POOL_NAME = "testElasticPool";
const FAILOVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/elasticPools/${POOL_NAME}/failover`;

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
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
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

const POOL_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
  elasticPoolName: POOL_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers the failover operation of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toEqual([
      {
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/failover",
        operationId: "ElasticPools_Failover",
      },
    ]);
  });
});

describe("OrchidClient", () => {
  test("failoverElasticPool posts to the failover path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.failoverElasticPool(POOL_PARAMS);
    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(FAILOVER_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("failoverElasticPool reports the long-running operation descriptor on 202", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { Location: "https://management.azure.com/operations/op-1", "Retry-After": "7" },
        })
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const accepted = await client.failoverElasticPool(POOL_PARAMS);
    expect(accepted?.status).toBe(202);
    expect(accepted?.location).toBe("https://management.azure.com/operations/op-1");
    expect(accepted?.retryAfter).toBe("7");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 429, headers: { "Retry-After": "0" } }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.failoverElasticPool(POOL_PARAMS)).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the response body once retries are exhausted", async () => {
    const body = { code: "ElasticPoolFailoverThrottled" };
    const { fetch, calls } = mockFetch(() => new Response(JSON.stringify(body), { status: 503 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.failoverElasticPool(POOL_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 409 client errors", async () => {
    const { fetch, calls } = mockFetch(() => new Response("busy", { status: 409 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.failoverElasticPool(POOL_PARAMS)).rejects.toThrow("HTTP 409");
    expect(calls).toHaveLength(1);
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const fileClient = new OrchidClient({ baseUrl: "file:///etc/passwd", subscriptionId: SUB_ID });
    expect(() => fileClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.failoverElasticPool(POOL_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.failoverElasticPool(POOL_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.failoverElasticPool(POOL_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("elastic_pools_failover handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "elastic_pools_failover");
    if (!tool) {
      throw new Error("elastic_pools_failover tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      elasticPoolName: POOL_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.url.pathname).toBe(FAILOVER_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => new Response(JSON.stringify({ code: "NotFound" }), { status: 404 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 }));
    const invalid = await server.callTool("elastic_pools_failover", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      elasticPoolName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("elastic_pools_failover", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      elasticPoolName: POOL_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => new Response(null)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
