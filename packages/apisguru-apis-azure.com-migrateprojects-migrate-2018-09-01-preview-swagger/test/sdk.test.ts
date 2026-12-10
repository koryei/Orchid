import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DATABASE,
  DATABASE_INSTANCE,
  DATABASE_INSTANCES,
  DATABASE_RESOURCE,
  DATABASES,
  EVENT,
  EVENT_RESOURCE,
  EVENTS,
  MACHINE,
  MACHINE_RESOURCE,
  MACHINES,
  OPERATIONS,
  OPERATIONS_PATH,
  PROJECT,
  PROJECT_PARAMS,
  PROJECT_PATH,
  PROJECT_RESOURCE,
  REFRESH_RESULT,
  REGISTER_RESULT,
  SOLUTION,
  SOLUTION_CONFIG,
  SOLUTION_PARAMS,
  SOLUTION_PATH,
  SOLUTION_RESOURCE,
  SOLUTIONS,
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

async function clientError(client: OrchidClient): Promise<ApiError> {
  try {
    await client.migrateProjectsGet(PROJECT_PARAMS);
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected the request to fail");
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
    });
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const operationId of [
      "MigrateProjects_DeleteMigrateProject",
      "MigrateProjects_GetMigrateProject",
      "MigrateProjects_PatchMigrateProject",
      "MigrateProjects_PutMigrateProject",
      "DatabaseInstances_EnumerateDatabaseInstances",
      "DatabaseInstances_GetDatabaseInstance",
      "Databases_EnumerateDatabases",
      "Databases_GetDatabase",
      "Machines_EnumerateMachines",
      "Machines_GetMachine",
      "Events_EnumerateEvents",
      "Events_DeleteEvent",
      "Events_GetEvent",
      "MigrateProjects_RefreshMigrateProjectSummary",
      "MigrateProjects_RegisterTool",
      "Solutions_EnumerateSolutions",
      "Solutions_DeleteSolution",
      "Solutions_GetSolution",
      "Solutions_PatchSolution",
      "Solutions_PutSolution",
      "Solutions_CleanupSolutionData",
      "Solutions_GetConfig",
    ]) {
      expect(ids).toContain(operationId);
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(OPERATIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("migrate project CRUD uses the project path with the right verbs and bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PROJECT_RESOURCE)
    );
    const client = createClient({ fetch });
    const fetched = await client.migrateProjectsGet(PROJECT_PARAMS);
    expect(fetched.name).toBe(PROJECT);
    await client.migrateProjectsPut(PROJECT_PARAMS, { location: "Southeast Asia", properties: {} });
    await client.migrateProjectsPatch(PROJECT_PARAMS, { tags: { env: "test" } });
    const deleted = await client.migrateProjectsDelete(PROJECT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      PROJECT_PATH,
      PROJECT_PATH,
      PROJECT_PATH,
      PROJECT_PATH,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "Southeast Asia", properties: {} });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("paged enumerations forward continuationToken and pageSize", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/databaseInstances")) return json(DATABASE_INSTANCES);
      if (url.pathname.endsWith("/databases")) return json(DATABASES);
      if (url.pathname.endsWith("/machines")) return json(MACHINES);
      if (url.pathname.endsWith("/migrateEvents")) return json(EVENTS);
      return json({});
    });
    const client = new OrchidClient({ fetch });
    const page = { continuationToken: "next", pageSize: 25 };
    const instances = await client.databaseInstancesEnumerate(PROJECT_PARAMS, page);
    const databases = await client.databasesEnumerate(PROJECT_PARAMS, page);
    const machines = await client.machinesEnumerate(PROJECT_PARAMS, page);
    const events = await client.eventsEnumerate(PROJECT_PARAMS, page);
    expect(instances.value).toHaveLength(1);
    expect(databases.value).toHaveLength(1);
    expect(machines.value).toHaveLength(1);
    expect(events.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PROJECT_PATH}/databaseInstances`,
      `${PROJECT_PATH}/databases`,
      `${PROJECT_PATH}/machines`,
      `${PROJECT_PATH}/migrateEvents`,
    ]);
    for (const call of calls) {
      expect(call.url.searchParams.get("continuationToken")).toBe("next");
      expect(call.url.searchParams.get("pageSize")).toBe("25");
    }
  });

  test("single-resource getters interpolate the sub-resource names", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(`/databaseInstances/${DATABASE_INSTANCE}`)) {
        return json({ name: DATABASE_INSTANCE });
      }
      if (url.pathname.endsWith(`/databases/${DATABASE}`)) return json(DATABASE_RESOURCE);
      if (url.pathname.endsWith(`/machines/${MACHINE}`)) return json(MACHINE_RESOURCE);
      return json(EVENT_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const instance = await client.databaseInstancesGet({
      ...PROJECT_PARAMS,
      databaseInstanceName: DATABASE_INSTANCE,
    });
    expect(instance.name).toBe(DATABASE_INSTANCE);
    const database = await client.databasesGet({ ...PROJECT_PARAMS, databaseName: DATABASE });
    expect(database.name).toBe(DATABASE);
    const machine = await client.machinesGet({ ...PROJECT_PARAMS, machineName: MACHINE });
    expect(machine.name).toBe(MACHINE);
    const event = await client.eventsGet({ ...PROJECT_PARAMS, eventName: EVENT });
    expect(event.name).toBe(EVENT);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PROJECT_PATH}/databaseInstances/${DATABASE_INSTANCE}`,
      `${PROJECT_PATH}/databases/${DATABASE}`,
      `${PROJECT_PATH}/machines/${MACHINE}`,
      `${PROJECT_PATH}/migrateEvents/${EVENT}`,
    ]);
  });

  test("eventsDelete and project actions target their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/refreshSummary")) return json(REFRESH_RESULT);
      if (url.pathname.endsWith("/registerTool")) return json(REGISTER_RESULT);
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch });
    await client.eventsDelete({ ...PROJECT_PARAMS, eventName: EVENT });
    const refreshed = await client.migrateProjectsRefreshSummary(PROJECT_PARAMS, { goal: "Databases" });
    const registered = await client.migrateProjectsRegisterTool(PROJECT_PARAMS, { tool: "ServerMigration" });
    expect(refreshed.isRefreshed).toBe(true);
    expect(registered.isRegistered).toBe(true);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PROJECT_PATH}/migrateEvents/${EVENT}`,
      `${PROJECT_PATH}/refreshSummary`,
      `${PROJECT_PATH}/registerTool`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST", "POST"]);
  });

  test("solution operations cover list, get, put, patch, cleanupData, getConfig and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.endsWith("/getConfig")) return json(SOLUTION_CONFIG);
      if (url.pathname === `${PROJECT_PATH}/solutions`) return json(SOLUTIONS);
      if (init?.method === "DELETE" || url.pathname.endsWith("/cleanupData")) {
        return new Response(null, { status: 200 });
      }
      return json(SOLUTION_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.solutionsEnumerate(PROJECT_PARAMS);
    expect(list.value).toHaveLength(1);
    const got = await client.solutionsGet(SOLUTION_PARAMS);
    expect(got.name).toBe(SOLUTION);
    await client.solutionsPut(SOLUTION_PARAMS, { properties: { goal: "Databases" } });
    await client.solutionsPatch(SOLUTION_PARAMS, { properties: { status: "Inactive" } });
    const config = await client.solutionsGetConfig(SOLUTION_PARAMS);
    expect(config.publisherSasUri).toContain("EntityPath=xyz");
    await client.solutionsCleanupData(SOLUTION_PARAMS);
    await client.solutionsDelete(SOLUTION_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "POST", "POST", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PROJECT_PATH}/solutions`,
      SOLUTION_PATH,
      SOLUTION_PATH,
      SOLUTION_PATH,
      `${SOLUTION_PATH}/getConfig`,
      `${SOLUTION_PATH}/cleanupData`,
      SOLUTION_PATH,
    ]);
  });

  test("acceptLanguage is forwarded as the Accept-Language header", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, acceptLanguage: "en-US" });
    await client.migrateProjectsGet(PROJECT_PARAMS);
    await client.migrateProjectsGet(PROJECT_PARAMS, { acceptLanguage: "de-DE" });
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
    expect(calls[1]?.headers.get("Accept-Language")).toBe("de-DE");
  });

  test("retries 429 honoring Retry-After and retries 503 before surfacing ApiError", async () => {
    const throttled = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(PROJECT_RESOURCE)
    );
    const client = new OrchidClient({ fetch: throttled.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.migrateProjectsGet(PROJECT_PARAMS)).resolves.toEqual(PROJECT_RESOURCE);
    expect(throttled.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const failing = new OrchidClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await clientError(failing);
    expect(error.status).toBe(503);
    expect(error.body).toEqual({ code: "503", message: "down" });
    expect(down.calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.migrateProjectsGet(PROJECT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Migrate", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and forwards caller aborts", async () => {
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

  test("supports async token providers per request", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.operationsList();
    await client.operationsList();
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-1",
      "Bearer token-2",
    ]);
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tool = createMcpTools(new OrchidClient({ fetch })).find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("migrate_projects_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("migrate_projects_get", {
      ...PROJECT_PARAMS,
      subscriptionId: "bad id!",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("migrate_projects_get", PROJECT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("body-bearing tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/refreshSummary")) return json(REFRESH_RESULT);
      if (url.pathname.endsWith("/registerTool")) return json(REGISTER_RESULT);
      return json(SOLUTION_RESOURCE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const refreshed = await server.callTool("migrate_projects_refresh_summary", {
      ...PROJECT_PARAMS,
      body: { goal: "Servers" },
    });
    expect(refreshed.isError).toBeUndefined();
    const registered = await server.callTool("migrate_projects_register_tool", {
      ...PROJECT_PARAMS,
      body: { tool: "ServerMigration" },
    });
    expect(JSON.parse(registered.content[0]?.text ?? "{}").isRegistered).toBe(true);
    const solution = await server.callTool("solutions_put", {
      ...SOLUTION_PARAMS,
      body: { properties: { goal: "Servers" } },
    });
    expect(solution.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "PUT"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ goal: "Servers" });
  });

  test("sub-resource tools reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/getConfig")) return json(SOLUTION_CONFIG);
      if (url.pathname.endsWith("/databaseInstances")) return json(DATABASE_INSTANCES);
      return new Response(null, { status: 200 });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invocations = [
      ["events_delete", { ...PROJECT_PARAMS, eventName: EVENT }],
      ["solutions_cleanup_data", SOLUTION_PARAMS],
      ["solutions_get_config", SOLUTION_PARAMS],
      ["database_instances_enumerate", PROJECT_PARAMS],
    ] as const;
    for (const [name, input] of invocations) {
      const result = await server.callTool(name, input);
      expect(result.isError).toBeUndefined();
    }
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PROJECT_PATH}/migrateEvents/${EVENT}`,
      `${SOLUTION_PATH}/cleanupData`,
      `${SOLUTION_PATH}/getConfig`,
      `${PROJECT_PATH}/databaseInstances`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-migrateprojects-migrate-2018-09-01-preview-swagger");
  });
});
