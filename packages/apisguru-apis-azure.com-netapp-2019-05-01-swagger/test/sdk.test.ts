import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const ACCOUNT = {
  location: "eastus",
  properties: { provisioningState: "Succeeded" },
};
const POOL = {
  location: "eastus",
  properties: { poolId: "9760acf5-4638-11e7-9bdb-020073ca7778", serviceLevel: "Premium", size: 4398046511104 },
};
const VOLUME = {
  location: "eastus",
  properties: {
    creationToken: "some-amazing-filepath",
    subnetId: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/virtualNetworks/v/subnets/s",
    usageThreshold: 107374182400,
  },
};
const SNAPSHOT = {
  location: "eastus",
  properties: { fileSystemId: "9760acf5-4638-11e7-9bdb-020073ca3333", provisioningState: "Created" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /providers/Microsoft.NetApp/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList calls the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.operationsList();
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsGet builds the nested resource path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = createClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const account = await client.accountsGet({ accountName: "acc", resourceGroupName: "rg" });
    expect(account).toEqual(ACCOUNT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.NetApp/netAppAccounts/acc`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("accountsCreateOrUpdate sends the JSON body with a PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.accountsCreateOrUpdate({ accountName: "acc", resourceGroupName: "rg", body: ACCOUNT });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ACCOUNT);
  });

  test("poolsUpdate and volumesDelete hit the derived nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.poolsUpdate({
      accountName: "acc",
      poolName: "pool",
      resourceGroupName: "rg",
      body: { properties: { serviceLevel: "Ultra" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/netAppAccounts/acc/capacityPools/pool")).toBe(true);

    const second = mockFetch(() => new Response(null, { status: 204 }));
    const deleting = new OrchidClient({ fetch: second.fetch, subscriptionId: SUB });
    await deleting.volumesDelete({
      accountName: "acc",
      poolName: "pool",
      resourceGroupName: "rg",
      volumeName: "vol",
    });
    expect(second.calls[0]?.method).toBe("DELETE");
    expect(
      new URL(second.calls[0]?.url ?? "").pathname.endsWith("/capacityPools/pool/volumes/vol")
    ).toBe(true);
  });

  test("snapshotsCreate and mountTargetsList cover the deepest resources", async () => {
    const { fetch, calls } = mockFetch(() => json(SNAPSHOT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = { accountName: "acc", poolName: "pool", resourceGroupName: "rg", volumeName: "vol" };
    await client.snapshotsCreate({ ...scope, snapshotName: "snap", body: SNAPSHOT });
    await client.mountTargetsList(scope);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/volumes/vol/snapshots/snap")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/volumes/vol/mountTargets")).toBe(true);
  });

  test("checkNameAvailability posts a typed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ isAvailable: true }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.checkNameAvailability({
      location: "eastus",
      body: { name: "acc", resourceGroup: "rg", type: "Microsoft.NetApp/netAppAccounts" },
    });
    expect(result.isAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.NetApp/locations/eastus/checkNameAvailability`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, subscriptionId: SUB });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing subscription ids", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.NetApp/operations")).toThrow("Unsupported protocol");

    const noSub = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => noSub.accountsList({ resourceGroupName: "rg" })).toThrow("Missing required subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" }, subscriptionId: SUB });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every MCP tool maps to a distinct endpoint", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(24);
  });

  test("accounts_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "accounts_get");
    if (!tool) {
      throw new Error("accounts_get tool missing");
    }
    const result = await tool.handler({ accountName: "acc", resourceGroupName: "rg" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(ACCOUNT);
    expect(calls).toHaveLength(1);
  });

  test("accounts_delete handler reports success for an empty body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "accounts_delete");
    if (!tool) {
      throw new Error("accounts_delete tool missing");
    }
    const result = await tool.handler({ accountName: "acc", resourceGroupName: "rg" });
    expect(result.content[0]?.text).toBe("ok");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("pools_get", { poolName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("pools_get", {
      accountName: "acc",
      poolName: "pool",
      resourceGroupName: "rg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("volumes_create_or_update validates the required body fields", async () => {
    const { fetch } = mockFetch(() => json(VOLUME, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const scope = { accountName: "acc", poolName: "pool", resourceGroupName: "rg", volumeName: "vol" };
    const rejected = await server.callTool("volumes_create_or_update", { ...scope, body: { location: "eastus" } });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("volumes_create_or_update", { ...scope, body: VOLUME });
    expect(accepted.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
    expect(server.name).toBe("apisguru-apis-azure.com-netapp-2019-05-01-swagger");
  });
});
