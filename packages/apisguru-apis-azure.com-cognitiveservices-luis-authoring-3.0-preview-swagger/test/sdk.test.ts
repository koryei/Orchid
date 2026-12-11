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

const APP_ID = "363187f1-c573-46b3-bc4c-ae01d686e68e";

describe("SDK endpoint manifest", () => {
  test("covers the LUIS authoring surface with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(150);
    const operationIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(operationIds).size).toBe(operationIds.length);
    expect(operationIds).toContain("Apps_List");
    expect(operationIds).toContain("Train_TrainVersion");
    expect(operationIds).toContain("Apps_PackageTrainedApplicationAsGzip");
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /apps/{appId}/versions/{versionId}/prebuilts/{entityId}/roles/{roleId}");
  });

  test("every manifest path template is well formed", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      const opens = (endpoint.path.match(/\{/g) ?? []).length;
      const closes = (endpoint.path.match(/\}/g) ?? []).length;
      expect(opens).toBe(closes);
    }
  });
});

describe("OrchidClient", () => {
  test("Apps_List forwards skip/take and the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: APP_ID, name: "MyFirstDummyApp" }]));
    const client = createClient({ fetch, apiKey: "sub-key" });
    const apps = await client.call<{ id: string; name: string }[]>("Apps_List", { query: { skip: 0, take: 10 } });
    expect(apps).toEqual([{ id: APP_ID, name: "MyFirstDummyApp" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/luis/authoring/v3.0-preview/apps/");
    expect(url.searchParams.get("take")).toBe("10");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are URL-encoded into the request path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: APP_ID, name: "MyFirstDummyAp" }));
    const client = new OrchidClient({ fetch });
    await client.call("Apps_Get", { pathParams: { appId: APP_ID } });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/luis/authoring/v3.0-preview/apps/${APP_ID}`);
  });

  test("POST operations serialise the JSON body and set Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json(APP_ID, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.call<string>("Apps_Add", {
      body: { name: "app", culture: "en-us" },
    });
    expect(created).toBe(APP_ID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "app", culture: "en-us" });
  });

  test("DELETE operations with integer sublist ids build the right URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Success", message: "Operation Successful" }));
    const client = new OrchidClient({ fetch });
    await client.call("Model_DeleteSubList", {
      pathParams: { appId: APP_ID, versionId: "0.1", clEntityId: APP_ID, subListId: 123 },
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/luis/authoring/v3.0-preview/apps/${APP_ID}/versions/0.1/closedlists/${APP_ID}/sublists/123`
    );
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("Apps_Get", { pathParams: {} })).rejects.toThrow("Missing path parameter: appId");
    expect(calls).toHaveLength(0);
  });

  test("unknown operation ids are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("Does_Not_Exist")).rejects.toThrow("Unknown operation: Does_Not_Exist");
    expect(OrchidClient.endpoint("Apps_List")?.path).toBe("/apps/");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json([{ id: APP_ID }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Apps_List")).resolves.toEqual([{ id: APP_ID }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Apps_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("Apps_List")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/apps/")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/apps/", {}, { take: 1 }).toString()).toBe("https://example.test/api/apps/?take=1");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("Apps_List", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.call("Apps_List")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.name).toMatch(/^[a-z0-9_]+$/);
    }
  });

  test("tool names are unique and derived from operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("apps_list");
    expect(names).toContain("model_delete_sub_list");
  });

  test("a handler executes the SDK call and returns JSON text content", async () => {
    const { fetch, calls } = mockFetch(() => json([{ code: "en-us", name: "English" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Apps_ListSupportedCultures");
    if (!tool) {
      throw new Error("Apps_ListSupportedCultures tool missing");
    }
    const result = await tool.handler({ path: {} });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"code\":\"en-us\",\"name\":\"English\"}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/luis/authoring/v3.0-preview/apps/cultures");
  });

  test("validates required path params and rejects unknown keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingPath = await server.callTool("apps_get", { path: {} });
    expect(missingPath.isError).toBe(true);
    expect(missingPath.content[0]?.text).toContain("Invalid input");
    const extraKey = await server.callTool("apps_get", { path: { appId: APP_ID }, extra: 1 });
    expect(extraKey.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("reports HTTP failures as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("apps_get", { path: { appId: APP_ID } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
