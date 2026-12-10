import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCOUNT_BODY,
  ACCOUNT_PARAMS,
  ACCOUNT_PATH,
  ACCOUNT_RESOURCE,
  BATCH_STATUS,
  ENV_BODY,
  ENV_PARAMS,
  ENV_PATH,
  ENVIRONMENT_RESOURCE,
  GALLERY_BODY,
  GALLERY_PARAMS,
  GALLERY_PATH,
  GET_ENVIRONMENT_RESPONSE,
  GLOBAL_USER,
  GLOBAL_USER_PATH,
  LAB_BODY,
  LAB_PARAMS,
  LAB_PATH,
  LAB_RESOURCE,
  LAB_USER_PARAMS,
  LIST_ENVIRONMENTS_RESPONSE,
  LIST_LABS_RESPONSE,
  LOCATION,
  OPERATIONS_RESULT,
  OPERATION,
  OPERATION_RESULT,
  OPERATION_STATUS,
  PERSONAL_PREFERENCES,
  REGIONAL_AVAILABILITY,
  SETTING_BODY,
  SETTING_PARAMS,
  SETTING_PATH,
  SUB_ID,
  USER,
  USER_BODY,
  USER_PATH,
  USER_RESOURCE,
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

describe("SDK endpoint manifest", () => {
  test("covers all 55 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(55);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(ids.has("ProviderOperations_List")).toBe(true);
    expect(ids.has("GlobalUsers_GetEnvironment")).toBe(true);
    expect(ids.has("Environments_ResetPassword")).toBe(true);
    expect(ids.has("Users_CreateOrUpdate")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("providerOperationsList hits the provider operations path", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS_RESULT));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.providerOperationsList();
    expect(result).toEqual(OPERATIONS_RESULT);
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.LabServices/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-10-15");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("global user actions post bodies to the users routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getEnvironment")
        ? json(GET_ENVIRONMENT_RESPONSE)
        : url.pathname.endsWith("/listLabs")
          ? json(LIST_LABS_RESPONSE)
          : url.pathname.endsWith("/listEnvironments")
            ? json(LIST_ENVIRONMENTS_RESPONSE)
            : url.pathname.endsWith("/getOperationBatchStatus")
              ? json(BATCH_STATUS)
              : url.pathname.endsWith("/getOperationStatus")
                ? json(OPERATION_STATUS)
                : url.pathname.endsWith("/getPersonalPreferences")
                  ? json(PERSONAL_PREFERENCES)
                  : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    const env = await client.globalUsersGetEnvironment(
      GLOBAL_USER,
      { environmentId: ENV_PATH },
      { $expand: "properties($expand=environment)" }
    );
    expect(env.environment?.id).toBe(ENV_PATH);
    const labs = await client.globalUsersListLabs(GLOBAL_USER);
    expect(labs.labs).toHaveLength(1);
    const environments = await client.globalUsersListEnvironments(GLOBAL_USER, { labId: LAB_PATH });
    expect(environments.environments).toHaveLength(1);
    const batch = await client.globalUsersGetOperationBatchStatus(GLOBAL_USER, {
      urls: ["https://management.azure.com/operations/1"],
    });
    expect(batch.items?.[0]?.status).toBe("Succeeded");
    const status = await client.globalUsersGetOperationStatus(GLOBAL_USER, {
      operationUrl: "https://management.azure.com/operations/1",
    });
    expect(status.status).toBe("Succeeded");
    const prefs = await client.globalUsersGetPersonalPreferences(GLOBAL_USER, { addRemove: "Add" });
    expect(prefs.favoriteLabResourceIds).toEqual([LAB_PATH]);
    await client.globalUsersRegister(GLOBAL_USER, { registrationCode: "abc" });
    await client.globalUsersResetPassword(GLOBAL_USER, { environmentId: ENV_PATH });
    await client.globalUsersStartEnvironment(GLOBAL_USER, { environmentId: ENV_PATH });
    await client.globalUsersStopEnvironment(GLOBAL_USER, { environmentId: ENV_PATH });
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls[0]?.url.pathname).toBe(`${GLOBAL_USER_PATH}/getEnvironment`);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("properties($expand=environment)");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ environmentId: ENV_PATH });
  });

  test("lab account CRUD and collection queries interpolate parameters", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : url.pathname.endsWith("/labaccounts")
          ? json({ value: [ACCOUNT_RESOURCE], nextLink: "next" })
          : json(ACCOUNT_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    const bySub = await client.labAccountsListBySubscription(SUB_ID, { $top: 5, $filter: "name eq 'x'" });
    expect(bySub.value?.[0]?.id).toBe(ACCOUNT_PATH);
    expect(bySub.nextLink).toBe("next");
    await client.labAccountsListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: "rg" });
    await client.labAccountsGet(ACCOUNT_PARAMS, { $expand: "properties($expand=sizeConfiguration)" });
    await client.labAccountsCreateOrUpdate(ACCOUNT_PARAMS, ACCOUNT_BODY);
    await client.labAccountsUpdate(ACCOUNT_PARAMS, ACCOUNT_BODY);
    await client.labAccountsDelete(ACCOUNT_PARAMS);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.LabServices/labaccounts`
    );
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg/providers/Microsoft.LabServices/labaccounts`
    );
    expect(calls[2]?.url.searchParams.get("$expand")).toBe("properties($expand=sizeConfiguration)");
    expect(calls.map((call) => call.method).slice(3)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls.map((call) => call.url.pathname).slice(2)).toEqual([
      ACCOUNT_PATH,
      ACCOUNT_PATH,
      ACCOUNT_PATH,
      ACCOUNT_PATH,
    ]);
  });

  test("lab account actions createLab, regional availability and operations get", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getRegionalAvailability") ? json(REGIONAL_AVAILABILITY) : json(OPERATION_RESULT)
    );
    const client = new OrchidClient({ fetch });
    const regional = await client.labAccountsGetRegionalAvailability(ACCOUNT_PARAMS);
    expect(regional.regionalAvailability).toHaveLength(1);
    const operation = await client.operationsGet(SUB_ID, LOCATION, OPERATION);
    expect(operation.status).toBe("Succeeded");
    await client.labAccountsCreateLab(ACCOUNT_PARAMS, {
      name: "newlab",
      labCreationParameters: { maxUsersInLab: 4 },
    });
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET", "POST"]);
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/getRegionalAvailability`);
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.LabServices/locations/${encodeURIComponent(LOCATION)}/operations/${OPERATION}`
    );
    expect(calls[2]?.url.pathname).toBe(`${ACCOUNT_PATH}/createLab`);
  });

  test("gallery image lifecycle reaches every gallery route", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    await client.galleryImagesList(ACCOUNT_PARAMS, { $expand: "properties($select=author)" });
    await client.galleryImagesGet(GALLERY_PARAMS);
    await client.galleryImagesCreateOrUpdate(GALLERY_PARAMS, GALLERY_BODY);
    await client.galleryImagesUpdate(GALLERY_PARAMS, GALLERY_BODY);
    await client.galleryImagesDelete(GALLERY_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/galleryimages`);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("properties($select=author)");
    expect(calls[1]?.url.pathname).toBe(GALLERY_PATH);
    expect(calls[2]?.url.pathname).toBe(GALLERY_PATH);
  });

  test("lab lifecycle uses the lab scoped path", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : url.pathname.endsWith("/labs")
          ? json({ value: [LAB_RESOURCE] })
          : json(LAB_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const list = await client.labsList(ACCOUNT_PARAMS, { $orderby: "name" });
    expect(list.value?.[0]?.name).toBe("testlab");
    const got = await client.labsGet(LAB_PARAMS);
    expect(got.id).toBe(LAB_PATH);
    await client.labsCreateOrUpdate(LAB_PARAMS, LAB_BODY);
    await client.labsUpdate(LAB_PARAMS, LAB_BODY);
    await client.labsDelete(LAB_PARAMS);
    await client.labsAddUsers(LAB_PARAMS, { emailAddresses: ["a@example.com"] });
    await client.labsRegister(LAB_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/labs`);
    expect(calls[0]?.url.searchParams.get("$orderby")).toBe("name");
    expect(calls.map((call) => call.url.pathname).slice(1)).toEqual([
      LAB_PATH,
      LAB_PATH,
      LAB_PATH,
      LAB_PATH,
      `${LAB_PATH}/addUsers`,
      `${LAB_PATH}/register`,
    ]);
    expect(calls.map((call) => call.method).slice(1)).toEqual(["GET", "PUT", "PATCH", "DELETE", "POST", "POST"]);
  });

  test("environment settings and environments hit nested routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/environments") || url.pathname === ENV_PATH
        ? json(ENVIRONMENT_RESOURCE)
        : json(LAB_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    await client.environmentSettingsList(LAB_PARAMS, { $top: 2 });
    await client.environmentSettingsGet(SETTING_PARAMS);
    await client.environmentSettingsCreateOrUpdate(SETTING_PARAMS, SETTING_BODY);
    await client.environmentSettingsUpdate(SETTING_PARAMS, SETTING_BODY);
    await client.environmentSettingsDelete(SETTING_PARAMS);
    await client.environmentSettingsClaimAny(SETTING_PARAMS);
    await client.environmentSettingsPublish(SETTING_PARAMS, { useExistingImage: true });
    await client.environmentSettingsStart(SETTING_PARAMS);
    await client.environmentSettingsStop(SETTING_PARAMS);
    await client.environmentsList(SETTING_PARAMS, { $filter: "state eq 'Created'" });
    await client.environmentsGet(ENV_PARAMS);
    await client.environmentsCreateOrUpdate(ENV_PARAMS, ENV_BODY);
    await client.environmentsUpdate(ENV_PARAMS, ENV_BODY);
    await client.environmentsDelete(ENV_PARAMS);
    await client.environmentsClaim(ENV_PARAMS);
    await client.environmentsResetPassword(ENV_PARAMS, { environmentId: ENV_PATH, username: USER });
    await client.environmentsStart(ENV_PARAMS);
    await client.environmentsStop(ENV_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${LAB_PATH}/environmentsettings`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
    expect(calls[9]?.url.pathname).toBe(`${SETTING_PATH}/environments`);
    expect(calls[9]?.url.searchParams.get("$filter")).toBe("state eq 'Created'");
    expect(calls.map((call) => call.url.pathname).slice(14)).toEqual([
      `${ENV_PATH}/claim`,
      `${ENV_PATH}/resetPassword`,
      `${ENV_PATH}/start`,
      `${ENV_PATH}/stop`,
    ]);
    expect(calls.map((call) => call.method).slice(5, 9)).toEqual(["POST", "POST", "POST", "POST"]);
  });

  test("user routes cover list, get, put, patch and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(USER_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    await client.usersList(LAB_PARAMS, { $expand: "properties($select=email)" });
    await client.usersGet(LAB_USER_PARAMS);
    await client.usersCreateOrUpdate(LAB_USER_PARAMS, USER_BODY);
    await client.usersUpdate(LAB_USER_PARAMS, USER_BODY);
    await client.usersDelete(LAB_USER_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${LAB_PATH}/users`);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("properties($select=email)");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.map((call) => call.url.pathname).slice(1)).toEqual([
      USER_PATH,
      USER_PATH,
      USER_PATH,
      USER_PATH,
    ]);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "429", message: "slow down" } }, 429, { "Retry-After": "0" })
        : json(ACCOUNT_RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.providerOperationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.labAccountsGet(ACCOUNT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.providerOperationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.LabServices", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.LabServices/operations")
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_RESULT));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.providerOperationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.providerOperationsList({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("provider_operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "provider_operations_list");
    if (!tool) {
      throw new Error("provider_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS_RESULT));
  });

  test("lab_accounts_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("lab_accounts_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: "rg",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("lab_accounts_get", ACCOUNT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("labs_create_or_update and users_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(LAB_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("labs_create_or_update", { ...LAB_PARAMS, body: LAB_BODY });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("testlab");
    const deleted = await server.callTool("users_delete", LAB_USER_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(LAB_PATH);
    expect(calls[1]?.url.pathname).toBe(USER_PATH);
  });

  test("environment action tools reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/environments") ? json(ENVIRONMENT_RESOURCE) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const name of ["environments_start", "environments_stop", "environments_claim"]) {
      const result = await server.callTool(name, ENV_PARAMS);
      expect(result.isError).toBeUndefined();
    }
    const claimed = await server.callTool("environment_settings_claim_any", SETTING_PARAMS);
    expect(claimed.isError).toBeUndefined();
    const listed = await server.callTool("environments_list", SETTING_PARAMS);
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").name).toBe("env-1");
    expect(calls).toHaveLength(5);
  });

  test("global user tools forward bodies and validate schemas", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getEnvironment") ? json(GET_ENVIRONMENT_RESPONSE) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const env = await server.callTool("global_users_get_environment", {
      userName: GLOBAL_USER,
      body: { environmentId: ENV_PATH },
    });
    expect(env.isError).toBeUndefined();
    expect(JSON.parse(env.content[0]?.text ?? "{}").environment.id).toBe(ENV_PATH);
    const bad = await server.callTool("global_users_get_environment", { userName: GLOBAL_USER, body: {} });
    expect(bad.isError).toBe(true);
    await server.callTool("global_users_register", {
      userName: GLOBAL_USER,
      body: { registrationCode: "abc" },
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GLOBAL_USER_PATH}/getEnvironment`,
      `${GLOBAL_USER_PATH}/register`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ environmentId: ENV_PATH });
  });

  test("unknown tools return an error and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
