import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ElasticPoolClient,
  SDK_ENDPOINTS,
  createClient,
  type ElasticPool,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "sqlcrudtest-2369";
const SERVER = "sqlcrudtest-8069";
const POOL = "sqlcrudtest-8102";
const POOL_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/elasticPools`;
const SPEC_POOL_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools";

const samplePool: ElasticPool = {
  id: `${POOL_PATH}/${POOL}`,
  name: POOL,
  type: "Microsoft.Sql/servers/elasticPools",
  location: "Japan East",
  properties: { dtu: 50, edition: "Basic", storageMB: 5000, databaseDtuMax: 5, databaseDtuMin: 0 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SPEC_POOL_PATH}`,
      `DELETE ${SPEC_POOL_PATH}/{elasticPoolName}`,
      `GET ${SPEC_POOL_PATH}/{elasticPoolName}`,
      `PATCH ${SPEC_POOL_PATH}/{elasticPoolName}`,
      `PUT ${SPEC_POOL_PATH}/{elasticPoolName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ElasticPoolClient", () => {
  test("listElasticPools targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [samplePool] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ElasticPoolClient({ fetch, token: "secret-token" });
    const result = await client.listElasticPools(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(POOL_PATH);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getElasticPool encodes the pool name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePool));
    const client = createClient({ fetch });
    const result = await client.getElasticPool(SUBSCRIPTION, RESOURCE_GROUP, SERVER, POOL);
    expect(result).toEqual(samplePool);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(`${POOL_PATH}/${POOL}`);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("createOrUpdateElasticPool sends a JSON body over PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePool, 201));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateElasticPool(SUBSCRIPTION, RESOURCE_GROUP, SERVER, POOL, samplePool);
    expect(created).toEqual(samplePool);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePool);
  });

  test("updateElasticPool patches only the supplied properties", async () => {
    const patched: ElasticPool = { ...samplePool, properties: { dtu: 100 } };
    const { fetch, calls } = mockFetch(() => json(patched));
    const client = createClient({ fetch });
    const result = await client.updateElasticPool(SUBSCRIPTION, RESOURCE_GROUP, SERVER, POOL, {
      properties: { dtu: 100 },
    });
    expect(result).toEqual(patched);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { dtu: 100 } });
  });

  test("deleteElasticPool resolves on 204 and surfaces long-running headers on 202", async () => {
    const accepted = mockFetch(() =>
      new Response("", {
        status: 202,
        headers: { Location: "https://management.azure.com/operations/1", "Retry-After": "30" },
      })
    );
    const client = createClient({ fetch: accepted.fetch });
    const ticket = await client.deleteElasticPool(SUBSCRIPTION, RESOURCE_GROUP, SERVER, POOL);
    expect(ticket.status).toBe(202);
    expect(ticket.retryAfter).toBe("30");
    expect(ticket.location).toBe("https://management.azure.com/operations/1");
    expect(accepted.calls[0]?.method).toBe("DELETE");

    const noContent = mockFetch(() => new Response(null, { status: 204 }));
    const second = createClient({ fetch: noContent.fetch });
    const empty = await second.deleteElasticPool(SUBSCRIPTION, RESOURCE_GROUP, SERVER, POOL);
    expect(empty.status).toBe(204);
    expect(empty.location).toBeUndefined();
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ElasticPoolClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listElasticPools(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ElasticPoolClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listElasticPools(SUBSCRIPTION, RESOURCE_GROUP, SERVER)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getElasticPool(SUBSCRIPTION, RESOURCE_GROUP, SERVER, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listElasticPools(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).rejects.toThrow(
      "Malformed JSON response"
    );

    const injection = createClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(injection.listElasticPools(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("elastic_pools_list_by_server handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [samplePool] }));
    const tools = createMcpTools(new ElasticPoolClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "elastic_pools_list_by_server");
    if (!tool) {
      throw new Error("elastic_pools_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [samplePool] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POOL_PATH);
  });

  test("elastic_pools_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ElasticPoolClient({ fetch }));
    const key = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      elasticPoolName: POOL,
    };
    const invalid = await server.callTool("elastic_pools_get", { ...key, elasticPoolName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("elastic_pools_get", key);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("elastic_pools_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePool, 200));
    const server = createMcpServer(new ElasticPoolClient({ fetch }));
    const result = await server.callTool("elastic_pools_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      elasticPoolName: POOL,
      body: samplePool,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePool);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
