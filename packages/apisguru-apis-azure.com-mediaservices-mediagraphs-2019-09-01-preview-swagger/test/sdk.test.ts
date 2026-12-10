import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MediaGraph,
  type MediaGraphAssetSink,
  type MediaGraphCollection,
  type MediaGraphOperationStatus,
  type MediaGraphRtspSource,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "contoso",
  accountName: "contosomedia",
};

const ASSET_SINK: MediaGraphAssetSink = {
  "@odata.type": "#Microsoft.Media.MediaGraphAssetSink",
  assetName: "SampleAsset",
  inputs: ["rtspSource"],
  name: "AssetSink",
};

const RTSP_SOURCE: MediaGraphRtspSource = {
  "@odata.type": "#Microsoft.Media.MediaGraphRtspSource",
  name: "rtspSource",
  rtspUrl: "rtsp://contoso.com:554/stream1",
};

const GRAPH: MediaGraph = {
  id: "/subscriptions/sub/resourceGroups/contoso/providers/Microsoft.Media/mediaServices/contosomedia/mediaGraphs/SampleMediaGraph",
  name: "SampleMediaGraph",
  type: "Microsoft.Media/mediaservices/mediaGraphs",
  properties: {
    created: "2019-09-01T00:00:00Z",
    description: "graph",
    lastModified: "2019-09-01T00:00:00Z",
    sinks: [ASSET_SINK],
    sources: [RTSP_SOURCE],
    state: "Stopped",
  },
};

const COLLECTION: MediaGraphCollection = {
  "@odata.nextLink": "https://management.azure.com/next",
  value: [GRAPH],
};

const STATUS: MediaGraphOperationStatus = {
  name: "7877d0da-ae9b-4c5b-a1fa-c9ece3ef5d11",
  status: "Succeeded",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}/operationResults/{operationId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}/operationsStatus/{operationId}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}/start",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs/{mediaGraphName}/stop",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("mediaGraphsList hits the collection path with api-version and $top", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.mediaGraphsList({ ...SCOPE, top: 10 });
    expect(result).toEqual(COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SCOPE.subscriptionId}/resourceGroups/contoso/providers/Microsoft.Media/mediaServices/contosomedia/mediaGraphs`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-09-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("mediaGraphsGet encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GRAPH));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.mediaGraphsGet({ ...SCOPE, mediaGraphName: "Sample MediaGraph" });
    expect(result).toEqual(GRAPH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/mediaGraphs/Sample%20MediaGraph")).toBe(
      true
    );
  });

  test("mediaGraphsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GRAPH));
    const client = new OrchidClient({ fetch });
    const result = await client.mediaGraphsCreateOrUpdate({
      ...SCOPE,
      mediaGraphName: "SampleMediaGraph",
      body: GRAPH,
    });
    expect(result.name).toBe("SampleMediaGraph");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GRAPH);
  });

  test("mediaGraphsDelete tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.mediaGraphsDelete({ ...SCOPE, mediaGraphName: "SampleMediaGraph" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("mediaGraphsStart and mediaGraphsStop post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.mediaGraphsStart({ ...SCOPE, mediaGraphName: "g" });
    await client.mediaGraphsStop({ ...SCOPE, mediaGraphName: "g" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/mediaGraphs/g/start")).toBe(true);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/mediaGraphs/g/stop")).toBe(true);
  });

  test("operationResultsGet and operationsStatusGet interpolate the operation id", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("operationsStatus") ? json(STATUS) : json({})
    );
    const client = new OrchidClient({ fetch });
    const opId = "7877d0da-ae9b-4c5b-a1fa-c9ece3ef5d11";
    await client.operationResultsGet({ ...SCOPE, mediaGraphName: "g", operationId: opId });
    const status = await client.operationsStatusGet({
      ...SCOPE,
      mediaGraphName: "g",
      operationId: opId,
    });
    expect(status).toEqual(STATUS);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/operationResults/${opId}`)).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith(`/operationsStatus/${opId}`)).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(STATUS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.operationsStatusGet({ ...SCOPE, mediaGraphName: "g", operationId: "op" })
    ).resolves.toEqual(STATUS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.mediaGraphsList(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.mediaGraphsGet({ ...SCOPE, mediaGraphName: "g" })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.mediaGraphsList(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/mediaGraphs")).toThrow("Unsupported protocol");
    expect(() => client.mediaGraphsGet({ ...SCOPE, mediaGraphName: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({ accessToken: "a\r\nb", fetch: mockFetch(() => json({})).fetch });
    expect(() => crlf.mediaGraphsList(SCOPE)).toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.mediaGraphsList(SCOPE, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(8);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("media_graphs_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "media_graphs_list");
    if (!tool) {
      throw new Error("media_graphs_list tool missing");
    }
    const result = await tool.handler({ ...SCOPE, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
  });

  test("media_graphs_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("media_graphs_create_or_update", {
      ...SCOPE,
      mediaGraphName: "g",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("media_graphs_create_or_update", {
      ...SCOPE,
      mediaGraphName: "g",
      body: { properties: { sinks: [], sources: [] } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("operations_status_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(STATUS)).fetch }));
    const ok = await server.callTool("operations_status_get", {
      ...SCOPE,
      mediaGraphName: "g",
      operationId: "op",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(STATUS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("media_graphs_start, media_graphs_stop and media_graphs_delete serialise empty results", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    for (const name of ["media_graphs_start", "media_graphs_stop", "media_graphs_delete"]) {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler({ ...SCOPE, mediaGraphName: "g" });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("null");
    }
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "DELETE"]);
  });

  test("media_graphs_get and operation_results_get reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("operationResults") ? json({}) : json(GRAPH)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const got = await server.callTool("media_graphs_get", { ...SCOPE, mediaGraphName: "g" });
    expect(got.isError).toBeUndefined();
    expect(got.content[0]?.text).toBe(JSON.stringify(GRAPH));
    const op = await server.callTool("operation_results_get", {
      ...SCOPE,
      mediaGraphName: "g",
      operationId: "op",
    });
    expect(op.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/operationResults/op")).toBe(true);
  });
});
