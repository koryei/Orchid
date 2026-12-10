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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-resource-group";
const WS = "my-workspace";
const SCOPE = `/modelmanagement/v1.0/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MachineLearningServices/workspaces/${WS}`;
const SCOPE_PARAMS = { subscriptionId: SUB, resourceGroup: RG, workspace: WS };

describe("SDK endpoint manifest", () => {
  test("covers all 23 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/modelmanagement/v1.0/subscriptions/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain(
      "POST /modelmanagement/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.MachineLearningServices/workspaces/{workspace}/services/{id}/token"
    );
  });
});

describe("OrchidClient", () => {
  test("listAssets builds the workspace path and forwards query parameters", async () => {
    const payload = { value: [{ name: "asset-1", id: "asset-1:1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await expect(
      client.listAssets({ name: "asset-1", count: 5, skipToken: "tok", tags: "k1,k2=v2", orderby: "CreatedAtAsc" })
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(`${SCOPE}/assets`);
    expect(url.searchParams.get("name")).toBe("asset-1");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("$skipToken")).toBe("tok");
    expect(url.searchParams.get("tags")).toBe("k1,k2=v2");
    expect(url.searchParams.get("orderby")).toBe("CreatedAtAsc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAsset POSTs JSON and patchAsset uses json-patch content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "asset-1" }));
    const client = createClient({ fetch, ...SCOPE_PARAMS });
    const created = await client.createAsset({ name: "asset-1", description: "first" });
    expect(created.name).toBe("asset-1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/assets`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "asset-1", description: "first" });

    await client.patchAsset("asset-1:1", [{ op: "replace", path: "/description", value: "updated" }]);
    expect(calls[1]?.method).toBe("PATCH");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SCOPE}/assets/asset-1%3A1`);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json-patch+json");
  });

  test("deleteAsset tolerates 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await expect(client.deleteAsset("asset-1:1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/assets/asset-1%3A1`);
  });

  test("profile operations target the image scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/profiles") ? json({ value: [] }) : json({ name: "profile-1", state: "Succeeded" })
    );
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await expect(client.listProfiles("image-1", { orderBy: "UpdatedAtDesc" })).resolves.toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/images/image-1/profiles`);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("orderBy")).toBe("UpdatedAtDesc");

    const profile = await client.getProfile("image-1", "profile-1");
    expect(profile.state).toBe("Succeeded");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SCOPE}/images/image-1/profiles/profile-1`);
  });

  test("createProfile accepts a 202 asynchronous response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await expect(client.createProfile("image-1", { name: "profile-1" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "profile-1" });
  });

  test("registerModel POSTs the model payload and getModelMetrics forwards dates", async () => {
    const model = { name: "sklearn_mnist", url: "https://blob/model.pkl", mimeType: "application/octet-stream" };
    const { fetch, calls } = mockFetch(() => json({ ...model, id: "sklearn_mnist:1" }));
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    const registered = await client.registerModel(model);
    expect(registered.id).toBe("sklearn_mnist:1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/models`);

    await client.getModelMetrics("sklearn_mnist:1", { startDate: "2020-01-01", endDate: "2020-02-01" });
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(`${SCOPE}/models/sklearn_mnist%3A1/metrics`);
    expect(url.searchParams.get("startDate")).toBe("2020-01-01");
    expect(url.searchParams.get("endDate")).toBe("2020-02-01");
  });

  test("getOperation decodes async operation status", async () => {
    const payload = { id: "op-1", state: "Succeeded", operationType: "CreateService" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await expect(client.getOperation("op-1")).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/operations/op-1`);
  });

  test("service key and token endpoints use POST", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listkeys")) return json({ primaryKey: "p", secondaryKey: "s" });
      if (url.pathname.endsWith("/regenerateKeys")) return json({ primaryKey: "p2" });
      return json({ accessToken: "token", tokenType: "Bearer" });
    });
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    const keys = await client.listServiceKeys("svc-1");
    expect(keys.primaryKey).toBe("p");
    const regenerated = await client.regenerateServiceKeys("svc-1", { keyType: 0 });
    expect(regenerated.primaryKey).toBe("p2");
    const token = await client.getServiceToken("svc-1");
    expect(token.accessToken).toBe("token");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${SCOPE}/services/svc-1/token`);
  });

  test("createService posts the payload and getService forwards expand", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.has("expand") ? json({ computeType: "AKS", id: "svc-1" }) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch, ...SCOPE_PARAMS });
    await expect(client.createService({ name: "svc-1", computeType: "AKS" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const detail = await client.getService("svc-1", { expand: true });
    expect(detail.computeType).toBe("AKS");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("expand")).toBe("true");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, ...SCOPE_PARAMS });
    await expect(client.listServices()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, ...SCOPE_PARAMS });
    const error = await client.getAsset("a:1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, ...SCOPE_PARAMS });
    await expect(client.listModels()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, ...SCOPE_PARAMS });
    await expect(broken.getService("svc-1")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing scope parameters", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/models")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB, resourceGroup: RG });
    expect(() => client.listAssets()).toThrow("workspace");
    const scoped = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, ...SCOPE_PARAMS });
    expect(() => scoped.getAsset("../etc/passwd")).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("assets_query_by_id handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "asset-1", id: "asset-1:1" }));
    const tools = createMcpTools(new OrchidClient({ fetch, ...SCOPE_PARAMS }));
    const tool = tools.find((entry) => entry.name === "assets_query_by_id");
    if (!tool) {
      throw new Error("assets_query_by_id tool missing");
    }
    const result = await tool.handler({ id: "asset-1:1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "asset-1", id: "asset-1:1" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/assets/asset-1%3A1`);
  });

  test("services_patch handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE_PARAMS }));
    const invalid = await server.callTool("services_patch", { id: "svc-1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("services_patch", {
      id: "svc-1",
      body: [{ op: "replace", path: "/description", value: "x" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger");
  });

  test("services_get_service_token handler round-trips the token payload", async () => {
    const payload = { accessToken: "abc", tokenType: "Bearer", expiryOn: 1700000000 };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch, ...SCOPE_PARAMS }));
    const result = await server.callTool("services_get_service_token", { id: "svc-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
  });
});
