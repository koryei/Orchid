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
const RG = "sample-rg";
const ASE = "sample-ase";
const ENV_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/hostingEnvironments`;
const ENV_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments";

describe("SDK endpoint manifest", () => {
  test("covers all 36 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(36);
    expect(keys).toContain(`GET ${ENV_TEMPLATE}/{name}/workerPools/{workerPoolName}/skus`);
    expect(keys).toContain(`DELETE ${ENV_TEMPLATE}/{name}`);
    expect(keys).toContain(`PUT ${ENV_TEMPLATE}/{name}/multiRolePools/default`);
  });
});

describe("OrchidClient", () => {
  test("list sends api-version and decodes the payload", async () => {
    const payload = { value: [{ id: "/subscriptions/x/hostingEnvironments/a", name: "a" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.list({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/hostingEnvironments`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get addresses the environment path and delete forwards forceDelete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: ASE, properties: { name: ASE } }) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch, subscriptionId: SUB });
    const env = await client.get(RG, ASE);
    expect(env.name).toBe(ASE);
    await client.delete(RG, ASE, true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ENV_BASE}/${ASE}`);
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("forceDelete")).toBe("true");
  });

  test("createOrUpdateMultiRolePool PUTs the JSON body", async () => {
    const body = { properties: { workerCount: 3, workerSize: "Medium" } };
    const { fetch, calls } = mockFetch(() => json({ properties: { workerCount: 3 } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateMultiRolePool(RG, ASE, body);
    expect(result.properties?.workerCount).toBe(3);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ENV_BASE}/${ASE}/multiRolePools/default`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("usages forwards $filter and sites forwards propertiesToInclude", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listUsages(RG, ASE, { filter: "name.value eq 'Metric1'" });
    await client.listWebApps(RG, ASE, { propertiesToInclude: "hostNames,state" });
    const usagesUrl = new URL(calls[0]?.url ?? "");
    expect(usagesUrl.pathname).toBe(`${ENV_BASE}/${ASE}/usages`);
    expect(usagesUrl.searchParams.get("$filter")).toBe("name.value eq 'Metric1'");
    const sitesUrl = new URL(calls[1]?.url ?? "");
    expect(sitesUrl.pathname).toBe(`${ENV_BASE}/${ASE}/sites`);
    expect(sitesUrl.searchParams.get("propertiesToInclude")).toBe("hostNames,state");
  });

  test("worker pool helpers encode path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listWorkerPoolInstanceMetricDefinitions(RG, ASE, "worker pool 1", "inst-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `${ENV_BASE}/${ASE}/workerPools/worker%20pool%201/instances/inst-1/metricdefinitions`
    );
  });

  test("reboot accepts 202 and getVipInfo decodes addresses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : json({ properties: { serviceIpAddress: "1.2.3.4" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.reboot(RG, ASE)).resolves.toBeUndefined();
    const vip = await client.getVipInfo(RG, ASE);
    expect(vip.properties?.serviceIpAddress).toBe("1.2.3.4");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ENV_BASE}/${ASE}/capacities/virtualip`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations(RG, ASE, SUB)).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.get(RG, ASE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(client.get(RG, ASE)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(broken.list()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and missing subscription ids", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Web")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.list()).toThrow("subscriptionId");
    expect(() => client.get(RG, "../escape", SUB)).toThrow("Unsafe path parameter");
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

  test("get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ASE }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "app_service_environments_get");
    if (!tool) {
      throw new Error("app_service_environments_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, name: ASE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: ASE }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ENV_BASE}/${ASE}`);
  });

  test("worker pool update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("app_service_environments_update_worker_pool", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: ASE,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("app_service_environments_update_worker_pool", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: ASE,
      workerPoolName: "default",
      body: { properties: { workerCount: 2 } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("Manifest routing", () => {
  test("every manifest endpoint resolves to a same-origin url", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const values: Record<string, string> = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: ASE,
      workerPoolName: "default",
      instance: "instance-0",
      diagnosticsName: "diag",
    };
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{(\w+)\}/g, (_match: string, key: string) => values[key] ?? key);
      const url = client.buildUrl(concrete);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.pathname.startsWith(`/subscriptions/${SUB}`)).toBe(true);
    }
  });
});
