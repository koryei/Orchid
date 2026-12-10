import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CAPACITIES,
  CAPACITY,
  CAPACITY_NAME,
  CAPACITY_PARAMS,
  CAPACITY_PATH,
  LOCATION,
  LOCATION_BASE,
  NAME_AVAILABILITY,
  OPERATIONS,
  OPERATIONS_PATH,
  RG,
  RG_CAPACITIES_PATH,
  SKUS_EXISTING,
  SKUS_NEW,
  SUB_CAPACITIES_PATH,
  SUB_ID,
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
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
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
      "Capacities_List",
      "Capacities_CheckNameAvailability",
      "Capacities_ListSkus",
      "Capacities_ListByResourceGroup",
      "Capacities_Delete",
      "Capacities_GetDetails",
      "Capacities_Update",
      "Capacities_Create",
      "Capacities_Resume",
      "Capacities_ListSkusForCapacity",
      "Capacities_Suspend",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(OPERATIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("capacitiesList and capacitiesListSkus use the subscription scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === SUB_SKUS_PATH ? json(SKUS_NEW) : json(CAPACITIES)
    );
    const client = new OrchidClient({ fetch });
    const capacities = await client.capacitiesList(SUB_ID);
    const skus = await client.capacitiesListSkus(SUB_ID);
    expect(capacities.value).toHaveLength(1);
    expect(skus.value).toHaveLength(3);
    expect(calls.map((call) => call.url.pathname)).toEqual([SUB_CAPACITIES_PATH, SUB_SKUS_PATH]);
  });

  test("capacitiesCheckNameAvailability posts the body to the location route", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_AVAILABILITY));
    const client = createClient({ fetch });
    const result = await client.capacitiesCheckNameAvailability(
      { subscriptionId: SUB_ID, location: LOCATION },
      { name: CAPACITY_NAME, type: "Microsoft.PowerBIDedicated/capacities" }
    );
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${LOCATION_BASE}/checkNameAvailability`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: CAPACITY_NAME,
      type: "Microsoft.PowerBIDedicated/capacities",
    });
  });

  test("capacitiesListByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CAPACITIES));
    const client = new OrchidClient({ fetch });
    const result = await client.capacitiesListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.value[0]?.name).toBe(CAPACITY_NAME);
    expect(calls[0]?.url.pathname).toBe(RG_CAPACITIES_PATH);
  });

  test("capacitiesGetDetails and capacitiesDelete use the capacity scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CAPACITY)
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const details = await client.capacitiesGetDetails(CAPACITY_PARAMS);
    expect(details.sku.name).toBe("A1");
    const deleted = await client.capacitiesDelete(CAPACITY_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([CAPACITY_PATH, CAPACITY_PATH]);
  });

  test("capacitiesCreate uses PUT and capacitiesUpdate uses PATCH with bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(CAPACITY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.capacitiesCreate(CAPACITY_PARAMS, {
      location: LOCATION,
      sku: { name: "A1", tier: "PBIE_Azure" },
    });
    expect(created.name).toBe(CAPACITY_NAME);
    await client.capacitiesUpdate(CAPACITY_PARAMS, UPDATE_BODY);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("capacity lifecycle actions target their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/skus") ? json(SKUS_EXISTING) : new Response(null, { status: 200 })));
    const client = new OrchidClient({ fetch });
    await client.capacitiesResume(CAPACITY_PARAMS);
    const skus = await client.capacitiesListSkusForCapacity(CAPACITY_PARAMS);
    await client.capacitiesSuspend(CAPACITY_PARAMS);
    expect(skus.value).toHaveLength(2);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CAPACITY_PATH}/resume`,
      `${CAPACITY_PATH}/skus`,
      `${CAPACITY_PATH}/suspend`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET", "POST"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CAPACITY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.capacitiesGetDetails(CAPACITY_PARAMS)).resolves.toEqual(CAPACITY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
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

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.capacitiesGetDetails(CAPACITY_PARAMS)).rejects.toThrow("HTTP 404");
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
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(OPERATIONS_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(OPERATIONS_PATH).toString()).toContain(OPERATIONS_PATH);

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

  test("operations_list handler executes the SDK call", async () => {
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

  test("capacities_get_details validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("capacities_get_details", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      dedicatedCapacityName: "UPPER",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("capacities_get_details", CAPACITY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("capacities_create and capacities_delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CAPACITY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("capacities_create", {
      ...CAPACITY_PARAMS,
      body: { location: LOCATION, sku: { name: "A1" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CAPACITY_NAME);
    const deleted = await server.callTool("capacities_delete", CAPACITY_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("capacity action tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/skus") ? json(SKUS_EXISTING) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const name of ["capacities_resume", "capacities_suspend"]) {
      const result = await server.callTool(name, CAPACITY_PARAMS);
      expect(result.isError).toBeUndefined();
    }
    const skus = await server.callTool("capacities_list_skus_for_capacity", CAPACITY_PARAMS);
    expect(skus.isError).toBeUndefined();
    expect(JSON.parse(skus.content[0]?.text ?? "{}").value).toHaveLength(2);
    expect(calls).toHaveLength(3);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
