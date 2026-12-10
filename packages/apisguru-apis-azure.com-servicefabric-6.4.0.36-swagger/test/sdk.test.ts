import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(227);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(227);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys.has("GET /$/GetClusterHealth")).toBe(true);
    expect(keys.has("POST /$/GetClusterHealth")).toBe(true);
    expect(keys.has("PUT /ImageStore/{contentPath}")).toBe(true);
    expect(keys.has("DELETE /ImageStore/{contentPath}")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getClusterHealth decodes JSON and hits the gateway root", async () => {
    const { fetch, calls } = mockFetch(() => json({ AggregatedHealthState: "Ok" }));
    const client = new OrchidClient({ fetch });
    const health = await client.getClusterHealth({ "timeout": 60 });
    expect(health).toEqual({ AggregatedHealthState: "Ok" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/$/GetClusterHealth");
    expect(url.searchParams.get("timeout")).toBe("60");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and missing ones rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "1", Kind: "Stateful" }));
    const client = createClient({ fetch });
    await client.getNodeInfo("_Node_0");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/Nodes/_Node_0");
    await expect(client.call("GetNodeInfo", {})).rejects.toThrow("Missing path parameter");
  });

  test("POST operations send a JSON body and headers", async () => {
    const { fetch, calls } = mockFetch(() => json(undefined, 200));
    const client = new OrchidClient({ fetch, headers: { "X-Custom": "1" } });
    await client.reportClusterHealth({ SourceId: "src", Property: "prop" }, { "Immediate": true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Custom")).toBe("1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ SourceId: "src", Property: "prop" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("Immediate")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getNodeInfoList();
    expect(result.Items).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ ErrorCode: "E", Message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPartitionInfo("p1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ ErrorCode: "E", Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteApplication("app1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getClusterManifest()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getClusterHealth(undefined, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/Nodes")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "http://localhost:19080" }).buildUrl("//evil.test/Nodes")).toThrow(
      "URL origin mismatch"
    );
  });

  test("operation map resolves every operationId", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const ops = client.operations;
    expect(Object.keys(ops).length).toBe(SDK_ENDPOINTS.length);
    expect(typeof ops["GetClusterHealth"]).toBe("function");
    expect(typeof ops["UploadFile"]).toBe("function");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    }
  });

  test("path parameters are required by the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "GetNodeInfo");
    if (!tool) {
      throw new Error("GetNodeInfo tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ nodeName: "n1" }).success).toBe(true);
  });

  test("handlers execute the SDK call and report errors", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Items: [] }) : json({ Message: "boom" }, 500)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const ok = await server.callTool("get_node_info_list", { query: { "timeout": 10 } });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("{\"Items\":[]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("timeout")).toBe("10");
    const failure = await server.callTool("get_cluster_health", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    const invalid = await server.callTool("get_node_info", {});
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools and malformed input return error results", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const first = tools[0];
    if (!first) {
      throw new Error("no tools generated");
    }
    const bad = await first.handler({ unexpected: true });
    expect(bad.isError).toBe(true);
  });
});
