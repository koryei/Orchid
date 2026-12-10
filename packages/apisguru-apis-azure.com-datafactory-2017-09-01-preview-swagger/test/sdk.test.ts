import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DatasetResource,
  type Factory,
  type FetchLike,
  type TriggerRun,
  type TriggerRunListResponse,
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

const FACTORY: Factory = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DataFactory/factories/f1",
  location: "East US",
  name: "f1",
  properties: { provisioningState: "Succeeded", version: "2017-09-01-preview" },
  tags: { env: "test" },
  type: "Microsoft.DataFactory/factories",
};

const DATASET: DatasetResource = {
  etag: "etag-1",
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DataFactory/factories/f1/datasets/ds1",
  name: "ds1",
  properties: { type: "AzureBlob", description: "Example description" },
};

const TRIGGER_RUN: TriggerRun = {
  status: "Succeeded",
  triggerName: "t1",
  triggerRunId: "run-1",
  triggerType: "ScheduleTrigger",
};

const TRIGGER_RUNS: TriggerRunListResponse = { value: [TRIGGER_RUN] };

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", factoryName: "f1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(50);
    expect(keys).toContain("GET /providers/Microsoft.DataFactory/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/cancelpipelinerun/{runId}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/pipelineruns/{runId}/activityruns"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/integrationRuntimes/{integrationRuntimeName}/nodes/{nodeName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories/{factoryName}/triggers/{triggerName}/triggerruns"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.DataFactory/factories/read", origin: "system" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DataFactory/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-09-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("factoriesCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(FACTORY));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.factoriesCreateOrUpdate(SCOPE, { location: "East US" });
    expect(result).toEqual(FACTORY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "East US" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DataFactory/factories/f1"
    );
  });

  test("datasetsCreateOrUpdate forwards If-Match and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(DATASET));
    const client = new OrchidClient({ fetch });
    const result = await client.datasetsCreateOrUpdate(
      { ...SCOPE, resourceGroupName: "rg name", datasetName: "ds/1", ifMatch: "etag-1" },
      DATASET
    );
    expect(result).toEqual(DATASET);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20name/providers/Microsoft.DataFactory/factories/f1/datasets/ds%2F1"
    );
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("activityRunsListByPipelineRun sends the required query filters", async () => {
    const payload = { value: [{ activityName: "Copy", status: "Succeeded" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.activityRunsListByPipelineRun({
      ...SCOPE,
      runId: "run-1",
      startTime: "2017-09-13T17:54:57Z",
      endTime: "2017-09-13T18:07:59Z",
      status: "Succeeded",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DataFactory/factories/f1/pipelineruns/run-1/activityruns"
    );
    expect(url.searchParams.get("startTime")).toBe("2017-09-13T17:54:57Z");
    expect(url.searchParams.get("endTime")).toBe("2017-09-13T18:07:59Z");
    expect(url.searchParams.get("status")).toBe("Succeeded");
    expect(url.searchParams.has("activityName")).toBe(false);
  });

  test("triggersListRuns hits the triggerruns path with time bounds", async () => {
    const { fetch, calls } = mockFetch(() => json(TRIGGER_RUNS));
    const client = new OrchidClient({ fetch });
    const result = await client.triggersListRuns({
      ...SCOPE,
      triggerName: "t1",
      startTime: "2017-09-13T17:54:24Z",
      endTime: "2017-09-13T18:14:24Z",
    });
    expect(result).toEqual(TRIGGER_RUNS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DataFactory/factories/f1/triggers/t1/triggerruns"
    );
    expect(url.searchParams.get("startTime")).toBe("2017-09-13T17:54:24Z");
    expect(url.searchParams.get("endTime")).toBe("2017-09-13T18:14:24Z");
  });

  test("integrationRuntimesStart tolerates an accepted 202 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.integrationRuntimesStart({ ...SCOPE, integrationRuntimeName: "ir1" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DataFactory/factories/f1/integrationRuntimes/ir1/start"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(FACTORY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.factoriesGet(SCOPE)).resolves.toEqual(FACTORY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.factoriesGet(SCOPE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DataFactory/operations")).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.factoriesGet({ ...SCOPE, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("refuses CRLF sequences in header values", async () => {
    const headerClient = new OrchidClient({ accessToken: "bad\r\nInjected: 1" });
    await expect(headerClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(50);
    expect(new Set(keys).size).toBe(50);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.DataFactory/factories/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("datasets_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("datasets_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("datasets_get", { ...SCOPE, datasetName: "ds1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("factories_list returns serialized data and unknown tools error", async () => {
    const payload = { value: [FACTORY] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("factories_list", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(50);
  });

  test("triggers_stop handler posts and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "triggers_stop");
    if (!tool) {
      throw new Error("triggers_stop tool missing");
    }
    const result = await tool.handler({ ...SCOPE, triggerName: "t1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/triggers/t1/stop")).toBe(true);
  });
});
