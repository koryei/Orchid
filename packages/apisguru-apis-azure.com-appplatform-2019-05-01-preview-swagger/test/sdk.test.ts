import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  APP,
  APP_LIST,
  APP_NAME,
  APP_PATH,
  BINDING,
  BINDING_LIST,
  BINDING_NAME,
  BINDING_PATH,
  DEPLOYMENT,
  DEPLOYMENT_LIST,
  DEPLOYMENT_NAME,
  DEPLOYMENT_PATH,
  LOCATION,
  LOG_FILE_URL,
  NAME_AVAILABILITY,
  OPERATIONS,
  RESOURCE_GROUP,
  SERVICE,
  SERVICE_LIST,
  SERVICE_NAME,
  SERVICE_PATH,
  SUB_ID,
  TEST_KEYS,
  UPLOAD_URL,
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

const SERVICE_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;
const APP_PARAMS = { ...SERVICE_PARAMS, appName: APP_NAME } as const;
const DEPLOYMENT_PARAMS = { ...APP_PARAMS, deploymentName: DEPLOYMENT_NAME } as const;
const BINDING_PARAMS = { ...APP_PARAMS, bindingName: BINDING_NAME } as const;

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform/Spring/{serviceName}";
const APP_TEMPLATE = `${SERVICE_TEMPLATE}/apps/{appName}`;
const DEPLOYMENT_TEMPLATE = `${APP_TEMPLATE}/deployments/{deploymentName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(33);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(33);
    expect(keys).toContain(`GET ${SERVICE_TEMPLATE}`);
    expect(keys).toContain(`POST ${DEPLOYMENT_TEMPLATE}/getLogFileUrl`);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.AppPlatform/locations/{location}/checkNameAvailability"
    );
  });

  test("every manifest entry is reachable through a client method", () => {
    const methodNames = new Set(
      Object.getOwnPropertyNames(OrchidClient.prototype).filter(
        (name) =>
          name !== "constructor" &&
          !name.startsWith("build") &&
          !name.startsWith("resolve") &&
          !name.startsWith("retry") &&
          name !== "request"
      )
    );
    expect(methodNames.size).toBe(33);
    for (const entry of SDK_ENDPOINTS) {
      const [head, ...tail] = entry.operationId.split("_");
      const camel = (head ?? "").toLowerCase() + tail.join("");
      expect(methodNames.has(camel)).toBe(true);
    }
    expect(new OrchidClient({ subscriptionId: SUB_ID }).subscriptionId).toBe(SUB_ID);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.AppPlatform/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-05-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("servicesList and servicesListBySubscription interpolate subscription and resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const inGroup = await client.servicesList({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(inGroup.value).toHaveLength(1);
    const inSub = await client.servicesListBySubscription({ subscriptionId: SUB_ID });
    expect(inSub.value?.[0]?.name).toBe(SERVICE_NAME);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AppPlatform/Spring`
    );
    expect(calls[1]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.AppPlatform/Spring`);
  });

  test("servicesCheckNameAvailability posts the JSON body to the location path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_AVAILABILITY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.servicesCheckNameAvailability(
      { subscriptionId: SUB_ID, location: LOCATION },
      { name: SERVICE_NAME, type: "Microsoft.AppPlatform/Spring" }
    );
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.AppPlatform/locations/${LOCATION}/checkNameAvailability`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: SERVICE_NAME,
      type: "Microsoft.AppPlatform/Spring",
    });
  });

  test("servicesGet, servicesCreateOrUpdate, servicesUpdate and servicesDelete share the service path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVICE, init?.method === "PUT" ? 201 : 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.servicesGet(SERVICE_PARAMS);
    await client.servicesCreateOrUpdate(SERVICE_PARAMS, { location: LOCATION, tags: { a: "b" } });
    await client.servicesUpdate(SERVICE_PARAMS, { tags: { a: "c" } });
    const deleted = await client.servicesDelete(SERVICE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === SERVICE_PATH)).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: LOCATION, tags: { a: "b" } });
  });

  test("appsGet forwards the optional syncStatus query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(APP));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.appsGet(APP_PARAMS, { syncStatus: "true" });
    expect(result.properties?.public).toBe(true);
    expect(calls[0]?.url.pathname).toBe(APP_PATH);
    expect(calls[0]?.url.searchParams.get("syncStatus")).toBe("true");
  });

  test("appsList, appsCreateOrUpdate, appsUpdate, appsDelete and appsGetResourceUploadUrl dispatch", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("/getResourceUploadUrl")) return json(UPLOAD_URL);
      if (init?.method === "GET") return json(APP_LIST);
      return json(APP);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.appsList(SERVICE_PARAMS);
    expect(list.value).toHaveLength(1);
    await client.appsCreateOrUpdate(APP_PARAMS, { properties: { public: true } });
    await client.appsUpdate(APP_PARAMS, { properties: { public: false } });
    await client.appsDelete(APP_PARAMS);
    const upload = await client.appsGetResourceUploadUrl(APP_PARAMS);
    expect(upload.uploadUrl).toBe(UPLOAD_URL.uploadUrl);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SERVICE_PATH}/apps`,
      `PUT ${APP_PATH}`,
      `PATCH ${APP_PATH}`,
      `DELETE ${APP_PATH}`,
      `POST ${APP_PATH}/getResourceUploadUrl`,
    ]);
  });

  test("bindings CRUD covers list, get, put, patch and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (init?.method === "GET") return json(url.pathname.endsWith("/bindings") ? BINDING_LIST : BINDING);
      return json(BINDING);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.bindingsList(APP_PARAMS);
    await client.bindingsGet(BINDING_PARAMS);
    await client.bindingsCreateOrUpdate(BINDING_PARAMS, { properties: { resourceName: "r" } });
    await client.bindingsUpdate(BINDING_PARAMS, { properties: { resourceName: "r2" } });
    await client.bindingsDelete(BINDING_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[1]?.url.pathname).toBe(BINDING_PATH);
  });

  test("deployments CRUD plus lifecycle sub-paths and version filters", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/getLogFileUrl")) return json(LOG_FILE_URL);
      if (url.pathname.endsWith("/restart") || url.pathname.endsWith("/start") || url.pathname.endsWith("/stop")) {
        return new Response(null, { status: 202 });
      }
      if (url.pathname.endsWith("/deployments")) return json(DEPLOYMENT_LIST);
      return json(DEPLOYMENT);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.deploymentsList(APP_PARAMS, { version: ["1.0", "2.0"] });
    await client.deploymentsGet(DEPLOYMENT_PARAMS);
    await client.deploymentsCreateOrUpdate(DEPLOYMENT_PARAMS, { properties: { active: true } });
    await client.deploymentsUpdate(DEPLOYMENT_PARAMS, { properties: { active: false } });
    await client.deploymentsDelete(DEPLOYMENT_PARAMS);
    const logUrl = await client.deploymentsGetLogFileUrl(DEPLOYMENT_PARAMS);
    expect(logUrl.url).toBe(LOG_FILE_URL.url);
    await client.deploymentsRestart(DEPLOYMENT_PARAMS);
    await client.deploymentsStart(DEPLOYMENT_PARAMS);
    await client.deploymentsStop(DEPLOYMENT_PARAMS);
    await client.deploymentsListClusterAllDeployments(SERVICE_PARAMS, { version: ["3.0"] });
    expect(calls[0]?.url.searchParams.getAll("version")).toEqual(["1.0", "2.0"]);
    expect(calls[6]?.url.pathname).toBe(`${DEPLOYMENT_PATH}/restart`);
    expect(calls[7]?.url.pathname).toBe(`${DEPLOYMENT_PATH}/start`);
    expect(calls[8]?.url.pathname).toBe(`${DEPLOYMENT_PATH}/stop`);
    expect(calls[9]?.url.pathname).toBe(`${SERVICE_PATH}/deployments`);
    expect(calls[9]?.url.searchParams.getAll("version")).toEqual(["3.0"]);
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "PUT",
      "PATCH",
      "DELETE",
      "POST",
      "POST",
      "POST",
      "POST",
      "GET",
    ]);
  });

  test("test endpoint and key operations post to the service sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/disableTestEndpoint") ? new Response(null, { status: 200 }) : json(TEST_KEYS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.servicesListTestKeys(SERVICE_PARAMS);
    expect(listed.primaryKey).toBe(TEST_KEYS.primaryKey);
    await client.servicesEnableTestEndpoint(SERVICE_PARAMS);
    await client.servicesDisableTestEndpoint(SERVICE_PARAMS);
    const regenerated = await client.servicesRegenerateTestKey(SERVICE_PARAMS, { keyType: "Primary" });
    expect(regenerated.secondaryKey).toBe(TEST_KEYS.secondaryKey);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SERVICE_PATH}/listTestKeys`,
      `${SERVICE_PATH}/enableTestEndpoint`,
      `${SERVICE_PATH}/disableTestEndpoint`,
      `${SERVICE_PATH}/regenerateTestKey`,
    ]);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ keyType: "Primary" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(SERVICE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesGet(SERVICE_PARAMS)).resolves.toEqual(SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .servicesList({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP })
      .catch((err: unknown) => err);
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
    await expect(client.appsGet(APP_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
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
    expect(() => ftpClient.buildUrl("/Spring")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SERVICE));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(client.servicesGet(SERVICE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.servicesGet(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.servicesGet(SERVICE_PARAMS);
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
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
  });

  test("tool names are unique and snake_case", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z][a-z0-9_]*$/.test(name)).toBe(true);
    }
  });

  test("services_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(SERVICE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "services_list");
    if (!tool) {
      throw new Error("services_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE_LIST));
  });

  test("services_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("apps_create_or_update, apps_update and apps_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(APP)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE_NAME,
      appName: APP_NAME,
    };
    const created = await server.callTool("apps_create_or_update", {
      ...base,
      app: { location: LOCATION, properties: { public: true } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(APP_NAME);
    const updated = await server.callTool("apps_update", { ...base, app: { properties: { public: false } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("apps_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("deployment lifecycle tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getLogFileUrl") ? json(LOG_FILE_URL) : new Response(null, { status: 202 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE_NAME,
      appName: APP_NAME,
      deploymentName: DEPLOYMENT_NAME,
    };
    await server.callTool("deployments_restart", base);
    await server.callTool("deployments_start", base);
    await server.callTool("deployments_stop", base);
    const log = await server.callTool("deployments_get_log_file_url", base);
    expect(log.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${DEPLOYMENT_PATH}/restart`,
      `${DEPLOYMENT_PATH}/start`,
      `${DEPLOYMENT_PATH}/stop`,
      `${DEPLOYMENT_PATH}/getLogFileUrl`,
    ]);
  });

  test("test key tools return typed payloads", async () => {
    const { fetch } = mockFetch(() => json(TEST_KEYS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME };
    const keys = await server.callTool("services_list_test_keys", base);
    expect(keys.isError).toBeUndefined();
    expect(JSON.parse(keys.content[0]?.text ?? "{}").primaryKey).toBe(TEST_KEYS.primaryKey);
    const regenerated = await server.callTool("services_regenerate_test_key", { ...base, keyType: "Secondary" });
    expect(regenerated.isError).toBeUndefined();
    const badKeyType = await server.callTool("services_regenerate_test_key", { ...base, keyType: "Tertiary" });
    expect(badKeyType.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
