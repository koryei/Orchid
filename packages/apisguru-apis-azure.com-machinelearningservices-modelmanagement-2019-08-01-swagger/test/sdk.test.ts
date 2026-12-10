import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Asset,
  type AuthKeys,
  type FetchLike,
  type Model,
  type PaginatedModelList,
  type ServiceResponseBase,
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

const SCOPE = { subscriptionId: "sub-1", resourceGroup: "rg-1", workspace: "ws-1" };
const WS_PATH =
  "/modelmanagement/v1.0/subscriptions/sub-1/resourceGroups/rg-1" +
  "/providers/Microsoft.MachineLearningServices/workspaces/ws-1";
const WS_TEMPLATE =
  "/modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}" +
  "/providers/Microsoft.MachineLearningServices/workspaces/{workspace}";

const MODEL: Model = {
  id: "sklearn_mnist:1",
  name: "sklearn_mnist",
  url: "https://storage.test/model.pkl",
  mimeType: "application/octet-stream",
  version: 1,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the Model Management service", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain(`GET ${WS_TEMPLATE}/models`);
    expect(keys).toContain(`POST ${WS_TEMPLATE}/services/{id}/token`);
    expect(keys.every((key) => key.includes(WS_TEMPLATE))).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("mlModelsListQuery interpolates the workspace scope and query filters", async () => {
    const payload: PaginatedModelList = { value: [MODEL], nextLink: "https://azure.local/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.mlModelsListQuery({
      ...SCOPE,
      name: "sklearn",
      count: 5,
      tags: "a,b=c",
      orderBy: "UpdatedAtDesc",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(`${WS_PATH}/models`);
    expect(url.searchParams.get("name")).toBe("sklearn");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("tags")).toBe("a,b=c");
    expect(url.searchParams.get("orderBy")).toBe("UpdatedAtDesc");
    expect(url.searchParams.has("$skipToken")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("mlModelsRegister posts the JSON body and returns the registered model", async () => {
    const { fetch, calls } = mockFetch(() => json(MODEL));
    const client = createClient({ fetch });
    const result = await client.mlModelsRegister({ ...SCOPE, body: MODEL });
    expect(result).toEqual(MODEL);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WS_PATH}/models`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(MODEL);
  });

  test("assetsPatch sends a JSON Patch document with the patch content type", async () => {
    const patched: Asset = { id: "asset-1", name: "asset-one", description: "patched" };
    const { fetch, calls } = mockFetch(() => json(patched));
    const client = new OrchidClient({ fetch });
    const result = await client.assetsPatch({
      ...SCOPE,
      id: "asset-1",
      body: [{ op: "replace", path: "/description", value: "patched" }],
    });
    expect(result.description).toBe("patched");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WS_PATH}/assets/asset-1`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json-patch+json");
  });

  test("servicesQueryById sends expand and tolerates a 204 delete", async () => {
    const service: ServiceResponseBase = { id: "svc-1", name: "myservice", computeType: "ACI" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(service) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const found = await client.servicesQueryById({ ...SCOPE, id: "svc-1", expand: true });
    expect(found.computeType).toBe("ACI");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("expand")).toBe("true");
    const deleted = await client.servicesDelete({ ...SCOPE, id: "svc-1" });
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("servicesListServiceKeys and servicesGetServiceToken issue POST without a body", async () => {
    const keys: AuthKeys = { primaryKey: "p", secondaryKey: "s" };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new OrchidClient({ fetch });
    const result = await client.servicesListServiceKeys({ ...SCOPE, id: "svc-1" });
    expect(result).toEqual(keys);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WS_PATH}/services/svc-1/listkeys`);
    expect(calls[0]?.body).toBeUndefined();
    await client.servicesGetServiceToken({ ...SCOPE, id: "svc-1" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${WS_PATH}/services/svc-1/token`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ id: "op-1", state: "Succeeded" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.operationsGet({ ...SCOPE, id: "op-1" });
    expect(result.state).toBe("Succeeded");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.mlModelsListQuery(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.profilesQueryById({ ...SCOPE, imageId: "img-1", id: "p-1" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.servicesListQuery(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/modelmanagement/v1.0/anything")).toThrow("Unsupported protocol");
    expect(() => client.mlModelsQueryById({ ...SCOPE, id: "" })).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.mlModelsListQuery(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(23);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain(`POST ${WS_TEMPLATE}/services/{id}/listkeys`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ml_models_list_query handler executes the SDK call", async () => {
    const payload: PaginatedModelList = { value: [MODEL] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ml_models_list_query");
    if (!tool) {
      throw new Error("ml_models_list_query tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("services_query_by_id validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("services_query_by_id", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("services_query_by_id", { ...SCOPE, id: "svc-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("ml_models_query_by_id returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(MODEL)).fetch }));
    const ok = await server.callTool("ml_models_query_by_id", { ...SCOPE, id: "sklearn_mnist:1" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(MODEL));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });

  test("assets_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assets_delete");
    if (!tool) {
      throw new Error("assets_delete tool missing");
    }
    const result = await tool.handler({ ...SCOPE, id: "asset-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
