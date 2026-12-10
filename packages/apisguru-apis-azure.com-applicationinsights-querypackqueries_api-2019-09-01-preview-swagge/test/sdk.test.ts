import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const packParams = {
  subscriptionId: "86dc51d3-92ed-4d7e-947a-775ea79b4918",
  resourceGroupName: "my-resource-group",
  queryPackName: "my-querypack",
};

const queryParams = { ...packParams, queryId: "a449f8af-8e64-4b3a-9b16-5a7165ff98c4" };

const listResult = {
  value: [
    {
      id: "/subscriptions/86dc51d3/resourceGroups/my-resource-group/providers/microsoft.insights/queryPacks/my-querypack/queries/4337bb16",
      name: "4337bb16",
      properties: { body: "heartbeat | take 10", displayName: "Heartbeat_1" },
      type: "microsoft.insights/queryPacks/queries",
    },
  ],
};

const singleQuery = {
  id: "/subscriptions/86dc51d3/resourceGroups/my-resource-group/providers/microsoft.insights/queryPacks/my-querypack/queries/a449f8af",
  name: "a449f8af",
  properties: {
    body: "exceptions | take 1",
    displayName: "Exceptions",
    queryId: "a449f8af-8e64-4b3a-9b16-5a7165ff98c4",
  },
  type: "microsoft.insights/queryPacks/queries",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/search",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks/{queryPackName}/queries/{queryId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listQueries hits the queries path with paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(listResult));
    const client = new OrchidClient({ fetch, bearerToken: "token-123" });
    const result = await client.listQueries(packParams, {
      maxItemCount: 3,
      includeBody: true,
      continuationToken: "next-page",
    });
    expect(result).toEqual(listResult);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(call?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/86dc51d3-92ed-4d7e-947a-775ea79b4918/resourceGroups/my-resource-group/providers/microsoft.insights/queryPacks/my-querypack/queries"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-09-01-preview");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("includeBody")).toBe("true");
    expect(url.searchParams.get("$skipToken")).toBe("next-page");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("searchQueries posts the search properties as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(listResult));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.searchQueries(packParams, { categories: ["analytics"], labels: ["my-label"] });
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(call?.method).toBe("POST");
    expect(url.pathname.endsWith("/queries/search")).toBe(true);
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      categories: ["analytics"],
      labels: ["my-label"],
    });
  });

  test("getQuery resolves the queryId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(singleQuery));
    const client = new OrchidClient({ fetch });
    const result = await client.getQuery(queryParams);
    expect(result).toEqual(singleQuery);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/queries/${queryParams.queryId}`)).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  test("putQuery sends the query document and returns the updated resource", async () => {
    const { fetch, calls } = mockFetch(() => json(singleQuery));
    const client = new OrchidClient({ fetch });
    const body = { properties: { body: "exceptions | take 1", displayName: "Exceptions" } };
    const result = await client.putQuery(queryParams, body);
    expect(result).toEqual(singleQuery);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteQuery accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteQuery(queryParams)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(singleQuery)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getQuery(queryParams)).resolves.toEqual(singleQuery);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listQueries(packParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getQuery(queryParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQueries(packParams)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient();
    expect(() => client.getQuery({ ...queryParams, queryId: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/queries", {})).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getQuery(queryParams, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("queries_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(listResult));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "queries_list");
    if (!tool) {
      throw new Error("queries_list tool missing");
    }
    const result = await tool.handler(packParams);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(listResult);
  });

  test("queries_put handler validates input and forwards the document", async () => {
    const { fetch, calls } = mockFetch(() => json(singleQuery));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("queries_put", {
      ...queryParams,
      properties: { body: "exceptions | take 1", displayName: "Exceptions" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { body: "exceptions | take 1", displayName: "Exceptions" },
    });
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("queries_get", { ...queryParams, queryId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("queries_get", queryParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("queries_delete returns a confirmation and unknown tools error out", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("queries_delete", queryParams);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
