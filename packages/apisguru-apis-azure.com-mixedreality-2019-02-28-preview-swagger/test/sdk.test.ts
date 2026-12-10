import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityResponse,
  type FetchLike,
  type OperationList,
  type SpatialAnchorsAccount,
  type SpatialAnchorsAccountKeys,
  type SpatialAnchorsAccountList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const ACCOUNT: SpatialAnchorsAccount = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MixedReality/SpatialAnchorsAccounts/MyAccount",
  location: "eastus2euap",
  name: "MyAccount",
  properties: { accountDomain: "mixedreality.azure.com", accountId: "5007a881-6fb4-4c93-be52-942e355944a5" },
  tags: {},
  type: "Microsoft.MixedReality/SpatialAnchorsAccounts",
};

const ACCOUNT_LIST: SpatialAnchorsAccountList = {
  nextLink: "https://aka.ms/next",
  value: [ACCOUNT],
};

const KEYS: SpatialAnchorsAccountKeys = {
  primaryKey: "primary-value",
  secondaryKey: "secondary-value",
};

const BASE_ACCOUNT_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  spatialAnchorsAccountName: "MyAccount",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.MixedReality/operations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/locations/{location}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload: OperationList = {
      value: [
        {
          name: "Microsoft.MixedReality/SpatialAnchorsAccounts/read",
          display: { provider: "Microsoft.MixedReality" },
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.MixedReality/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-02-28-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkNameAvailabilityLocal posts the request body and encodes path params", async () => {
    const response: CheckNameAvailabilityResponse = {
      nameAvailable: "false",
      reason: "AlreadyExists",
      message: "taken",
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = createClient({ fetch });
    const result = await client.checkNameAvailabilityLocal({
      subscriptionId: "sub id",
      location: "eastus 2",
      body: { name: "MyAccount", type: "Microsoft.MixedReality/SpatialAnchorsAccounts" },
    });
    expect(result).toEqual(response);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.MixedReality/locations/eastus%202/checkNameAvailability"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "MyAccount",
      type: "Microsoft.MixedReality/SpatialAnchorsAccounts",
    });
  });

  test("list operations target the subscription and resource group collections", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch });
    await client.spatialAnchorsAccountsListBySubscription({ subscriptionId: "sub" });
    await client.spatialAnchorsAccountsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.MixedReality/spatialAnchorsAccounts"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MixedReality/spatialAnchorsAccounts"
    );
  });

  test("spatialAnchorsAccountsGet sends the bearer token and returns the account", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.spatialAnchorsAccountsGet(BASE_ACCOUNT_PARAMS);
    expect(result).toEqual(ACCOUNT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MixedReality/spatialAnchorsAccounts/MyAccount"
    );
  });

  test("create and update issue PUT and PATCH with the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch });
    await client.spatialAnchorsAccountsCreate({ ...BASE_ACCOUNT_PARAMS, body: ACCOUNT });
    await client.spatialAnchorsAccountsUpdate({
      ...BASE_ACCOUNT_PARAMS,
      body: { ...ACCOUNT, tags: { hero: "romeo" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ACCOUNT);
    expect(JSON.parse(calls[1]?.body ?? "{}").tags).toEqual({ hero: "romeo" });
  });

  test("spatialAnchorsAccountsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.spatialAnchorsAccountsDelete(BASE_ACCOUNT_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getKeys and regenerateKeys share the keys path with GET and POST", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    await client.spatialAnchorsAccountsGetKeys(BASE_ACCOUNT_PARAMS);
    await client.spatialAnchorsAccountsRegenerateKeys({ ...BASE_ACCOUNT_PARAMS, body: { serial: 2 } });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MixedReality/spatialAnchorsAccounts/MyAccount/keys"
    );
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ serial: 2 });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.spatialAnchorsAccountsGet(BASE_ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.MixedReality/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.spatialAnchorsAccountsGet({ ...BASE_ACCOUNT_PARAMS, subscriptionId: "" })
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain("GET /providers/Microsoft.MixedReality/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{spatialAnchorsAccountName}/keys"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload: OperationList = { value: [{ name: "Microsoft.MixedReality/register/action" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("spatial_anchors_accounts_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("spatial_anchors_accounts_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("spatial_anchors_accounts_get", BASE_ACCOUNT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list tool returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ACCOUNT_LIST)).fetch }));
    const ok = await server.callTool("spatial_anchors_accounts_list_by_subscription", {
      subscriptionId: "sub",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ACCOUNT_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("check_name_availability_local maps flat input to the request body", async () => {
    const response: CheckNameAvailabilityResponse = { nameAvailable: "true" };
    const { fetch, calls } = mockFetch(() => json(response));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("check_name_availability_local", {
      subscriptionId: "sub",
      location: "eastus2euap",
      name: "MyAccount",
      type: "Microsoft.MixedReality/SpatialAnchorsAccounts",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(response));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "MyAccount",
      type: "Microsoft.MixedReality/SpatialAnchorsAccounts",
    });
  });

  test("delete and regenerate_keys handlers serialize results", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : json(KEYS)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const deleteTool = tools.find((entry) => entry.name === "spatial_anchors_accounts_delete");
    const regenerateTool = tools.find((entry) => entry.name === "spatial_anchors_accounts_regenerate_keys");
    if (!deleteTool || !regenerateTool) {
      throw new Error("expected delete and regenerate_keys tools");
    }
    const deleted = await deleteTool.handler(BASE_ACCOUNT_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    const regenerated = await regenerateTool.handler({ ...BASE_ACCOUNT_PARAMS, serial: 1 });
    expect(regenerated.content[0]?.text).toBe(JSON.stringify(KEYS));
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ serial: 1 });
  });
});
