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

const SUB = "s1";
const RG = "rg1";
const SVC = "svc1";
const SG = "sg1";
const CE = "ce1";
const SE = "se1";
const WF = "wf1";

describe("SDK endpoint manifest", () => {
  test("declares every operation with a unique method/path/operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(35);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys.has("GET /providers/Microsoft.StorageSync/operations")).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability"
      )
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.StorageSync/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.StorageSync/read");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.StorageSync/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("storageSyncServicesGet encodes path params and sends a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SVC, location: "westus" }));
    const client = createClient({ fetch, token: "secret-token" });
    const service = await client.storageSyncServicesGet(SUB, RG, SVC);
    expect(service.location).toBe("westus");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.StorageSync/storageSyncServices/${SVC}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("storageSyncServicesCreate sends the JSON body and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SVC }));
    const client = new OrchidClient({ fetch });
    await client.storageSyncServicesCreate(SUB, RG, SVC, {
      apiVersion: "2020-03-01",
      body: { location: "westus", tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-03-01");
  });

  test("storageSyncServicesCheckNameAvailability posts to the location path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const client = new OrchidClient({ fetch });
    const result = await client.storageSyncServicesCheckNameAvailability(SUB, "westus");
    expect(result.nameAvailable).toBe(false);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.StorageSync/locations/westus/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
  });

  test("nested resource paths are built for cloud and server endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.cloudEndpointsListBySyncGroup(SUB, RG, SVC, SG);
    await client.serverEndpointsGet(SUB, RG, SVC, SG, SE);
    await client.workflowsAbort(SUB, RG, SVC, WF);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.StorageSync/storageSyncServices/${SVC}/syncGroups/${SG}/cloudEndpoints`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toContain(`/serverEndpoints/${SE}`);
    expect(calls[2]?.method).toBe("POST");
    expect(new URL(calls[2]?.url ?? "").pathname).toContain(`/workflows/${WF}/abort`);
  });

  test("delete methods resolve to undefined on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.syncGroupsDelete(SUB, RG, SVC, SG)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "Throttled" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.storageSyncServicesListByResourceGroup(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.registeredServersGet(SUB, RG, SVC, "srv").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.workflowsGet(SUB, RG, SVC, WF)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.syncGroupsGet(SUB, RG, SVC, SG)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.StorageSync/operations")).toThrow(
      "Unsupported protocol"
    );
    const local = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(local.syncGroupsGet(SUB, RG, "", SG)).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(35);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(35);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "op" }] }));
    expect(calls).toHaveLength(1);
  });

  test("sync_groups_create forwards path params and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SG }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sync_groups_create", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      storageSyncServiceName: SVC,
      syncGroupName: SG,
      body: { properties: {} },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: {} });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("cloud_endpoints_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cloud_endpoints_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      storageSyncServiceName: SVC,
      syncGroupName: SG,
      cloudEndpointName: CE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });
});
