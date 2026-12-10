import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  GATEWAY_STATUS,
  LOCATION,
  LOCATION_BASE,
  NAME_AVAILABILITY,
  OPERATION_ID,
  OPERATION_STATUS,
  RG,
  RG_SERVERS_PATH,
  SERVER,
  SERVER_NAME,
  SERVER_PARAMS,
  SERVER_PATH,
  SERVERS,
  SKUS_EXISTING,
  SKUS_NEW,
  SUB_ID,
  SUB_SERVERS_PATH,
  SUB_SKUS_PATH,
  UPDATE_BODY,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(15);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(15);
    for (const operationId of [
      "Servers_CheckNameAvailability",
      "Servers_ListOperationResults",
      "Servers_ListOperationStatuses",
      "Servers_List",
      "Servers_ListSkusForNew",
      "Servers_ListByResourceGroup",
      "Servers_Delete",
      "Servers_GetDetails",
      "Servers_Update",
      "Servers_Create",
      "Servers_DissociateGateway",
      "Servers_ListGatewayStatus",
      "Servers_Resume",
      "Servers_ListSkusForExisting",
      "Servers_Suspend",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("serversCheckNameAvailability posts the body to the location route", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_AVAILABILITY));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.serversCheckNameAvailability(
      { subscriptionId: SUB_ID, location: LOCATION },
      { name: SERVER_NAME, type: "Microsoft.AnalysisServices/servers" }
    );
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${LOCATION_BASE}/checkNameAvailability`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-07-14");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: SERVER_NAME,
      type: "Microsoft.AnalysisServices/servers",
    });
  });

  test("operation result and status routes interpolate the operation id", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATION_STATUS));
    const client = new OrchidClient({ fetch });
    await client.serversListOperationResults({
      subscriptionId: SUB_ID,
      location: LOCATION,
      operationId: OPERATION_ID,
    });
    const status = await client.serversListOperationStatuses({
      subscriptionId: SUB_ID,
      location: LOCATION,
      operationId: OPERATION_ID,
    });
    expect(status.status).toBe("Succeeded");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${LOCATION_BASE}/operationresults/${OPERATION_ID}`,
      `${LOCATION_BASE}/operationstatuses/${OPERATION_ID}`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET"]);
  });

  test("subscription scoped listings hit the servers and skus paths", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname === SUB_SKUS_PATH ? json(SKUS_NEW) : json(SERVERS)));
    const client = new OrchidClient({ fetch });
    const servers = await client.serversList(SUB_ID);
    const skus = await client.serversListSkusForNew(SUB_ID);
    expect(servers.value).toHaveLength(1);
    expect(skus.value).toHaveLength(3);
    expect(calls.map((call) => call.url.pathname)).toEqual([SUB_SERVERS_PATH, SUB_SKUS_PATH]);
  });

  test("serversListByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVERS));
    const client = new OrchidClient({ fetch });
    const result = await client.serversListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.value[0]?.name).toBe(SERVER_NAME);
    expect(calls[0]?.url.pathname).toBe(RG_SERVERS_PATH);
  });

  test("serversGetDetails and serversDelete share the server scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVER)
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const details = await client.serversGetDetails(SERVER_PARAMS);
    expect(details.sku.name).toBe("S1");
    const deleted = await client.serversDelete(SERVER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([SERVER_PATH, SERVER_PATH]);
  });

  test("serversCreate uses PUT and serversUpdate uses PATCH with bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.serversCreate(SERVER_PARAMS, {
      location: LOCATION,
      sku: { name: "S1", tier: "Standard" },
    });
    expect(created.name).toBe(SERVER_NAME);
    await client.serversUpdate(SERVER_PARAMS, UPDATE_BODY);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("server lifecycle actions target their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listGatewayStatus")
        ? json(GATEWAY_STATUS)
        : url.pathname.endsWith("/skus")
          ? json(SKUS_EXISTING)
          : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.serversDissociateGateway(SERVER_PARAMS);
    const gateway = await client.serversListGatewayStatus(SERVER_PARAMS);
    await client.serversResume(SERVER_PARAMS);
    const skus = await client.serversListSkusForExisting(SERVER_PARAMS);
    await client.serversSuspend(SERVER_PARAMS);
    expect(gateway.status).toBe("Live");
    expect(skus.value).toHaveLength(2);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SERVER_PATH}/dissociateGateway`,
      `${SERVER_PATH}/listGatewayStatus`,
      `${SERVER_PATH}/resume`,
      `${SERVER_PATH}/skus`,
      `${SERVER_PATH}/suspend`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "GET", "POST"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serversGetDetails(SERVER_PARAMS)).resolves.toEqual(SERVER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serversList(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serversGetDetails(SERVER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.serversList(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/servers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(SUB_SERVERS_PATH, { subscriptionId: SUB_ID }).toString()).toContain(SUB_SERVERS_PATH);

    const { fetch } = mockFetch(() => json(SERVERS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.serversList(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(abortingClient.serversList(SUB_ID, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("servers_list and servers_list_skus_for_new handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname === SUB_SKUS_PATH ? json(SKUS_NEW) : json(SERVERS)));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "servers_list");
    const skuTool = tools.find((entry) => entry.name === "servers_list_skus_for_new");
    if (!listTool || !skuTool) {
      throw new Error("expected MCP tools are missing");
    }
    const listed = await listTool.handler({ subscriptionId: SUB_ID });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").value).toHaveLength(1);
    const skus = await skuTool.handler({ subscriptionId: SUB_ID, apiVersion: "2017-07-14" });
    expect(skus.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([SUB_SERVERS_PATH, SUB_SKUS_PATH]);
  });

  test("servers_get_details validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("servers_get_details", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      serverName: "UPPER",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("servers_get_details", SERVER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("servers_create and servers_delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("servers_create", {
      ...SERVER_PARAMS,
      body: { location: LOCATION, sku: { name: "S1" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(SERVER_NAME);
    const deleted = await server.callTool("servers_delete", SERVER_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("location scoped tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/checkNameAvailability") ? json(NAME_AVAILABILITY) : json(OPERATION_STATUS)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const checked = await server.callTool("servers_check_name_availability", {
      subscriptionId: SUB_ID,
      location: LOCATION,
      body: { name: SERVER_NAME },
    });
    expect(checked.isError).toBeUndefined();
    expect(JSON.parse(checked.content[0]?.text ?? "{}").reason).toBe("AlreadyExists");
    const params = { subscriptionId: SUB_ID, location: LOCATION, operationId: OPERATION_ID };
    expect((await server.callTool("servers_list_operation_results", params)).isError).toBeUndefined();
    expect((await server.callTool("servers_list_operation_statuses", params)).isError).toBeUndefined();
    expect(calls).toHaveLength(3);
  });

  test("server action tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listGatewayStatus")
        ? json(GATEWAY_STATUS)
        : url.pathname.endsWith("/skus")
          ? json(SKUS_EXISTING)
          : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const name of ["servers_resume", "servers_suspend", "servers_dissociate_gateway"]) {
      const result = await server.callTool(name, SERVER_PARAMS);
      expect(result.isError).toBeUndefined();
    }
    const gateway = await server.callTool("servers_list_gateway_status", SERVER_PARAMS);
    expect(gateway.isError).toBeUndefined();
    expect(JSON.parse(gateway.content[0]?.text ?? "{}").status).toBe("Live");
    const skus = await server.callTool("servers_list_skus_for_existing", SERVER_PARAMS);
    expect(skus.isError).toBeUndefined();
    expect(calls).toHaveLength(5);
  });

  test("servers_update and servers_list_by_resource_group handlers work end to end", async () => {
    const { fetch, calls } = mockFetch((_url, init) => (init?.method === "PATCH" ? json(SERVER) : json(SERVERS)));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("servers_update", { ...SERVER_PARAMS, body: UPDATE_BODY });
    expect(updated.isError).toBeUndefined();
    const grouped = await server.callTool("servers_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(grouped.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "GET"]);
    expect(calls[0]?.url.pathname).toBe(SERVER_PATH);
    expect(calls[1]?.url.pathname).toBe(RG_SERVERS_PATH);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
