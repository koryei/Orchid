import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TimeSeriesInsightsClient,
  createClient,
  type FetchLike,
  type ReferenceDataSetCreateOrUpdateParameters,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const ENVIRONMENT = "env1";
const BASE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments";
const BASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.TimeSeriesInsights/environments`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.TimeSeriesInsights/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments",
      `GET ${BASE_TEMPLATE}`,
      `DELETE ${BASE_TEMPLATE}/{environmentName}`,
      `GET ${BASE_TEMPLATE}/{environmentName}`,
      `PATCH ${BASE_TEMPLATE}/{environmentName}`,
      `PUT ${BASE_TEMPLATE}/{environmentName}`,
      `GET ${BASE_TEMPLATE}/{environmentName}/accessPolicies`,
      `DELETE ${BASE_TEMPLATE}/{environmentName}/accessPolicies/{accessPolicyName}`,
      `GET ${BASE_TEMPLATE}/{environmentName}/accessPolicies/{accessPolicyName}`,
      `PATCH ${BASE_TEMPLATE}/{environmentName}/accessPolicies/{accessPolicyName}`,
      `PUT ${BASE_TEMPLATE}/{environmentName}/accessPolicies/{accessPolicyName}`,
      `GET ${BASE_TEMPLATE}/{environmentName}/eventSources`,
      `DELETE ${BASE_TEMPLATE}/{environmentName}/eventSources/{eventSourceName}`,
      `GET ${BASE_TEMPLATE}/{environmentName}/eventSources/{eventSourceName}`,
      `PATCH ${BASE_TEMPLATE}/{environmentName}/eventSources/{eventSourceName}`,
      `PUT ${BASE_TEMPLATE}/{environmentName}/eventSources/{eventSourceName}`,
      `GET ${BASE_TEMPLATE}/{environmentName}/referenceDataSets`,
      `DELETE ${BASE_TEMPLATE}/{environmentName}/referenceDataSets/{referenceDataSetName}`,
      `GET ${BASE_TEMPLATE}/{environmentName}/referenceDataSets/{referenceDataSetName}`,
      `PATCH ${BASE_TEMPLATE}/{environmentName}/referenceDataSets/{referenceDataSetName}`,
      `PUT ${BASE_TEMPLATE}/{environmentName}/referenceDataSets/{referenceDataSetName}`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(22);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TimeSeriesInsightsClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.TimeSeriesInsights/environments/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new TimeSeriesInsightsClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.TimeSeriesInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-02-28-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listEnvironmentsBySubscription and byResourceGroup build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listEnvironmentsBySubscription(SUBSCRIPTION);
    await client.listEnvironmentsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.TimeSeriesInsights/environments`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(BASE_PATH);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2017-02-28-preview");
  });

  test("getEnvironment encodes path parameters and deleteEnvironment resolves on 204", async () => {
    const environment = { name: ENVIRONMENT, location: "West US", type: "Microsoft.TimeSeriesInsights/Environments" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(environment) : new Response(null, { status: 204 })
    );
    const client = new TimeSeriesInsightsClient({ fetch });
    const result = await client.getEnvironment(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT);
    expect(result).toEqual(environment);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/${ENVIRONMENT}`);
    await expect(client.deleteEnvironment(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("createOrUpdateEnvironment sends the JSON body for PUT", async () => {
    const body = {
      location: "West US",
      sku: { name: "S1" as const, capacity: 1 },
      properties: { dataRetentionTime: "P31D" },
    };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: ENVIRONMENT }));
    const client = new TimeSeriesInsightsClient({ fetch });
    const created = await client.createOrUpdateEnvironment(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT, body);
    expect(created.name).toBe(ENVIRONMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateEnvironment uses PATCH and listAccessPolicies returns the envelope", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: ENVIRONMENT, location: "West US" }) : json({ value: [{ name: "ap1" }] })
    );
    const client = new TimeSeriesInsightsClient({ fetch });
    await client.updateEnvironment(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT, {
      sku: { name: "S2", capacity: 2 },
    });
    expect(calls[0]?.method).toBe("PATCH");
    const policies = await client.listAccessPolicies(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT);
    expect(policies.value).toEqual([{ name: "ap1" }]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE_PATH}/${ENVIRONMENT}/accessPolicies`);
  });

  test("reference data set createOrUpdate forwards key properties", async () => {
    const body: ReferenceDataSetCreateOrUpdateParameters = {
      location: "West US",
      properties: { keyProperties: [{ name: "DeviceId1", type: "String" }] },
    };
    const { fetch, calls } = mockFetch(() => json({ name: "rds1", location: "West US" }));
    const client = new TimeSeriesInsightsClient({ fetch });
    await client.createOrUpdateReferenceDataSet(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT, "rds1", body);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE_PATH}/${ENVIRONMENT}/referenceDataSets/rds1`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const eventSources = {
      value: [{ name: "es1", location: "West US", kind: "Microsoft.EventHub" as const }],
    };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(eventSources)
    );
    const client = new TimeSeriesInsightsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listEventSources(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT)).resolves.toEqual(
      eventSources
    );
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new TimeSeriesInsightsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .listEventSources(SUBSCRIPTION, RESOURCE_GROUP, ENVIRONMENT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new TimeSeriesInsightsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getEnvironment(SUBSCRIPTION, "..", ENVIRONMENT)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new TimeSeriesInsightsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new TimeSeriesInsightsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new TimeSeriesInsightsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("environments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new TimeSeriesInsightsClient({ fetch }));
    const invalid = await server.callTool("environments_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENVIRONMENT,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("environments_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENVIRONMENT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("access_policies_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ap1" }));
    const server = createMcpServer(new TimeSeriesInsightsClient({ fetch }));
    const result = await server.callTool("access_policies_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENVIRONMENT,
      accessPolicyName: "ap1",
      body: { properties: { roles: ["Reader"], principalObjectId: "aGuid" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { roles: ["Reader"], principalObjectId: "aGuid" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });
});
