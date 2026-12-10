import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CERT_NAME,
  CERT_PATH,
  CERTIFICATE,
  CERTIFICATES,
  CG_NAME,
  CG_PATH,
  CONSUMER_GROUP,
  CONSUMER_GROUPS,
  EH_ENDPOINT,
  ENDPOINT_HEALTH,
  HUB,
  HUB_NAME,
  HUB_PARAMS,
  HUB_PATH,
  HUBS,
  JOB,
  JOB_ID,
  JOBS,
  KEY,
  KEY_NAME,
  KEYS,
  NAME_AVAILABILITY,
  NAMED_HUB,
  NAMED_HUB_PARAMS,
  NAMED_HUB_PATH,
  OPERATIONS,
  OPERATIONS_PATH,
  QUOTAS,
  QUOTA_METRICS,
  RG_HUBS,
  SKUS,
  STATS,
  SUB_HUBS,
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

function empty(status = 200): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique operationIds and method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(32);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
    });
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "IotHubResource_ListBySubscription",
      "IotHubResource_CheckNameAvailability",
      "ResourceProviderCommon_GetSubscriptionQuota",
      "IotHubResource_ListByResourceGroup",
      "IotHub_ManualFailover",
      "IotHubResource_TestAllRoutes",
      "IotHubResource_TestRoute",
      "IotHubResource_GetEndpointHealth",
      "IotHubResource_Delete",
      "IotHubResource_Get",
      "IotHubResource_Update",
      "IotHubResource_CreateOrUpdate",
      "IotHubResource_GetKeysForKeyName",
      "IotHubResource_GetStats",
      "Certificates_ListByIotHub",
      "Certificates_Delete",
      "Certificates_Get",
      "Certificates_CreateOrUpdate",
      "Certificates_GenerateVerificationCode",
      "Certificates_Verify",
      "IotHubResource_ListEventHubConsumerGroups",
      "IotHubResource_DeleteEventHubConsumerGroup",
      "IotHubResource_GetEventHubConsumerGroup",
      "IotHubResource_CreateEventHubConsumerGroup",
      "IotHubResource_ExportDevices",
      "IotHubResource_ImportDevices",
      "IotHubResource_ListJobs",
      "IotHubResource_GetJob",
      "IotHubResource_ListKeys",
      "IotHubResource_GetQuotaMetrics",
      "IotHubResource_GetValidSkus",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList sends GET with api-version, accept and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(OPERATIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-07-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("subscription scoped reads hit the subscription routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/usages") ? json(QUOTAS) : json(HUBS)
    );
    const client = createClient({ fetch });
    const hubs = await client.iotHubResourceListBySubscription({ subscriptionId: SUB_ID });
    const quotas = await client.resourceProviderCommonGetSubscriptionQuota({ subscriptionId: SUB_ID });
    expect(hubs.value).toHaveLength(1);
    expect(quotas.value?.[0]?.limit).toBe(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      SUB_HUBS,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Devices/usages`,
    ]);
  });

  test("checkNameAvailability posts the OperationInputs body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_AVAILABILITY));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceCheckNameAvailability({ subscriptionId: SUB_ID }, { name: "newhub" });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Devices/checkNameAvailability`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "newhub" });
  });

  test("resource group listing interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(HUBS));
    const client = new OrchidClient({ fetch });
    const result = await client.iotHubResourceListByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: HUB_PARAMS.resourceGroupName,
    });
    expect(result.value?.[0]?.name).toBe(HUB_NAME);
    expect(calls[0]?.url.pathname).toBe(RG_HUBS);
  });

  test("hub CRUD uses the correct HTTP verbs and bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? empty(204) : json(HUB, init?.method === "PUT" ? 201 : 200)
    );
    const client = new OrchidClient({ fetch });
    const created = await client.iotHubResourceCreateOrUpdate(HUB_PARAMS, HUB, {}, "etag-1");
    expect(created.name).toBe(HUB_NAME);
    await client.iotHubResourceUpdate(HUB_PARAMS, { tags: { foo: "bar" } });
    const fetched = await client.iotHubResourceGet(HUB_PARAMS);
    expect(fetched.sku?.name).toBe("S1");
    const deleted = await client.iotHubResourceDelete(HUB_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([HUB_PATH, HUB_PATH, HUB_PATH, HUB_PATH]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { foo: "bar" } });
  });

  test("named hub operations target the iotHubName routes", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/routingEndpointsHealth")) return json(ENDPOINT_HEALTH);
      if (url.pathname.endsWith("/$testall")) return json({ routes: [] });
      if (url.pathname.endsWith("/$testnew")) return json({ result: "true" });
      return empty(202);
    });
    const client = new OrchidClient({ fetch });
    await client.iotHubManualFailover(NAMED_HUB_PARAMS, { failoverRegion: "eastus" });
    const all = await client.iotHubResourceTestAllRoutes(NAMED_HUB_PARAMS, { routingSource: "DeviceMessages" });
    const one = await client.iotHubResourceTestRoute(NAMED_HUB_PARAMS, {
      route: { name: "r", source: "DeviceMessages", endpointNames: ["events"], isEnabled: true },
    });
    const health = await client.iotHubResourceGetEndpointHealth(NAMED_HUB_PARAMS);
    expect(all.routes).toEqual([]);
    expect(one.result).toBe("true");
    expect(health.value).toHaveLength(2);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NAMED_HUB_PATH}/failover`,
      `${NAMED_HUB_PATH}/routing/routes/$testall`,
      `${NAMED_HUB_PATH}/routing/routes/$testnew`,
      `${NAMED_HUB_PATH}/routingEndpointsHealth`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "GET"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ failoverRegion: "eastus" });
  });

  test("key, stats and sku reads use the hub sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("/IotHubKeys/")) return json(KEY);
      if (url.pathname.endsWith("/listkeys")) return json(KEYS);
      if (url.pathname.endsWith("/IotHubStats")) return json(STATS);
      if (url.pathname.endsWith("/quotaMetrics")) return json(QUOTA_METRICS);
      return json(SKUS);
    });
    const client = new OrchidClient({ fetch });
    const single = await client.iotHubResourceGetKeysForKeyName({ ...HUB_PARAMS, keyName: KEY_NAME });
    const keys = await client.iotHubResourceListKeys(HUB_PARAMS);
    const stats = await client.iotHubResourceGetStats(HUB_PARAMS);
    const metrics = await client.iotHubResourceGetQuotaMetrics(HUB_PARAMS);
    const skus = await client.iotHubResourceGetValidSkus(HUB_PARAMS);
    expect(single.keyName).toBe(KEY_NAME);
    expect(keys.value).toHaveLength(1);
    expect(stats.totalDeviceCount).toBe(0);
    expect(metrics.value).toHaveLength(2);
    expect(skus.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${HUB_PATH}/IotHubKeys/${KEY_NAME}/listkeys`,
      `${HUB_PATH}/listkeys`,
      `${HUB_PATH}/IotHubStats`,
      `${HUB_PATH}/quotaMetrics`,
      `${HUB_PATH}/skus`,
    ]);
  });

  test("certificate operations respect If-Match headers", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return empty(200);
      if (init?.method === "PUT") return json(CERTIFICATE, 201);
      if (url.pathname.endsWith("/generateVerificationCode")) return json(CERTIFICATE);
      if (url.pathname.endsWith("/verify")) return json(CERTIFICATE);
      if (url.pathname.endsWith("/certificates")) return json(CERTIFICATES);
      return json(CERTIFICATE);
    });
    const client = new OrchidClient({ fetch });
    const certParams = { ...HUB_PARAMS, certificateName: CERT_NAME };
    const list = await client.certificatesListByIotHub(HUB_PARAMS);
    expect(list.value).toHaveLength(1);
    await client.certificatesDelete(certParams, "etag");
    await client.certificatesGet(certParams);
    await client.certificatesCreateOrUpdate(certParams, { certificate: "pem" });
    await client.certificatesGenerateVerificationCode(certParams, "etag");
    await client.certificatesVerify(certParams, { certificate: "leaf" }, "etag");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${HUB_PATH}/certificates`,
      `DELETE ${CERT_PATH}`,
      `GET ${CERT_PATH}`,
      `PUT ${CERT_PATH}`,
      `POST ${CERT_PATH}/generateVerificationCode`,
      `POST ${CERT_PATH}/verify`,
    ]);
    expect(calls[1]?.headers.get("If-Match")).toBe("etag");
    expect(calls[3]?.headers.get("If-Match")).toBeNull();
    expect(calls[4]?.headers.get("If-Match")).toBe("etag");
    expect(calls[5]?.headers.get("If-Match")).toBe("etag");
  });

  test("consumer group CRUD uses GET/PUT/DELETE on the ConsumerGroups route", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return empty(200);
      if (url.pathname.endsWith("/ConsumerGroups")) return json(CONSUMER_GROUPS);
      return json(CONSUMER_GROUP);
    });
    const client = new OrchidClient({ fetch });
    const params = {
      ...HUB_PARAMS,
      eventHubEndpointName: EH_ENDPOINT,
      consumerGroupName: CG_NAME,
    };
    const list = await client.iotHubResourceListEventHubConsumerGroups({
      ...HUB_PARAMS,
      eventHubEndpointName: EH_ENDPOINT,
    });
    const created = await client.iotHubResourceCreateEventHubConsumerGroup(params);
    const got = await client.iotHubResourceGetEventHubConsumerGroup(params);
    await client.iotHubResourceDeleteEventHubConsumerGroup(params);
    expect(list.value).toHaveLength(1);
    expect(created.name).toBe(CG_NAME);
    expect(got.name).toBe(CG_NAME);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${HUB_PATH}/eventHubEndpoints/${EH_ENDPOINT}/ConsumerGroups`,
      `PUT ${CG_PATH}`,
      `GET ${CG_PATH}`,
      `DELETE ${CG_PATH}`,
    ]);
  });

  test("device import/export and job listing hit the hub routes", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/jobs")) return json(JOBS);
      return json(JOB);
    });
    const client = new OrchidClient({ fetch });
    const exported = await client.iotHubResourceExportDevices(HUB_PARAMS, {
      exportBlobContainerUri: "https://blob",
      excludeKeys: true,
    });
    const imported = await client.iotHubResourceImportDevices(HUB_PARAMS, {
      inputBlobContainerUri: "https://in",
      outputBlobContainerUri: "https://out",
    });
    const jobs = await client.iotHubResourceListJobs(HUB_PARAMS);
    const job = await client.iotHubResourceGetJob({ ...HUB_PARAMS, jobId: JOB_ID });
    expect(exported.jobId).toBe(JOB_ID);
    expect(imported.jobId).toBe(JOB_ID);
    expect(jobs.value).toHaveLength(1);
    expect(job.jobId).toBe(JOB_ID);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${HUB_PATH}/exportDevices`,
      `${HUB_PATH}/importDevices`,
      `${HUB_PATH}/jobs`,
      `${HUB_PATH}/jobs/${JOB_ID}`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(HUB)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.iotHubResourceGet(HUB_PARAMS)).resolves.toEqual(HUB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.iotHubResourceGet(HUB_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and honours the caller abort signal", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("supports async token providers and api-version overrides", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({
      fetch,
      accessToken: async () => "async-token",
      apiVersion: "2020-01-01",
    });
    await client.operationsList({ apiVersion: "2018-04-01" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-04-01");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call through the client", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("hub get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("iot_hub_resource_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: "",
      resourceName: HUB_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("iot_hub_resource_get", HUB_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create/update/delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? empty(204) : json(HUB, init?.method === "PUT" ? 201 : 200)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("iot_hub_resource_create_or_update", {
      ...HUB_PARAMS,
      body: { location: "centraluseuap", sku: { name: "S1" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(HUB_NAME);
    const updated = await server.callTool("iot_hub_resource_update", {
      ...HUB_PARAMS,
      body: { tags: { foo: "bar" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("iot_hub_resource_delete", HUB_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("routing, certificate and consumer group tools reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/routingEndpointsHealth")) return json(ENDPOINT_HEALTH);
      if (url.pathname.endsWith("/$testall")) return json({ routes: [] });
      if (url.pathname.endsWith("/$testnew")) return json({ result: "true" });
      if (url.pathname.includes("/ConsumerGroups/")) return json(CONSUMER_GROUP);
      if (url.pathname.endsWith("/ConsumerGroups")) return json(CONSUMER_GROUPS);
      if (url.pathname.endsWith("/verify")) return json(CERTIFICATE);
      return json(CERTIFICATES);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const health = await server.callTool("iot_hub_resource_get_endpoint_health", NAMED_HUB_PARAMS);
    expect(health.isError).toBeUndefined();
    const allRoutes = await server.callTool("iot_hub_resource_test_all_routes", {
      ...NAMED_HUB_PARAMS,
      body: { routingSource: "DeviceMessages" },
    });
    expect(allRoutes.isError).toBeUndefined();
    const newRoute = await server.callTool("iot_hub_resource_test_route", {
      ...NAMED_HUB_PARAMS,
      body: {
        route: { name: "r", source: "DeviceMessages", endpointNames: ["events"], isEnabled: true },
      },
    });
    expect(newRoute.isError).toBeUndefined();
    const certs = await server.callTool("certificates_list_by_iot_hub", HUB_PARAMS);
    expect(certs.isError).toBeUndefined();
    const verified = await server.callTool("certificates_verify", {
      subscriptionId: SUB_ID,
      resourceGroupName: HUB_PARAMS.resourceGroupName,
      resourceName: HUB_NAME,
      certificateName: CERT_NAME,
      body: { certificate: "leaf" },
      ifMatch: "etag",
    });
    expect(verified.isError).toBeUndefined();
    const groups = await server.callTool("iot_hub_resource_list_event_hub_consumer_groups", {
      ...HUB_PARAMS,
      eventHubEndpointName: EH_ENDPOINT,
    });
    expect(groups.isError).toBeUndefined();
    const group = await server.callTool("iot_hub_resource_get_event_hub_consumer_group", {
      ...HUB_PARAMS,
      eventHubEndpointName: EH_ENDPOINT,
      consumerGroupName: CG_NAME,
    });
    expect(group.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${NAMED_HUB_PATH}/routingEndpointsHealth`,
      `POST ${NAMED_HUB_PATH}/routing/routes/$testall`,
      `POST ${NAMED_HUB_PATH}/routing/routes/$testnew`,
      `GET ${HUB_PATH}/certificates`,
      `POST ${CERT_PATH}/verify`,
      `GET ${HUB_PATH}/eventHubEndpoints/${EH_ENDPOINT}/ConsumerGroups`,
      `GET ${CG_PATH}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-iothub-2019-07-01-preview-swagger");
  });
});
