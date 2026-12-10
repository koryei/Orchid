import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EventHubConsumerGroupInfo,
  type EventHubConsumerGroupsListResult,
  type FetchLike,
  type IotHubDescription,
  type IotHubDescriptionListResult,
  type IotHubQuotaMetricInfoListResult,
  type IotHubSkuDescriptionListResult,
  type JobResponse,
  type RegistryStatistics,
  type SharedAccessSignatureAuthorizationRuleListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./patch";

const SUBSCRIPTION_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const HUB_NAME = "hub-orchid";

const HUB: IotHubDescription = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Devices/IotHubs/${HUB_NAME}`,
  location: "westus",
  name: HUB_NAME,
  resourcegroup: RESOURCE_GROUP,
  subscriptionid: SUBSCRIPTION_ID,
  sku: { capacity: 1, name: "S1", tier: "Standard" },
  properties: { hostName: `${HUB_NAME}.azure-devices.net`, provisioningState: "Succeeded" },
};

const HUB_LIST: IotHubDescriptionListResult = {
  nextLink: "https://management.azure.com/next",
  value: [HUB],
};

const STATS: RegistryStatistics = {
  disabledDeviceCount: 2,
  enabledDeviceCount: 7,
  totalDeviceCount: 9,
};

const CONSUMER_GROUP: EventHubConsumerGroupInfo = {
  id: "events/$Default",
  name: "$Default",
  tags: { origin: "sdk" },
};

const JOB: JobResponse = {
  jobId: "job-1",
  status: "completed",
  type: "export",
  startTimeUtc: "Mon, 01 Jan 2024 00:00:00 GMT",
};

const HUB_PARAMS = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  resourceName: HUB_NAME,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBySubscription hits the subscription hubs path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceListBySubscription({ subscriptionId: SUBSCRIPTION_ID });
    expect(result).toEqual(HUB_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Devices/IotHubs`);
    expect(url.searchParams.get("api-version")).toBe("2017-01-19");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const client = createClient({ fetch });
    await client.iotHubResourceListByResourceGroup({
      subscriptionId: SUBSCRIPTION_ID,
      resourceGroupName: "rg with space",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/rg%20with%20space/providers/Microsoft.Devices/IotHubs`
    );
  });

  test("get uses GET on the hub path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.iotHubResourceGet(HUB_PARAMS);
    expect(result).toEqual(HUB);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Devices/IotHubs/${HUB_NAME}`
    );
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceCreateOrUpdate({ ...HUB_PARAMS, body: HUB });
    expect(result.sku.name).toBe("S1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("delete issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceDelete(HUB_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("checkNameAvailability posts the OperationInputs body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: false, reason: "AlreadyExists" }));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceCheckNameAvailability({
      subscriptionId: SUBSCRIPTION_ID,
      body: { Name: HUB_NAME },
    });
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Devices/checkNameAvailability`
    );
  });

  test("getKeysForKeyName targets the IotHubKeys listkeys path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ keyName: "iothubowner", rights: "RegistryWrite, ServiceConnect" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceGetKeysForKeyName({ ...HUB_PARAMS, keyName: "iothubowner" });
    expect(result.keyName).toBe("iothubowner");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Devices/IotHubs/${HUB_NAME}/IotHubKeys/iothubowner/listkeys`
    );
  });

  test("getStats returns registry statistics", async () => {
    const { fetch, calls } = mockFetch(() => json(STATS));
    const client = new OrchidClient({ fetch });
    expect(await client.iotHubResourceGetStats(HUB_PARAMS)).toEqual(STATS);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/IotHubStats")).toBe(true);
  });

  test("consumer group CRUD covers all verbs", async () => {
    const listPayload: EventHubConsumerGroupsListResult = { value: ["$Default", "sdk"] };
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/ConsumerGroups")) return json(listPayload);
      return json(CONSUMER_GROUP);
    });
    const client = new OrchidClient({ fetch });
    const params = { ...HUB_PARAMS, eventHubEndpointName: "events", name: "$Default" };
    expect(await client.iotHubResourceListEventHubConsumerGroups(params)).toEqual(listPayload);
    expect(await client.iotHubResourceGetEventHubConsumerGroup(params)).toEqual(CONSUMER_GROUP);
    expect(await client.iotHubResourceCreateEventHubConsumerGroup(params)).toEqual(CONSUMER_GROUP);
    expect(await client.iotHubResourceDeleteEventHubConsumerGroup(params)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Devices/IotHubs/${HUB_NAME}/eventHubEndpoints/events/ConsumerGroups/%24Default`
    );
  });

  test("export and import devices post their request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = new OrchidClient({ fetch });
    expect(
      await client.iotHubResourceExportDevices({
        ...HUB_PARAMS,
        body: { ExportBlobContainerUri: "https://blob/export", ExcludeKeys: false },
      })
    ).toEqual(JOB);
    expect(
      await client.iotHubResourceImportDevices({
        ...HUB_PARAMS,
        body: { InputBlobContainerUri: "https://blob/in", OutputBlobContainerUri: "https://blob/out" },
      })
    ).toEqual(JOB);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/exportDevices")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/importDevices")).toBe(true);
  });

  test("jobs list and get use the job paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [JOB] }));
    const client = new OrchidClient({ fetch });
    await client.iotHubResourceListJobs(HUB_PARAMS);
    await client.iotHubResourceGetJob({ ...HUB_PARAMS, jobId: "job 1" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/jobs")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/jobs/job%201")).toBe(true);
  });

  test("listKeys, quotaMetrics and skus target their own paths", async () => {
    const keys: SharedAccessSignatureAuthorizationRuleListResult = {
      value: [{ keyName: "owner", rights: "RegistryRead" }],
    };
    const quotaMetrics: IotHubQuotaMetricInfoListResult = { value: [{ Name: "devices", MaxValue: 10 }] };
    const skus: IotHubSkuDescriptionListResult = {
      value: [
        {
          capacity: { default: 1, maximum: 200, minimum: 1, scaleType: "Manual" },
          resourceType: "Microsoft.Devices/IotHubs",
          sku: { capacity: 1, name: "S1", tier: "Standard" },
        },
      ],
    };
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listkeys")) return json(keys);
      if (url.pathname.endsWith("/quotaMetrics")) return json(quotaMetrics);
      return json(skus);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.iotHubResourceListKeys(HUB_PARAMS)).toEqual(keys);
    expect(await client.iotHubResourceGetQuotaMetrics(HUB_PARAMS)).toEqual(quotaMetrics);
    expect(await client.iotHubResourceGetValidSkus(HUB_PARAMS)).toEqual(skus);
    expect(calls.map((call) => new URL(call.url).pathname.split("/").pop())).toEqual([
      "listkeys",
      "quotaMetrics",
      "skus",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(STATS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.iotHubResourceGetStats(HUB_PARAMS)).resolves.toEqual(STATS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .iotHubResourceListBySubscription({ subscriptionId: SUBSCRIPTION_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.iotHubResourceListBySubscription({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.iotHubResourceListBySubscription({ subscriptionId: SUBSCRIPTION_ID })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() =>
      client.iotHubResourceGet({ subscriptionId: "", resourceGroupName: RESOURCE_GROUP, resourceName: HUB_NAME })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.iotHubResourceListBySubscription({ subscriptionId: SUBSCRIPTION_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(HUB_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "iot_hub_resource_list_by_subscription");
    if (!tool) {
      throw new Error("iot_hub_resource_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HUB_LIST));
  });

  test("get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ Code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("iot_hub_resource_get", { subscriptionId: SUBSCRIPTION_ID });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("iot_hub_resource_get", HUB_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update validates the nested body schema", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("iot_hub_resource_create_or_update", {
      ...HUB_PARAMS,
      body: { location: "westus" },
    });
    expect(bad.isError).toBe(true);
    const ok = await server.callTool("iot_hub_resource_create_or_update", { ...HUB_PARAMS, body: HUB });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("get_stats returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(STATS)).fetch }));
    const ok = await server.callTool("iot_hub_resource_get_stats", HUB_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(STATS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });

  test("delete_event_hub_consumer_group deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "iot_hub_resource_delete_event_hub_consumer_group");
    if (!tool) {
      throw new Error("iot_hub_resource_delete_event_hub_consumer_group tool missing");
    }
    const result = await tool.handler({
      ...HUB_PARAMS,
      eventHubEndpointName: "events",
      name: "$Default",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
