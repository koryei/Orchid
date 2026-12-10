import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EnvironmentResource,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RESOURCE_GROUP = "rg1";
const ENVIRONMENT_NAME = "env1";
const ACCESS_POLICY_NAME = "ap1";
const EVENT_SOURCE_NAME = "es1";
const REFERENCE_DATA_SET_NAME = "rds1";

const ENVIRONMENT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.TimeSeriesInsights/environments/${ENVIRONMENT_NAME}`;

const ENVIRONMENT: EnvironmentResource = {
  id: ENVIRONMENT_PATH,
  kind: "Standard",
  location: "West US",
  name: ENVIRONMENT_NAME,
  properties: { dataRetentionTime: "P31D", provisioningState: "Succeeded" },
  sku: { capacity: 1, name: "S1" },
  tags: {},
  type: "Microsoft.TimeSeriesInsights/Environments",
};

const ENVIRONMENT_LIST = { value: [ENVIRONMENT] };
const ACCESS_POLICY = {
  id: `${ENVIRONMENT_PATH}/accessPolicies/${ACCESS_POLICY_NAME}`,
  name: ACCESS_POLICY_NAME,
  properties: { description: "some description", principalObjectId: "aGuid", roles: ["Reader"] },
  type: "Microsoft.TimeSeriesInsights/Environments/AccessPolicies",
};
const ACCESS_POLICY_LIST = { value: [ACCESS_POLICY] };
const EVENT_SOURCE = {
  id: `${ENVIRONMENT_PATH}/eventSources/${EVENT_SOURCE_NAME}`,
  kind: "Microsoft.EventHub",
  location: "West US",
  name: EVENT_SOURCE_NAME,
  properties: {
    consumerGroupName: "cgn",
    eventHubName: "ehn",
    eventSourceResourceId: "somePathInArm",
    keyName: "managementKey",
    provisioningState: "Succeeded",
    serviceBusNamespace: "sbn",
  },
  tags: {},
  type: "Microsoft.TimeSeriesInsights/Environments/EventSources",
};
const EVENT_SOURCE_LIST = { value: [EVENT_SOURCE] };
const REFERENCE_DATA_SET = {
  id: `${ENVIRONMENT_PATH}/referenceDataSets/${REFERENCE_DATA_SET_NAME}`,
  location: "West US",
  name: REFERENCE_DATA_SET_NAME,
  properties: { keyProperties: [{ name: "DeviceId1", type: "String" }], provisioningState: "Succeeded" },
  tags: {},
  type: "Microsoft.TimeSeriesInsights/Environments/ReferenceDataSets",
};
const REFERENCE_DATA_SET_LIST = { value: [REFERENCE_DATA_SET] };
const OPERATIONS = {
  value: [
    {
      display: { provider: "Microsoft Time Series Insights", resource: "Environment" },
      name: "Microsoft.TimeSeriesInsights/environments/read",
    },
  ],
};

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
    calls.push({
      url,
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

const ENVIRONMENT_PARAMS = { resourceGroupName: RESOURCE_GROUP, environmentName: ENVIRONMENT_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(22);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(22);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("ReferenceDataSets_CreateOrUpdate");
  });
});

describe("OrchidClient", () => {
  test("listOperations requests the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.TimeSeriesInsights/environments/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.TimeSeriesInsights/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-08-15-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("lists environments by subscription and resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listEnvironmentsBySubscription();
    await client.listEnvironmentsByResourceGroup(RESOURCE_GROUP);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.TimeSeriesInsights/environments`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.TimeSeriesInsights/environments`
    );
  });

  test("gets, creates, updates and deletes an environment", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      return json(ENVIRONMENT, init?.method === "PUT" ? 201 : 200);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getEnvironment(ENVIRONMENT_PARAMS, "status");
    expect(fetched.name).toBe(ENVIRONMENT_NAME);
    await client.createOrUpdateEnvironment(ENVIRONMENT_PARAMS, {
      kind: "Standard",
      location: "West US",
      sku: { capacity: 1, name: "S1" },
      properties: { dataRetentionTime: "P31D" },
    });
    await client.updateEnvironment(ENVIRONMENT_PARAMS, { sku: { capacity: 2, name: "S1" } });
    await client.deleteEnvironment(ENVIRONMENT_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("status");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}").kind).toBe("Standard");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ sku: { capacity: 2, name: "S1" } });
  });

  test("manages access policies", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (init?.method === "GET" && calls.length === 1) return json(ACCESS_POLICY_LIST);
      return json(ACCESS_POLICY);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { ...ENVIRONMENT_PARAMS, accessPolicyName: ACCESS_POLICY_NAME };
    const listed = await client.listAccessPolicies(ENVIRONMENT_PARAMS);
    expect(listed.value?.[0]?.name).toBe(ACCESS_POLICY_NAME);
    await client.getAccessPolicy(params);
    await client.createOrUpdateAccessPolicy(params, { properties: { roles: ["Reader"] } });
    await client.updateAccessPolicy(params, { properties: { description: "updated" } });
    await client.deleteAccessPolicy(params);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ENVIRONMENT_PATH}/accessPolicies`,
      `${ENVIRONMENT_PATH}/accessPolicies/${ACCESS_POLICY_NAME}`,
      `${ENVIRONMENT_PATH}/accessPolicies/${ACCESS_POLICY_NAME}`,
      `${ENVIRONMENT_PATH}/accessPolicies/${ACCESS_POLICY_NAME}`,
      `${ENVIRONMENT_PATH}/accessPolicies/${ACCESS_POLICY_NAME}`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("manages event sources", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (init?.method === "GET" && calls.length === 1) return json(EVENT_SOURCE_LIST);
      return json(EVENT_SOURCE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { ...ENVIRONMENT_PARAMS, eventSourceName: EVENT_SOURCE_NAME };
    const listed = await client.listEventSources(ENVIRONMENT_PARAMS);
    expect(listed.value?.[0]?.kind).toBe("Microsoft.EventHub");
    await client.getEventSource(params);
    await client.createOrUpdateEventSource(params, {
      kind: "Microsoft.EventHub",
      location: "West US",
      properties: {
        consumerGroupName: "cgn",
        eventHubName: "ehn",
        eventSourceResourceId: "somePathInArm",
        keyName: "managementKey",
        serviceBusNamespace: "sbn",
        sharedAccessKey: "sak",
      },
    });
    await client.updateEventSource(params, { tags: { someKey: "someValue" } });
    await client.deleteEventSource(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[2]?.url.pathname).toBe(`${ENVIRONMENT_PATH}/eventSources/${EVENT_SOURCE_NAME}`);
  });

  test("manages reference data sets", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (init?.method === "GET" && calls.length === 1) return json(REFERENCE_DATA_SET_LIST);
      return json(REFERENCE_DATA_SET);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { ...ENVIRONMENT_PARAMS, referenceDataSetName: REFERENCE_DATA_SET_NAME };
    const listed = await client.listReferenceDataSets(ENVIRONMENT_PARAMS);
    expect(listed.value?.[0]?.name).toBe(REFERENCE_DATA_SET_NAME);
    await client.getReferenceDataSet(params);
    await client.createOrUpdateReferenceDataSet(params, {
      location: "West US",
      properties: { keyProperties: [{ name: "DeviceId1", type: "String" }] },
    });
    await client.updateReferenceDataSet(params, { tags: { someKey: "someValue" } });
    await client.deleteReferenceDataSet(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ tags: { someKey: "someValue" } });
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getEnvironment(ENVIRONMENT_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getEnvironment(ENVIRONMENT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listOperations()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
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
    await client.getEnvironment(ENVIRONMENT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("environments_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ENVIRONMENT));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "environments_get");
    if (!tool) {
      throw new Error("environments_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENVIRONMENT_NAME,
      expand: "status",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ENVIRONMENT));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("environments_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("environments_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENVIRONMENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ENVIRONMENT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, environmentName: ENVIRONMENT_NAME };
    const created = await server.callTool("environments_create_or_update", {
      ...base,
      environment: {
        kind: "Standard",
        location: "West US",
        sku: { capacity: 1, name: "S1" },
        properties: { dataRetentionTime: "P31D" },
      },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ENVIRONMENT_NAME);
    const updated = await server.callTool("environments_update", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("environments_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("nested resource tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/accessPolicies")) return json(ACCESS_POLICY_LIST);
      if (url.pathname.endsWith("/eventSources")) return json(EVENT_SOURCE_LIST);
      if (url.pathname.endsWith("/referenceDataSets")) return json(REFERENCE_DATA_SET_LIST);
      return json(ENVIRONMENT_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, environmentName: ENVIRONMENT_NAME };
    await server.callTool("access_policies_list_by_environment", base);
    await server.callTool("event_sources_list_by_environment", base);
    await server.callTool("reference_data_sets_list_by_environment", base);
    await server.callTool("environments_list_by_subscription", { subscriptionId: SUB_ID });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ENVIRONMENT_PATH}/accessPolicies`,
      `${ENVIRONMENT_PATH}/eventSources`,
      `${ENVIRONMENT_PATH}/referenceDataSets`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.TimeSeriesInsights/environments`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
