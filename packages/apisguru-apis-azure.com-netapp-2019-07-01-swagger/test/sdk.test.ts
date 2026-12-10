import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CapacityPool,
  type FetchLike,
  type NetAppAccount,
  type Snapshot,
  type Volume,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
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
      url: url.toString(),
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

const SUB = "sub-1";
const RG = "rg-1";
const ACCOUNT = "account-1";
const POOL = "pool-1";
const VOLUME = "volume-1";
const SNAPSHOT = "snapshot-1";

const ACCOUNT_BODY: NetAppAccount = {
  location: "eastus",
  properties: { provisioningState: "Succeeded" },
};

const POOL_BODY: CapacityPool = {
  location: "eastus",
  properties: { serviceLevel: "Premium", size: 4398046511104 },
};

const VOLUME_BODY: Volume = {
  location: "eastus",
  properties: {
    creationToken: "some-amazing-filepath",
    subnetId: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualNetworks/vnet/subnets/sn",
    usageThreshold: 107374182400,
  },
};

const SNAPSHOT_BODY: Snapshot = {
  location: "eastus",
  properties: { created: "2017-08-15T13:23:33Z" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /providers/Microsoft.NetApp/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.NetApp/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    expect(await client.operationsList()).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkNameAvailability posts the flattened body to the location path", async () => {
    const payload = { isAvailable: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.checkNameAvailability(
      { subscriptionId: "sub id", location: "eastus" },
      { name: "account-1", resourceGroup: RG, type: "Microsoft.NetApp/netAppAccounts" }
    );
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.NetApp/locations/eastus/checkNameAvailability"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "account-1",
      resourceGroup: RG,
      type: "Microsoft.NetApp/netAppAccounts",
    });
  });

  test("accountsList and accountsGet build the account paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ACCOUNT_BODY] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.accountsList({ subscriptionId: SUB, resourceGroupName: RG });
    await client.accountsGet({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}`
    );
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("accountsCreateOrUpdate issues PUT with the account body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_BODY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT },
      ACCOUNT_BODY
    );
    expect(result).toEqual(ACCOUNT_BODY);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ACCOUNT_BODY);
  });

  test("accountsDelete tolerates the 202 long-running response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    expect(
      await client.accountsDelete({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT })
    ).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("pools create/get/update/delete use the capacity pool path", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL_BODY));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT, poolName: POOL };
    await client.poolsCreateOrUpdate(params, POOL_BODY);
    await client.poolsGet(params);
    await client.poolsUpdate(params, { properties: { size: 4398046511104 } });
    await client.poolsDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(
        `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}/capacityPools/${POOL}`
      );
    }
  });

  test("volumesList and mountTargetsList target the nested collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [VOLUME_BODY] }));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
    };
    await client.volumesList(params);
    await client.mountTargetsList(params);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}/capacityPools/${POOL}/volumes`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}/capacityPools/${POOL}/volumes/${VOLUME}/mountTargets`
    );
  });

  test("snapshots create/get/update/delete round-trip the snapshot resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SNAPSHOT_BODY));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
      snapshotName: SNAPSHOT,
    };
    expect(await client.snapshotsCreate(params, SNAPSHOT_BODY)).toEqual(SNAPSHOT_BODY);
    await client.snapshotsGet(params);
    await client.snapshotsUpdate(params, { tags: { env: "test" } });
    await client.snapshotsDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/snapshots/${SNAPSHOT}`)).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.accountsGet({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT })
    ).resolves.toEqual(ACCOUNT_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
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
    expect(() => client.buildUrl("/providers/Microsoft.NetApp/operations")).toThrow("Unsupported protocol");
    expect(() =>
      client.accountsGet({ subscriptionId: "", resourceGroupName: RG, accountName: ACCOUNT })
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
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /providers/Microsoft.NetApp/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.NetApp/netAppAccounts/read" }] };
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

  test("accounts_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("accounts_list", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("accounts_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("snapshots_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SNAPSHOT_BODY)).fetch }));
    const ok = await server.callTool("snapshots_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
      snapshotName: SNAPSHOT,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SNAPSHOT_BODY));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });

  test("volumes_create_or_update handler sends the volume body", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_BODY, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "volumes_create_or_update");
    if (!tool) {
      throw new Error("volumes_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
      body: VOLUME_BODY,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(VOLUME_BODY);
  });

  test("pools_delete handler serializes the empty long-running result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "pools_delete");
    if (!tool) {
      throw new Error("pools_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
