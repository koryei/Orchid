import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GraphQueryClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GraphQueryResource,
  type GraphQueryUpdateParameters,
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

const SUBSCRIPTION = "024e2271-06fa-46b6-9079-f1ed3c7b070e";
const RESOURCE_GROUP = "my-resource-group";
const RESOURCE_NAME = "MyDockerVMs";
const QUERY_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ResourceGraph/queries`;
const QUERY_ITEM_PATH = `${QUERY_PATH}/${RESOURCE_NAME}`;

const sampleQuery: GraphQueryResource = {
  eTag: "5d64408e-4ca3-41f7-b725-6914f3012afa",
  id: QUERY_ITEM_PATH,
  name: RESOURCE_NAME,
  properties: {
    description: "Docker VMs in PROD",
    query: "where isnotnull(tags['Prod'])",
    resultKind: "basic",
    timeModified: "2019-03-12T13:51:13-07:00",
  },
  tags: {},
  type: "Microsoft.ResourceGraph/queries",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries/{resourceName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries/{resourceName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries/{resourceName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceGraph/queries/{resourceName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("GraphQueryClient", () => {
  test("listGraphQueries targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleQuery], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new GraphQueryClient({ fetch, token: "secret-token" });
    const result = await client.listGraphQueries(SUBSCRIPTION, RESOURCE_GROUP);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(QUERY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getGraphQuery resolves the resource path and returns the query", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleQuery));
    const client = createClient({ fetch });
    const result = await client.getGraphQuery(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME);
    expect(result).toEqual(sampleQuery);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(QUERY_ITEM_PATH);
  });

  test("createOrUpdateGraphQuery sends a JSON body and returns the created query", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleQuery, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateGraphQuery(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, sampleQuery);
    expect(result).toEqual(sampleQuery);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleQuery);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(QUERY_ITEM_PATH);
  });

  test("updateGraphQuery patches with update parameters and deleteGraphQuery resolves undefined", async () => {
    const update: GraphQueryUpdateParameters = {
      eTag: "etag",
      properties: { description: "Modified description" },
      tags: { env: "prod" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleQuery) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    await expect(
      client.updateGraphQuery(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME, update)
    ).resolves.toEqual(sampleQuery);
    await expect(client.deleteGraphQuery(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(update);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(QUERY_ITEM_PATH);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleQuery)
    );
    const client = new GraphQueryClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGraphQuery(SUBSCRIPTION, RESOURCE_GROUP, RESOURCE_NAME)).resolves.toEqual(sampleQuery);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new GraphQueryClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listGraphQueries(SUBSCRIPTION, RESOURCE_GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new GraphQueryClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getGraphQuery(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new GraphQueryClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listGraphQueries(SUBSCRIPTION, RESOURCE_GROUP)).rejects.toThrow(
      "Malformed JSON response"
    );

    const crlf = new GraphQueryClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.listGraphQueries(SUBSCRIPTION, RESOURCE_GROUP)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    expect(() => new GraphQueryClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("graph_query_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleQuery] }));
    const tools = createMcpTools(new GraphQueryClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "graph_query_list");
    if (!tool) {
      throw new Error("graph_query_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [sampleQuery] }));
  });

  test("graph_query_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new GraphQueryClient({ fetch }));
    const invalid = await server.callTool("graph_query_get", { subscriptionId: "", resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("graph_query_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("graph_query_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleQuery, 201));
    const server = createMcpServer(new GraphQueryClient({ fetch }));
    const result = await server.callTool("graph_query_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: RESOURCE_NAME,
      body: sampleQuery,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleQuery);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
