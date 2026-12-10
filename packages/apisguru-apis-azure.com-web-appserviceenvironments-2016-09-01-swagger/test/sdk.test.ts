import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ADDRESS_RESPONSE,
  CAPACITIES,
  DIAGNOSTICS,
  DIAGNOSTICS_NAME,
  ENVIRONMENT,
  ENVIRONMENT_LIST,
  ENVIRONMENT_NAME,
  ENVIRONMENT_PATH,
  INSTANCE,
  METRICS,
  METRIC_DEFINITION,
  OPERATIONS,
  RESOURCE_GROUP,
  RESOURCE_GROUP_ENVIRONMENTS_PATH,
  RESOURCE_METRIC_DEFINITIONS,
  SKUS,
  SUBSCRIPTION_ENVIRONMENTS_PATH,
  SUB_ID,
  USAGES,
  WORKER_POOL,
  WORKER_POOL_LIST,
  WORKER_POOL_PATH,
  WORKER_POOL_RESOURCE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, name: ENVIRONMENT_NAME } as const;
const POOL_PARAMS = { ...ENV_PARAMS, workerPoolName: WORKER_POOL } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(39);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(39);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(39);
    const verbs = new Set(SDK_ENDPOINTS.map((entry) => entry.method));
    expect([...verbs].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
    expect(SDK_ENDPOINTS.some((entry) => entry.operationId === "AppServiceEnvironments_Reboot")).toBe(true);
    expect(SDK_ENDPOINTS.some((entry) => entry.operationId === "AppServiceEnvironments_ListWebWorkerUsages")).toBe(
      true
    );
  });
});

describe("OrchidClient", () => {
  test("listEnvironments hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listEnvironments();
    expect(result).toEqual(ENVIRONMENT_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_ENVIRONMENTS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listEnvironmentsByResourceGroup and getEnvironment interpolate path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listEnvironmentsByResourceGroup(RESOURCE_GROUP);
    await client.listEnvironments();
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_ENVIRONMENTS_PATH);
    expect(calls[1]?.url.pathname).toBe(SUBSCRIPTION_ENVIRONMENTS_PATH);
  });

  test("getEnvironment returns the environment resource", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getEnvironment(ENV_PARAMS);
    expect(result.name).toBe(ENVIRONMENT_NAME);
    expect(result.properties?.status).toBe("Ready");
    expect(calls[0]?.url.pathname).toBe(ENVIRONMENT_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateEnvironment sends the PUT body as JSON and updateEnvironment uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT, 202));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.createOrUpdateEnvironment(ENV_PARAMS, { location: "westus", tags: { a: "b" } });
    await client.updateEnvironment(ENV_PARAMS, { properties: { dnsSuffix: "patched.example.net" } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { a: "b" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { dnsSuffix: "patched.example.net" } });
  });

  test("deleteEnvironment forwards forceDelete and tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.deleteEnvironment(ENV_PARAMS, { forceDelete: true });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.searchParams.get("forceDelete")).toBe("true");
  });

  test("capacities, vips and diagnostics map to their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/capacities/compute")) return json(CAPACITIES);
      if (url.pathname.endsWith("/capacities/virtualip")) return json(ADDRESS_RESPONSE);
      if (url.pathname.endsWith(`/${DIAGNOSTICS_NAME}`)) return json(DIAGNOSTICS[0]);
      return json(DIAGNOSTICS);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const capacities = await client.listCapacities(ENV_PARAMS);
    expect(capacities.value[0]?.workerSize).toBe("Medium");
    const vips = await client.listVips(ENV_PARAMS);
    expect(vips.serviceIpAddress).toBe("13.0.0.1");
    const diagnostics = await client.listDiagnostics(ENV_PARAMS);
    expect(diagnostics).toHaveLength(1);
    const item = await client.getDiagnosticsItem({ ...ENV_PARAMS, diagnosticsName: DIAGNOSTICS_NAME });
    expect(item.diagnosicsOutput).toBe("all good");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ENVIRONMENT_PATH}/capacities/compute`,
      `${ENVIRONMENT_PATH}/capacities/virtualip`,
      `${ENVIRONMENT_PATH}/diagnostics`,
      `${ENVIRONMENT_PATH}/diagnostics/${DIAGNOSTICS_NAME}`,
    ]);
  });

  test("metrics endpoints forward details and the odata $filter query", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listMetrics(ENV_PARAMS, { details: true, filter: "name.value eq 'CpuPercentage'" });
    await client.listMultiRoleMetrics(ENV_PARAMS, { timeGrain: "PT1M", details: false });
    await client.listWebWorkerMetrics(POOL_PARAMS, { filter: "startTime eq '2024-01-01'" });
    expect(calls[0]?.url.searchParams.get("details")).toBe("true");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name.value eq 'CpuPercentage'");
    expect(calls[0]?.url.pathname).toBe(`${ENVIRONMENT_PATH}/metrics`);
    expect(calls[1]?.url.searchParams.get("timeGrain")).toBe("PT1M");
    expect(calls[1]?.url.searchParams.get("details")).toBe("false");
    expect(calls[1]?.url.pathname).toBe(`${ENVIRONMENT_PATH}/multiRolePools/default/metrics`);
    expect(calls[2]?.url.pathname).toBe(`${WORKER_POOL_PATH}/metrics`);
  });

  test("metric definitions and skus return typed collections", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/skus")) return json(SKUS);
      if (url.pathname === `${ENVIRONMENT_PATH}/metricdefinitions`) return json(METRIC_DEFINITION);
      return json(RESOURCE_METRIC_DEFINITIONS);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const definitions = await client.listMetricDefinitions(ENV_PARAMS);
    expect(definitions.properties?.displayName).toBe("CPU Percentage");
    expect(calls[0]?.url.pathname).toBe(`${ENVIRONMENT_PATH}/metricdefinitions`);
    const resourceDefinitions = await client.listMultiRoleMetricDefinitions(ENV_PARAMS);
    expect(resourceDefinitions.value).toHaveLength(1);
    const skus = await client.listWorkerPoolSkus(POOL_PARAMS);
    expect(skus.value[0]?.sku?.tier).toBe("Isolated");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ENVIRONMENT_PATH}/metricdefinitions`,
      `${ENVIRONMENT_PATH}/multiRolePools/default/metricdefinitions`,
      `${WORKER_POOL_PATH}/skus`,
    ]);
  });

  test("worker pool reads and writes hit the worker pool resource", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/workerPools") ? json(WORKER_POOL_LIST) : json(WORKER_POOL_RESOURCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const pools = await client.listWorkerPools(ENV_PARAMS);
    expect(pools.value).toHaveLength(1);
    const pool = await client.getWorkerPool(POOL_PARAMS);
    expect(pool.properties?.workerCount).toBe(2);
    await client.updateWorkerPool(POOL_PARAMS, { properties: { workerCount: 3 } });
    await client.createOrUpdateWorkerPool(POOL_PARAMS, { properties: { workerCount: 4 } });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PATCH", "PUT"]);
    expect(calls.every((call) => call.url.pathname.startsWith(`${ENVIRONMENT_PATH}/workerPools`))).toBe(true);
  });

  test("operations, reboot, resume, suspend and usages dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/operations")) return json(OPERATIONS);
      if (url.pathname.endsWith("/usages")) return json(USAGES);
      if (url.pathname.endsWith("/reboot")) return new Response(null, { status: 202 });
      return json({ value: [] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const operations = await client.listOperations(ENV_PARAMS);
    expect(operations[0]?.status).toBe("Succeeded");
    await client.reboot(ENV_PARAMS);
    const resumed = await client.resume(ENV_PARAMS);
    expect(resumed.value).toEqual([]);
    const suspended = await client.suspend(ENV_PARAMS);
    expect(suspended.value).toEqual([]);
    const usages = await client.listUsages(ENV_PARAMS);
    expect(usages.value).toHaveLength(1);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "POST", "POST", "GET"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEnvironment(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listEnvironments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getEnvironment(ENV_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listEnvironments()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/hostingEnvironments")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listEnvironments({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getEnvironment(ENV_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("ase_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ENVIRONMENT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "ase_list");
    if (!tool) {
      throw new Error("ase_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ENVIRONMENT_LIST));
  });

  test("ase_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("ase_get", {
      resourceGroupName: RESOURCE_GROUP,
      name: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ase_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: ENVIRONMENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("ase_create_or_update, ase_update and ase_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ENVIRONMENT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, name: ENVIRONMENT_NAME };
    const created = await server.callTool("ase_create_or_update", {
      ...base,
      environment: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ENVIRONMENT_NAME);
    const updated = await server.callTool("ase_update", {
      ...base,
      environment: { properties: { dnsSuffix: "patched.example.net" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("ase_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("worker pool tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/skus")
        ? json(SKUS)
        : url.pathname.endsWith("/workerPools")
          ? json(WORKER_POOL_LIST)
          : json(WORKER_POOL_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const env = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, name: ENVIRONMENT_NAME };
    const base = { ...env, workerPoolName: WORKER_POOL };
    const pools = await server.callTool("ase_list_worker_pools", env);
    expect(pools.isError).toBeUndefined();
    const pool = await server.callTool("ase_get_worker_pool", base);
    expect(pool.isError).toBeUndefined();
    const skus = await server.callTool("ase_list_worker_pool_skus", base);
    expect(skus.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ENVIRONMENT_PATH}/workerPools`,
      WORKER_POOL_PATH,
      `${WORKER_POOL_PATH}/skus`,
    ]);
  });

  test("multi-role instance and web worker tools target the nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/metrics") ? json(METRICS) : json(RESOURCE_METRIC_DEFINITIONS)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("ase_list_multi_role_pool_instance_metrics", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: ENVIRONMENT_NAME,
      instance: INSTANCE,
    });
    await server.callTool("ase_list_worker_pool_instance_metric_definitions", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: ENVIRONMENT_NAME,
      workerPoolName: WORKER_POOL,
      instance: INSTANCE,
    });
    await server.callTool("ase_list_web_worker_metrics", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: ENVIRONMENT_NAME,
      workerPoolName: WORKER_POOL,
      details: true,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ENVIRONMENT_PATH}/multiRolePools/default/instances/${INSTANCE}/metrics`,
      `${WORKER_POOL_PATH}/instances/${INSTANCE}/metricdefinitions`,
      `${WORKER_POOL_PATH}/metrics`,
    ]);
    expect(calls[2]?.url.searchParams.get("details")).toBe("true");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-web-appserviceenvironments-2016-09-01-swagger");
  });
});
