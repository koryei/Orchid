import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DATA_MANAGER,
  DATA_MANAGER_LIST,
  DATA_SERVICE,
  DATA_SERVICE_LIST,
  DATA_SERVICE_RESOURCE,
  DATA_STORE,
  DATA_STORE_LIST,
  DATA_STORE_RESOURCE,
  DATA_STORE_TYPE_LIST,
  DATA_STORE_TYPE_RESOURCE,
  JOB_DEFINITION,
  JOB_DEFINITION_LIST,
  JOB_DEFINITION_RESOURCE,
  JOB_ID,
  JOB_LIST,
  JOB_RESOURCE,
  MANAGER,
  MANAGER_PATH,
  OPERATIONS,
  PUBLIC_KEY_LIST,
  PUBLIC_KEY_RESOURCE,
  RESOURCE_GROUP,
  STORE_PATH,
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

const MANAGER_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, dataManagerName: MANAGER };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the hybrid data manager spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(29);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(29);
    expect(SDK_ENDPOINTS).toContainEqual({
      method: "GET",
      path: "/providers/Microsoft.HybridData/operations",
      operationId: "Operations_List",
    });
    expect(SDK_ENDPOINTS).toContainEqual({
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridData/dataManagers/{dataManagerName}/dataServices/{dataServiceName}/jobDefinitions/{jobDefinitionName}/jobs/{jobId}/cancel",
      operationId: "Jobs_Cancel",
    });
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.HybridData/dataManagers/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.HybridData/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listDataManagers and listDataManagersByResourceGroup scope the path correctly", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_MANAGER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listDataManagers();
    expect(all.value?.[0]?.name).toBe(MANAGER);
    const scoped = await client.listDataManagersByResourceGroup(RESOURCE_GROUP);
    expect(scoped.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.HybridData/dataManagers`);
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HybridData/dataManagers`
    );
  });

  test("getDataManager interpolates the manager name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_MANAGER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const manager = await client.getDataManager(MANAGER_PARAMS);
    expect(manager.location).toBe("westus2");
    expect(calls[0]?.url.pathname).toBe(MANAGER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createDataManager sends the PUT body as JSON and updateDataManager applies If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_MANAGER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createDataManager(MANAGER_PARAMS, {
      location: "westus2",
      sku: { name: "DS0" },
    });
    expect(created.name).toBe(MANAGER);
    await client.updateDataManager(MANAGER_PARAMS, { tags: { a: "b" } }, "etag-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus2", sku: { name: "DS0" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("deleteDataManager tolerates a 202 Accepted response with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deleteDataManager(MANAGER_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(MANAGER_PATH);
  });

  test("data service, job definition, job and store getters hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const path = url.pathname;
      if (path.includes("/dataServices/") && !path.includes("/jobDefinitions")) return json(DATA_SERVICE_RESOURCE);
      if (path.includes("/jobDefinitions/") && !path.includes("/jobs")) return json(JOB_DEFINITION_RESOURCE);
      if (path.includes("/jobs/")) return json(JOB_RESOURCE);
      if (path.includes("/dataStores/")) return json(DATA_STORE_RESOURCE);
      if (path.includes("/dataStoreTypes/")) return json(DATA_STORE_TYPE_RESOURCE);
      if (path.includes("/publicKeys/")) return json(PUBLIC_KEY_RESOURCE);
      return json(DATA_MANAGER);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const base = { ...MANAGER_PARAMS, dataServiceName: DATA_SERVICE, jobDefinitionName: JOB_DEFINITION, jobId: JOB_ID };
    expect((await client.getDataService(base)).name).toBe(DATA_SERVICE);
    expect((await client.getJobDefinition(base)).name).toBe(JOB_DEFINITION);
    expect((await client.getJob(base)).name).toBe(JOB_ID);
    expect((await client.getDataStore({ ...MANAGER_PARAMS, dataStoreName: DATA_STORE })).name).toBe(DATA_STORE);
    expect((await client.getDataStoreType({ ...MANAGER_PARAMS, dataStoreTypeName: "AzureStorageAccount" })).name).toBe(
      "AzureStorageAccount"
    );
    expect((await client.getPublicKey({ ...MANAGER_PARAMS, publicKeyName: "default" })).name).toBe("default");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${MANAGER_PATH}/dataServices/${DATA_SERVICE}`,
      `${MANAGER_PATH}/dataServices/${DATA_SERVICE}/jobDefinitions/${JOB_DEFINITION}`,
      `${MANAGER_PATH}/dataServices/${DATA_SERVICE}/jobDefinitions/${JOB_DEFINITION}/jobs/${JOB_ID}`,
      STORE_PATH,
      `${MANAGER_PATH}/dataStoreTypes/AzureStorageAccount`,
      `${MANAGER_PATH}/publicKeys/default`,
    ]);
  });

  test("list helpers forward OData filters as query parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/jobs")
        ? json(JOB_LIST)
        : url.pathname.endsWith("/jobDefinitions")
          ? json(JOB_DEFINITION_LIST)
          : json(DATA_STORE_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const serviceParams = { ...MANAGER_PARAMS, dataServiceName: DATA_SERVICE };
    const definitionParams = { ...serviceParams, jobDefinitionName: JOB_DEFINITION };
    expect((await client.listJobsByDataManager(MANAGER_PARAMS, "status eq 'Succeeded'")).value).toHaveLength(1);
    expect((await client.listJobDefinitionsByDataManager(MANAGER_PARAMS)).value).toHaveLength(1);
    expect((await client.listJobsByJobDefinition(definitionParams, "startTime gt 2019-01-01")).value).toHaveLength(1);
    expect((await client.listJobsByDataService(serviceParams)).value).toHaveLength(1);
    expect((await client.listDataStores(MANAGER_PARAMS, "state eq 'Enabled'")).value).toHaveLength(1);
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("status eq 'Succeeded'");
    expect(calls[2]?.url.searchParams.get("$filter")).toBe("startTime gt 2019-01-01");
    expect(calls[4]?.url.searchParams.get("$filter")).toBe("state eq 'Enabled'");
  });

  test("listing data services, store types and public keys dispatches to the right paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const path = url.pathname;
      if (path.endsWith("/dataServices")) return json(DATA_SERVICE_LIST);
      if (path.endsWith("/dataStoreTypes")) return json(DATA_STORE_TYPE_LIST);
      if (path.endsWith("/publicKeys")) return json(PUBLIC_KEY_LIST);
      return json(DATA_MANAGER_LIST);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    expect((await client.listDataServices(MANAGER_PARAMS)).value).toHaveLength(1);
    expect((await client.listDataStoreTypes(MANAGER_PARAMS)).value).toHaveLength(1);
    expect((await client.listPublicKeys(MANAGER_PARAMS)).value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${MANAGER_PATH}/dataServices`,
      `${MANAGER_PATH}/dataStoreTypes`,
      `${MANAGER_PATH}/publicKeys`,
    ]);
  });

  test("action endpoints post to run/cancel/resume sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const definitionParams = { ...MANAGER_PARAMS, dataServiceName: DATA_SERVICE, jobDefinitionName: JOB_DEFINITION };
    await client.runJobDefinition(definitionParams, { userConfirmation: "Required" });
    await client.cancelJob({ ...definitionParams, jobId: JOB_ID });
    await client.resumeJob({ ...definitionParams, jobId: JOB_ID });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${MANAGER_PATH}/dataServices/${DATA_SERVICE}/jobDefinitions/${JOB_DEFINITION}/run`,
      `${MANAGER_PATH}/dataServices/${DATA_SERVICE}/jobDefinitions/${JOB_DEFINITION}/jobs/${JOB_ID}/cancel`,
      `${MANAGER_PATH}/dataServices/${DATA_SERVICE}/jobDefinitions/${JOB_DEFINITION}/jobs/${JOB_ID}/resume`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ userConfirmation: "Required" });
  });

  test("createOrUpdateJobDefinition and createOrUpdateDataStore PUT JSON bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("/dataStores/") ? json(DATA_STORE_RESOURCE) : json(JOB_DEFINITION_RESOURCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const definitionParams = { ...MANAGER_PARAMS, dataServiceName: DATA_SERVICE, jobDefinitionName: JOB_DEFINITION };
    const definition = await client.createOrUpdateJobDefinition(definitionParams, {
      properties: { dataSourceId: "src", dataSinkId: "sink", state: "Enabled" },
    });
    expect(definition.name).toBe(JOB_DEFINITION);
    const store = await client.createOrUpdateDataStore(
      { ...MANAGER_PARAMS, dataStoreName: DATA_STORE },
      { properties: { dataStoreTypeId: "type", state: "Enabled" } }
    );
    expect(store.name).toBe(DATA_STORE);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { dataSourceId: "src", dataSinkId: "sink", state: "Enabled" },
    });
  });

  test("deleteJobDefinition and deleteDataStore resolve on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(
      client.deleteJobDefinition({ ...MANAGER_PARAMS, dataServiceName: DATA_SERVICE, jobDefinitionName: JOB_DEFINITION })
    ).resolves.toBeUndefined();
    await expect(client.deleteDataStore({ ...MANAGER_PARAMS, dataStoreName: DATA_STORE })).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(DATA_MANAGER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDataManager(MANAGER_PARAMS)).resolves.toEqual(DATA_MANAGER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getDataManager(MANAGER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters, CRLF headers and non-http base URLs", async () => {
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
    expect(() => ftpClient.buildUrl("/dataManagers")).toThrow("Unsupported protocol");
    const crlfClient = new OrchidClient({ subscriptionId: SUB_ID, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(crlfClient.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(DATA_MANAGER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getDataManager(MANAGER_PARAMS);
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

  test("operations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("data_managers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("data_managers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: "AB",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("data_managers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: MANAGER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("data_managers_create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(DATA_MANAGER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, dataManagerName: MANAGER };
    const created = await server.callTool("data_managers_create", {
      ...base,
      dataManager: { location: "westus2", sku: { name: "DS0" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(MANAGER);
    const updated = await server.callTool("data_managers_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("data_managers_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("job and job-definition tools dispatch to the matching endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const path = url.pathname;
      if (path.endsWith("/run") || path.endsWith("/cancel") || path.endsWith("/resume")) {
        return new Response(null, { status: 202 });
      }
      if (path.endsWith("/jobs")) return json(JOB_LIST);
      if (path.endsWith(`/jobs/${JOB_ID}`)) return json(JOB_RESOURCE);
      return json(JOB_DEFINITION_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      dataManagerName: MANAGER,
      dataServiceName: DATA_SERVICE,
      jobDefinitionName: JOB_DEFINITION,
    };
    const run = await server.callTool("job_definitions_run", { ...base, runParameters: {} });
    expect(run.isError).toBeUndefined();
    const listed = await server.callTool("jobs_list_by_job_definition", base);
    expect(JSON.parse(listed.content[0]?.text ?? "{}").value).toHaveLength(1);
    const job = await server.callTool("jobs_get", { ...base, jobId: JOB_ID, expand: "details" });
    expect(JSON.parse(job.content[0]?.text ?? "{}").name).toBe(JOB_ID);
    await server.callTool("jobs_cancel", { ...base, jobId: JOB_ID });
    await server.callTool("jobs_resume", { ...base, jobId: JOB_ID });
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET", "GET", "POST", "POST"]);
    expect(calls[2]?.url.searchParams.get("$expand")).toBe("details");
  });

  test("data store tools create, read and delete repositories", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(DATA_STORE_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, dataManagerName: MANAGER };
    const created = await server.callTool("data_stores_create_or_update", {
      ...base,
      dataStoreName: DATA_STORE,
      dataStore: { properties: { dataStoreTypeId: "type", state: "Enabled" } },
    });
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(DATA_STORE);
    const fetched = await server.callTool("data_stores_get", { ...base, dataStoreName: DATA_STORE });
    expect(JSON.parse(fetched.content[0]?.text ?? "{}").properties.state).toBe("Enabled");
    const removed = await server.callTool("data_stores_delete", { ...base, dataStoreName: DATA_STORE });
    expect(removed.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
