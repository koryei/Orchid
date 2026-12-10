import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "00000000-1111-2222-3333-444444444444";
const RG = "workspace-1234";
const WS_NAME = "testworkspace";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(26);
    expect(keys.has("GET /providers/Microsoft.MachineLearningServices/operations")).toBe(true);
    expect(
      keys.has(
        `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}`
      )
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("workspacesGet expands path params and appends api-version", async () => {
    const payload = { id: "/ws/1", name: WS_NAME, location: "eastus2euap" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.workspacesGet(SUB, RG, WS_NAME);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MachineLearningServices/workspaces/${WS_NAME}`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("workspacesCreateOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WS_NAME }, 201));
    const client = createClient({ fetch, apiVersion: "2021-04-01" });
    const body = { location: "eastus", properties: { friendlyName: "Hello" } };
    await client.workspacesCreateOrUpdate(SUB, RG, WS_NAME, body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2021-04-01");
  });

  test("machineLearningComputeDelete forwards underlyingResourceAction", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.machineLearningComputeDelete(SUB, RG, WS_NAME, "compute123", "Detach");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname.endsWith("/computes/compute123")).toBe(true);
    expect(url.searchParams.get("underlyingResourceAction")).toBe("Detach");
  });

  test("quotasUpdate posts to updateQuotas and decodes the result", async () => {
    const payload = { value: [{ id: "/q/1", limit: 100, status: "Success" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.quotasUpdate(SUB, "eastus", { value: [{ id: "/q/1", limit: 100 }] });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.MachineLearningServices/locations/eastus/updateQuotas`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.workspacesListBySubscription(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSkus(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.usagesList(SUB, "eastus")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualMachineSizesList(SUB, "eastus", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch"
    );
  });

  test("rejects path traversal and missing path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/a/../b")).toThrow("Path traversal blocked");
    expect(() => expandPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing path parameter");
    expect(expandPath("/w/{name}", { name: "a b/c" })).toBe("/w/a%20b%2Fc");
  });

  test("privateEndpointConnectionsPut targets the nested endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "pec1" }));
    const client = new OrchidClient({ fetch });
    await client.privateEndpointConnectionsPut(SUB, RG, WS_NAME, "pec1", { properties: {} });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MachineLearningServices/workspaces/${WS_NAME}/privateEndpointConnections/pec1`
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(26);
  });

  test("workspaces_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: WS_NAME, location: "eastus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_get");
    if (!tool) {
      throw new Error("workspaces_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: WS_NAME, location: "eastus" }));
    expect(calls).toHaveLength(1);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workspaces_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workspaces_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("paged tools forward the skiptoken and compute delete validates its enum", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const paged = await server.callTool("quotas_list", {
      subscriptionId: SUB,
      location: "eastus",
      $skiptoken: "page2",
    });
    expect(paged.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");
    const bad = await server.callTool("machine_learning_compute_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS_NAME,
      computeName: "compute123",
      underlyingResourceAction: "Nope",
    });
    expect(bad.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
