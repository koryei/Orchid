import { describe, expect, test } from "bun:test";
import {
  LucidtechApiError,
  LucidtechClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  buildUrl,
  type JsonValue,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): LucidtechClient {
  return new LucidtechClient({
    baseUrl: "https://api.lucidtech.ai/v1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("LucidtechClient", () => {
  test("call issues a bearer-authenticated GET for listAssets", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { assets: [], nextToken: null }));
    const client = makeClient(fetch);
    const result = await client.call("listAssets", { query: { maxResults: "10" } });
    expect(result).toEqual({ assets: [], nextToken: null });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.lucidtech.ai/v1/assets?maxResults=10");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("call sends a JSON body for createDataset", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { datasetId: "las:dataset:abc" }));
    const client = makeClient(fetch);
    const body: JsonValue = { name: "invoices", retentionInDays: 30 };
    const result = await client.call("createDataset", { body });
    expect(result).toEqual({ datasetId: "las:dataset:abc" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.lucidtech.ai/v1/datasets");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("call interpolates every path parameter for nested resources", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { executionId: "las:transition-execution:1" }));
    const client = makeClient(fetch);
    await client.call("getTransitionExecution", {
      pathParams: { transitionId: "las:transition:commons-manual", executionId: "exec-1" },
    });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://api.lucidtech.ai/v1/transitions/las%3Atransition%3Acommons-manual/executions/exec-1"
    );
  });

  test("call supports OPTIONS preflight operations", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.call("preflightDocuments", { body: {} });
    expect(calls[0]?.method).toBe("OPTIONS");
    expect(calls[0]?.url).toBe("https://api.lucidtech.ai/v1/documents");
  });

  test("call tolerates an empty 204 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.call("createHeartbeat", { pathParams: { transitionId: "t", executionId: "e" }, body: {} })).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.lucidtech.ai/v1/transitions/t/executions/e/heartbeats");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { secrets: [], nextToken: null })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.call("listSecrets");
    expect(result).toEqual({ secrets: [], nextToken: null });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { users: [], nextToken: null })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.call("listUsers");
    expect(result).toEqual({ users: [], nextToken: null });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a LucidtechApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Model not found" }));
    const client = makeClient(fetch);
    const err = await client.call("getModel", { pathParams: { modelId: "missing" } }).catch((caught: unknown) => caught);
    expect(err instanceof LucidtechApiError).toBe(true);
    const apiError = err as LucidtechApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Model not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new LucidtechClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.call("listPlans");
    await client.call("listPlans");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://api.lucidtech.ai/v1",
      "/assets/{assetId}",
      { assetId: "las:asset:abc" },
      { maxResults: "5", nextToken: undefined }
    );
    expect(url).toBe("https://api.lucidtech.ai/v1/assets/las%3Aasset%3Aabc?maxResults=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.lucidtech.ai/v1", "/assets/{assetId}", { assetId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/assets")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.lucidtech.ai/v1", "/assets/{assetId}")).toThrow(
      "Missing required path parameter: assetId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.lucidtech.ai/v1", "/assets", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_documents handler forwards query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { documents: [], nextToken: null }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_documents", { datasetId: "ds-1", maxResults: "2" }, client);
    expect(result).toEqual({ documents: [], nextToken: null });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.lucidtech.ai/v1/documents?datasetId=ds-1&maxResults=2");
  });

  test("create_prediction handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { predictionId: "las:prediction:1" }));
    const client = makeClient(fetch);
    const body = { documentId: "las:document:1", modelId: "las:model:m" };
    const result = await callMcpTool("create_prediction", { body }, client);
    expect(result).toEqual({ predictionId: "las:prediction:1" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("get_workflow_execution handler interpolates both path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { executionId: "exec-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_workflow_execution", { workflowId: "wf-1", executionId: "exec-1" }, client);
    expect(result).toEqual({ executionId: "exec-1" });
    expect(calls[0]?.url).toBe("https://api.lucidtech.ai/v1/workflows/wf-1/executions/exec-1");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_model");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ modelId: "m", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ modelId: "m" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS matches the declared OPERATIONS map exactly", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS).toHaveLength(Object.keys(OPERATIONS).length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]).toContain(ep.method);
    }
  });
});
