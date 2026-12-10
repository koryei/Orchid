import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TpuClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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

const BASE = "https://tpu.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation of the TPU v1alpha1 document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("tpu.projects.locations.list")).toEqual({
      method: "GET",
      path: "/v1alpha1/{name}/locations",
      operationId: "tpu.projects.locations.list",
    });
    expect(byId.get("tpu.projects.locations.nodes.create")?.method).toBe("POST");
    expect(byId.get("tpu.projects.locations.nodes.create")?.path).toBe("/v1alpha1/{parent}/nodes");
    expect(byId.get("tpu.projects.locations.operations.delete")?.method).toBe("DELETE");
    expect(byId.get("tpu.projects.locations.nodes.reimage")?.path).toBe("/v1alpha1/{name}:reimage");
  });
});

describe("TpuClient", () => {
  test("listLocations calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ name: "projects/demo/locations/us-central1" }] }));
    const client = new TpuClient({ fetch });
    const page = await client.listLocations("projects/demo", { pageSize: 5, filter: "displayName=tokyo" });
    expect(page).toEqual({ locations: [{ name: "projects/demo/locations/us-central1" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(`${url.origin}${url.pathname}`).toBe(`${BASE}/v1alpha1/projects/demo/locations`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters, drops empty ones and keeps resource-name slashes", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/locations/us-central1/nodes/n1" }));
    const client = createClient({ fetch });
    await client.call("tpu.projects.locations.tensorflowVersions.get", {
      path: { name: "projects/demo/locations/us-central1/tensorflowVersions/2.11" },
      query: { alt: "json", prettyPrint: true, quotaUser: undefined, fields: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/projects/demo/locations/us-central1/tensorflowVersions/2.11");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.has("quotaUser")).toBe(false);
    expect(url.searchParams.has("fields")).toBe(false);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createNode serialises the JSON body and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/locations/l/operations/op1" }));
    const client = new TpuClient({ fetch, accessToken: "test-token" });
    const operation = await client.createNode(
      "projects/demo/locations/us-central1",
      { acceleratorType: "v3-8", tensorflowVersion: "2.11" },
      { nodeId: "n1", requestId: "req-1" }
    );
    expect(operation).toEqual({ name: "projects/demo/locations/l/operations/op1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/projects/demo/locations/us-central1/nodes");
    expect(url.searchParams.get("nodeId")).toBe("n1");
    expect(url.searchParams.get("requestId")).toBe("req-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      acceleratorType: "v3-8",
      tensorflowVersion: "2.11",
    });
  });

  test("reimageNode posts the request body to the custom verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "op" }));
    const client = new TpuClient({ fetch });
    await client.reimageNode("projects/demo/locations/l/nodes/n1", { tensorflowVersion: "2.12" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/projects/demo/locations/l/nodes/n1:reimage");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tensorflowVersion: "2.12" });
  });

  test("deleteOperation sends DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new TpuClient({ fetch });
    await client.deleteOperation("projects/demo/locations/l/operations/op1", { requestId: "req-1" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("requestId")).toBe("req-1");
  });

  test("rejects path traversal, empty segments and unknown operations", async () => {
    const client = new TpuClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects/../../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects//locations" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects/%2e%2e/locations" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("tpu.projects.locations.list", { path: { name: "projects\\demo" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("tpu.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1alpha1/{name}/locations", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps requests same-origin", () => {
    expect(() => new TpuClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1/x") ).toThrow(
      "Unsupported protocol"
    );
    expect(
      new TpuClient({ baseUrl: "https://example.test/tpu/v1alpha1" }).buildUrl("/v1alpha1/x").toString()
    ).toBe("https://example.test/tpu/v1alpha1/v1alpha1/x");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new TpuClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/demo")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new TpuClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNodes("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new TpuClient({ fetch, maxRetries: 3 });
    await expect(client.listAcceleratorTypes("projects/demo")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TpuClient({ fetch, maxRetries: 0 });
    await expect(client.listTensorFlowVersions("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new TpuClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).listLocations(
        "projects/demo"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new TpuClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listLocations("projects/demo")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TpuClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listLocations("projects/demo", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/demo" } }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/../demo" } }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    expect(toolNameFor("tpu.projects.locations.acceleratorTypes.list")).toBe("accelerator_types_list");
    expect(toolNameFor("tpu.projects.locations.nodes.create")).toBe("nodes_create");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ acceleratorTypes: [], nextPageToken: "" }));
    const tools = createMcpTools(new TpuClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "tpu.projects.locations.acceleratorTypes.list");
    if (!tool) {
      throw new Error("acceleratorTypes list tool missing");
    }
    const result = await tool.handler({ path: { parent: "projects/demo/locations/us-central1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"acceleratorTypes\":[],\"nextPageToken\":\"\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/projects/demo/locations/us-central1/acceleratorTypes`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new TpuClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("tpu.projects.locations.list");
    const invalid = await server.callTool(name, { path: { name: "projects/../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { name: "projects/demo" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TpuClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-tpu-v1alpha1-openapi");
    expect(server.version).toBe("v1alpha1");
  });
});
