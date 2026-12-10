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
  body: string | undefined;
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

const SUB = "D633CC2E-722B-4AE1-B636-BBD9E4C60ED9";
const RG = "myRG";
const ACCOUNT = "account1";
const POOL = "pool1";
const VOLUME = "volume1";
const SNAPSHOT = "snapshot1";
const ACCOUNTS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts";
const ACCOUNTS_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    expect(SDK_ENDPOINTS.length).toBe(24);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /providers/Microsoft.NetApp/operations");
    expect(keys).toContain(`GET ${ACCOUNTS_TEMPLATE}`);
    expect(keys).toContain(
      `DELETE ${ACCOUNTS_TEMPLATE}/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}`
    );
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with the api-version query", async () => {
    const payload = { value: [{ name: "Microsoft.NetApp/accounts/read", origin: "user" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsList encodes path parameters and returns the account list", async () => {
    const payload = { value: [{ name: ACCOUNT, location: "eastus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.accountsList(SUB, RG);
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNTS_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("accountsCreateOrUpdate sends a JSON body on PUT", async () => {
    const body = { location: "eastus", properties: { activeDirectories: [] } };
    const { fetch, calls } = mockFetch(() => json({ ...body, id: "/id/account1" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.accountsCreateOrUpdate(SUB, RG, ACCOUNT, body);
    expect(result.id).toBe("/id/account1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNTS_PATH}/${ACCOUNT}`);
  });

  test("poolsList and volumesList walk nested resource paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.poolsList(SUB, RG, ACCOUNT);
    await client.volumesList(SUB, RG, ACCOUNT, POOL);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNTS_PATH}/${ACCOUNT}/capacityPools`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ACCOUNTS_PATH}/${ACCOUNT}/capacityPools/${POOL}/volumes`);
  });

  test("mountTargetsList and snapshotsList target volume sub-resources", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.mountTargetsList(SUB, RG, ACCOUNT, POOL, VOLUME);
    await client.snapshotsList(SUB, RG, ACCOUNT, POOL, VOLUME);
    const base = `${ACCOUNTS_PATH}/${ACCOUNT}/capacityPools/${POOL}/volumes/${VOLUME}`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/mountTargets`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/snapshots`);
  });

  test("snapshotsCreate posts a snapshot body and returns the created snapshot", async () => {
    const created = { name: SNAPSHOT, location: "eastus", properties: { snapshotId: "abc" } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.snapshotsCreate(SUB, RG, ACCOUNT, POOL, VOLUME, SNAPSHOT, { location: "eastus" });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/snapshots/${SNAPSHOT}`)).toBe(true);
  });

  test("snapshotsDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.snapshotsDelete(SUB, RG, ACCOUNT, POOL, VOLUME, SNAPSHOT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("checkNameAvailability posts the request body", async () => {
    const body = { name: "account1", resourceGroup: RG, type: "Microsoft.NetApp/netAppAccounts" } as const;
    const { fetch, calls } = mockFetch(() => json({ isAvailable: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkNameAvailability(SUB, "eastus", body);
    expect(result.isAvailable).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.NetApp/locations/eastus/checkNameAvailability`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.accountsList(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.poolsGet(SUB, RG, ACCOUNT, POOL).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.accountsGet(SUB, RG, ACCOUNT)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, unsafe path parameters and missing params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.NetApp/operations")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    const params = { subscriptionId: SUB, resourceGroupName: RG, accountName: "../escape" };
    expect(() => safe.buildUrl(`${ACCOUNTS_TEMPLATE}/{accountName}`, params)).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl(`${ACCOUNTS_TEMPLATE}/{accountName}`, {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("honours custom headers and api version overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      apiVersion: "2020-01-01",
      headers: { Authorization: "Bearer token" },
    });
    await client.accountsList(SUB, RG);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(24);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: ACCOUNT }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_list");
    if (!tool) {
      throw new Error("accounts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: ACCOUNT }] });
  });

  test("accounts_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("accounts_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("accounts_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("volumes_create_or_update handler rejects an invalid volume body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: VOLUME }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("volumes_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
      body: { location: "eastus", properties: { creationToken: "short" } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("volumes_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
      body: {
        location: "eastus",
        properties: {
          creationToken: "some-amazing-filepath",
          subnetId: "/subscriptions/x/resourceGroups/y/providers/Microsoft.Network/virtualNetworks/v/subnets/s",
          usageThreshold: 107374182400,
        },
      },
    });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });
});
