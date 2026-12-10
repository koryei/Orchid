import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(148);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(148);
    expect(keys).toContain("GET /$/GetClusterHealth");
    expect(keys).toContain("POST /$/GetClusterHealth");
    expect(keys).toContain("PUT /ImageStore/{contentPath}/$/UploadChunk");
    expect(keys).toContain("POST /Tools/Chaos/$/Stop");
  });

  test("operation ids are unique and resolvable", () => {
    const client = new OrchidClient();
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(148);
    for (const id of ids) {
      expect(client.operation(id)?.operationId).toBe(id);
    }
    expect(client.operation("NotAnOperation")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("operation map exposes a callable for every operation id", () => {
    const client = createClient();
    expect(Object.keys(client.operations).length).toBe(148);
    expect(typeof client.operations.GetClusterHealth).toBe("function");
    expect(typeof client.operations.StartChaos).toBe("function");
  });

  test("fills path placeholders and appends query parameters", () => {
    const client = new OrchidClient({ baseUrl: "http://cluster.test:19080/" });
    const url = client.buildUrl(
      "/Applications/{applicationId}/$/GetServices/{serviceId}",
      { applicationId: "samples~CalculatorApp", serviceId: "samples~CalculatorApp~svc" },
      { "api-version": "6.0", timeout: 60, ContinuationToken: undefined }
    );
    expect(url.pathname).toBe("/Applications/samples~CalculatorApp/$/GetServices/samples~CalculatorApp~svc");
    expect(url.searchParams.get("api-version")).toBe("6.0");
    expect(url.searchParams.get("timeout")).toBe("60");
    expect(url.searchParams.has("ContinuationToken")).toBe(false);
  });

  test("rejects missing and unsafe path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/Nodes/{nodeName}")).toThrow('Missing path parameter "nodeName"');
    expect(() => client.buildUrl("/Nodes/{nodeName}", { nodeName: "../etc" })).toThrow(
      'Unsafe path parameter "nodeName"'
    );
    expect(() => client.buildUrl("/Nodes/{nodeName}", { nodeName: "a\\b" })).toThrow(
      'Unsafe path parameter "nodeName"'
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Nodes")).toThrow("Unsupported protocol");
  });

  test("GET operation sends api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ AggregatedHealthState: "Ok" }));
    const client = new OrchidClient({ fetch });
    const result = await client.request("GetClusterHealth", { query: { "api-version": "6.0" } });
    expect(result).toEqual({ AggregatedHealthState: "Ok" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://azure.local:19080/$/GetClusterHealth?api-version=6.0");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("POST operation serializes the JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, headers: { Authorization: "Bearer token" } });
    const payload = { NodeName: "_Node_0", NodeInstanceId: "131341861289826291" };
    await client.operations.RestartNode({ pathParams: { nodeName: "_Node_0" }, body: payload });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://azure.local:19080/Nodes/_Node_0/$/Restart");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
  });

  test("DELETE operation with a path parameter returns undefined for an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.request("DeleteName", { pathParams: { nameId: "samples/apps" } });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("http://azure.local:19080/Names/samples/apps");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ NodeCount: 5 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.request("GetNodeInfoList")).resolves.toEqual({ NodeCount: 5 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Error: { Code: "E" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GetClusterManifest").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Error: { Code: "E" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.request("GetNodeInfo", { pathParams: { nodeName: "_Node_0" } })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.request("GetNodeInfoList")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.request("GetNodeInfoList", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("unknown operation ids fail fast", async () => {
    const client = new OrchidClient();
    await expect(client.request("Nope" as never)).rejects.toThrow("Unknown operation: Nope");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(148);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(148);
    expect(MCP_TOOLS.map((tool) => tool.name)).toContain("get_cluster_health");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("handler executes the SDK call with path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ HealthState: "Ok" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "GetNodeHealth");
    if (!tool) {
      throw new Error("GetNodeHealth tool missing");
    }
    const result = await tool.handler({
      pathParams: { nodeName: "_Node_0" },
      query: { "api-version": "6.0" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"HealthState":"Ok"}');
    expect(calls[0]?.url).toBe("http://azure.local:19080/Nodes/_Node_0/$/GetHealth?api-version=6.0");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_node_health", { pathParams: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_node_health", { pathParams: { nodeName: "_Node_0" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(148);
    expect(server.name).toBe("apisguru-apis-azure.com-servicefabric-6.1.2-swagger");
  });
});
