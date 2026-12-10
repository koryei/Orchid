import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EnvironmentCreateOrUpdateParameters,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCESS_POLICY_LIST,
  ACCESS_POLICY_NAME,
  ACCESS_POLICY_PATH,
  API_VERSION,
  ENVIRONMENT,
  ENVIRONMENT_LIST,
  ENVIRONMENT_PATH,
  ENV_NAME,
  EVENT_SOURCE_LIST,
  EVENT_SOURCE_NAME,
  EVENT_SOURCE_PATH,
  OPERATION_LIST,
  REFERENCE_DATA_SET_LIST,
  REFERENCE_DATA_SET_NAME,
  REFERENCE_DATA_SET_PATH,
  RESOURCE_GROUP,
  SUB_ID,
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

const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME } as const;
const ENV_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`;

describe("SDK endpoint manifest", () => {
  test("covers all 22 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(22);
    expect(keys).toContain("GET /providers/Microsoft.TimeSeriesInsights/operations");
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments`);
    expect(keys).toContain(`PUT ${ENV_TEMPLATE}/accessPolicies/{accessPolicyName}`);
    expect(keys).toContain(`DELETE ${ENV_TEMPLATE}/referenceDataSets/{referenceDataSetName}`);
    expect(keys).toContain(`PATCH ${ENV_TEMPLATE}/eventSources/{eventSourceName}`);
  });
});

describe("OrchidClient", () => {
  test("operationsList and environmentsListBySubscription hit the documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("/operations") ? json(OPERATION_LIST) : json(ENVIRONMENT_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "token-123" });
    const operations = await client.operationsList();
    expect(operations.value?.[0]?.name).toBe("Microsoft.TimeSeriesInsights/environments/read");
    const environments = await client.environmentsListBySubscription();
    expect(environments.value?.[0]?.name).toBe(ENV_NAME);
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.TimeSeriesInsights/operations");
    expect(calls[1]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.TimeSeriesInsights/environments`);
    expect(calls[1]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[1]?.headers.get("Accept")).toBe("application/json");
  });

  test("environmentsGet interpolates the path and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const environment = await client.environmentsGet(ENV_PARAMS, { expand: "status" });
    expect(environment.sku).toEqual({ name: "S1", capacity: 1 });
    expect(calls[0]?.url.pathname).toBe(ENVIRONMENT_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("status");
    expect(calls[0]?.method).toBe("GET");
  });

  test("environmentsCreateOrUpdate sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(ENVIRONMENT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body: EnvironmentCreateOrUpdateParameters = {
      location: "westus",
      sku: { name: "S1", capacity: 1 },
      properties: { dataRetentionTime: "P31D" },
    };
    const created = await client.environmentsCreateOrUpdate(ENV_PARAMS, body);
    expect(created.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("environmentsUpdate uses PATCH and environmentsDelete tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ENVIRONMENT, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.environmentsUpdate(ENV_PARAMS, { tags: { a: "b" } });
    expect(updated.name).toBe(ENV_NAME);
    const deleted = await client.environmentsDelete(ENV_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(ENVIRONMENT_PATH);
  });

  test("access policy, event source and reference data set listings resolve nested paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/accessPolicies")) return json(ACCESS_POLICY_LIST);
      if (url.pathname.endsWith("/eventSources")) return json(EVENT_SOURCE_LIST);
      return json(REFERENCE_DATA_SET_LIST);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const policies = await client.accessPoliciesListByEnvironment(ENV_PARAMS);
    expect(policies.value?.[0]?.properties?.roles).toEqual(["Reader"]);
    const sources = await client.eventSourcesListByEnvironment(ENV_PARAMS);
    expect(sources.value?.[0]?.kind).toBe("Microsoft.EventHub");
    const sets = await client.referenceDataSetsListByEnvironment(ENV_PARAMS);
    expect(sets.value?.[0]?.properties?.keyProperties).toHaveLength(2);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ENVIRONMENT_PATH}/accessPolicies`,
      `${ENVIRONMENT_PATH}/eventSources`,
      `${ENVIRONMENT_PATH}/referenceDataSets`,
    ]);
  });

  test("nested get/write/delete methods map to their endpoint templates", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ properties: { roles: ["Reader"] } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.accessPoliciesGet({ ...ENV_PARAMS, accessPolicyName: ACCESS_POLICY_NAME });
    await client.accessPoliciesCreateOrUpdate(
      { ...ENV_PARAMS, accessPolicyName: ACCESS_POLICY_NAME },
      { properties: { roles: ["Contributor"] } }
    );
    await client.accessPoliciesUpdate(
      { ...ENV_PARAMS, accessPolicyName: ACCESS_POLICY_NAME },
      { properties: { description: "updated" } }
    );
    await client.accessPoliciesDelete({ ...ENV_PARAMS, accessPolicyName: ACCESS_POLICY_NAME });
    await client.eventSourcesGet({ ...ENV_PARAMS, eventSourceName: EVENT_SOURCE_NAME });
    await client.eventSourcesDelete({ ...ENV_PARAMS, eventSourceName: EVENT_SOURCE_NAME });
    await client.referenceDataSetsGet({ ...ENV_PARAMS, referenceDataSetName: REFERENCE_DATA_SET_NAME });
    await client.referenceDataSetsDelete({ ...ENV_PARAMS, referenceDataSetName: REFERENCE_DATA_SET_NAME });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${ACCESS_POLICY_PATH}`,
      `PUT ${ACCESS_POLICY_PATH}`,
      `PATCH ${ACCESS_POLICY_PATH}`,
      `DELETE ${ACCESS_POLICY_PATH}`,
      `GET ${EVENT_SOURCE_PATH}`,
      `DELETE ${EVENT_SOURCE_PATH}`,
      `GET ${REFERENCE_DATA_SET_PATH}`,
      `DELETE ${REFERENCE_DATA_SET_PATH}`,
    ]);
    expect(calls[1]?.body).toBe(JSON.stringify({ properties: { roles: ["Contributor"] } }));
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ENVIRONMENT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted and does not retry 404", async () => {
    const flaky = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch: flaky.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.environmentsListBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(flaky.calls).toHaveLength(2);

    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const strict = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(strict.operationsList()).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/providers/Microsoft.TimeSeriesInsights/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(OPERATION_LIST));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "value\r\nInjected: yes" },
    });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.environmentsListBySubscription({ signal: controller.signal })).rejects.toThrow("aborted");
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
    await client.environmentsGet(ENV_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("environments_list_by_subscription handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ENVIRONMENT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "environments_list_by_subscription");
    if (!tool) {
      throw new Error("environments_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ENVIRONMENT_LIST));
  });

  test("environments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("environments_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENV_NAME,
      surprise: true,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("environments_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      environmentName: ENV_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  describe("write tools round-trip through the SDK", () => {
    test("access policies create, update and delete", async () => {
      const { fetch, calls } = mockFetch((_url, init) =>
        init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ properties: { roles: ["Reader"] } })
      );
      const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
      const base = {
        subscriptionId: SUB_ID,
        resourceGroupName: RESOURCE_GROUP,
        environmentName: ENV_NAME,
        accessPolicyName: ACCESS_POLICY_NAME,
      };
      const created = await server.callTool("access_policies_create_or_update", {
        ...base,
        body: { properties: { roles: ["Reader"], principalObjectId: "aGuid" } },
      });
      expect(created.isError).toBeUndefined();
      const updated = await server.callTool("access_policies_update", {
        ...base,
        body: { properties: { description: "updated" } },
      });
      expect(updated.isError).toBeUndefined();
      const deleted = await server.callTool("access_policies_delete", base);
      expect(deleted.isError).toBeUndefined();
      expect(deleted.content[0]?.text).toBe("null");
      expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    });

    test("environments create and update send typed bodies", async () => {
      const { fetch, calls } = mockFetch(() => json(ENVIRONMENT));
      const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
      const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME };
      const created = await server.callTool("environments_create_or_update", {
        ...base,
        body: {
          location: "westus",
          sku: { name: "S1", capacity: 1 },
          properties: { dataRetentionTime: "P31D" },
        },
      });
      expect(created.isError).toBeUndefined();
      const updated = await server.callTool("environments_update", {
        ...base,
        body: { tags: { a: "b" }, properties: { storageLimitExceededBehavior: "PauseIngress" } },
      });
      expect(updated.isError).toBeUndefined();
      expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
      expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
        location: "westus",
        sku: { name: "S1", capacity: 1 },
        properties: { dataRetentionTime: "P31D" },
      });
    });

    test("event sources create and update dispatch the right payloads", async () => {
      const { fetch, calls } = mockFetch(() => json({ kind: "Microsoft.EventHub", location: "westus" }));
      const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
      const base = {
        subscriptionId: SUB_ID,
        resourceGroupName: RESOURCE_GROUP,
        environmentName: ENV_NAME,
        eventSourceName: EVENT_SOURCE_NAME,
      };
      const created = await server.callTool("event_sources_create_or_update", {
        ...base,
        kind: "Microsoft.EventHub",
        location: "westus",
        properties: {
          eventSourceResourceId: "somePathInArm",
          serviceBusNamespace: "sbn",
          eventHubName: "ehn",
          consumerGroupName: "cgn",
          keyName: "managementKey",
          sharedAccessKey: "shared-key",
        },
      });
      expect(created.isError).toBeUndefined();
      const updated = await server.callTool("event_sources_update", {
        ...base,
        properties: { timestampPropertyName: "someOtherTimestampProperty" },
      });
      expect(updated.isError).toBeUndefined();
      expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
      const putBody = JSON.parse(calls[0]?.body ?? "{}");
      expect(putBody.kind).toBe("Microsoft.EventHub");
      expect(putBody.properties.eventHubName).toBe("ehn");
      expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
        properties: { timestampPropertyName: "someOtherTimestampProperty" },
      });
    });

    test("reference data sets create and update dispatch the right payloads", async () => {
      const { fetch, calls } = mockFetch(() => json({ location: "westus" }));
      const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
      const base = {
        subscriptionId: SUB_ID,
        resourceGroupName: RESOURCE_GROUP,
        environmentName: ENV_NAME,
        referenceDataSetName: REFERENCE_DATA_SET_NAME,
      };
      const created = await server.callTool("reference_data_sets_create_or_update", {
        ...base,
        location: "westus",
        properties: { keyProperties: [{ name: "DeviceId1", type: "String" }] },
      });
      expect(created.isError).toBeUndefined();
      const updated = await server.callTool("reference_data_sets_update", {
        ...base,
        tags: { someKey: "someValue" },
      });
      expect(updated.isError).toBeUndefined();
      expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
      expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { someKey: "someValue" } });
    });
  });

  test("list tools dispatch to the collection endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/eventSources")) return json(EVENT_SOURCE_LIST);
      if (url.pathname.endsWith("/referenceDataSets")) return json(REFERENCE_DATA_SET_LIST);
      return json(ACCESS_POLICY_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME };
    const policies = await server.callTool("access_policies_list_by_environment", base);
    expect(policies.isError).toBeUndefined();
    const sources = await server.callTool("event_sources_list_by_environment", base);
    expect(sources.isError).toBeUndefined();
    const sets = await server.callTool("reference_data_sets_list_by_environment", base);
    expect(sets.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ENVIRONMENT_PATH}/accessPolicies`,
      `${ENVIRONMENT_PATH}/eventSources`,
      `${ENVIRONMENT_PATH}/referenceDataSets`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
