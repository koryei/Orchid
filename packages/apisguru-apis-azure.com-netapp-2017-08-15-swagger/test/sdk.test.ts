import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetAppClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetAppAccount,
  type Snapshot,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-netapp";
const ACCOUNT = "account1";
const POOL = "pool1";
const VOLUME = "volume1";
const SNAPSHOT = "snapshot1";
const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  accountName: ACCOUNT,
};
const POOL_SCOPE = { ...SCOPE, poolName: POOL };
const VOLUME_SCOPE = { ...POOL_SCOPE, volumeName: VOLUME };
const SNAPSHOT_SCOPE = { ...VOLUME_SCOPE, snapshotName: SNAPSHOT };
const ACCOUNT_ROOT = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.NetApp/netAppAccounts`;
const POOL_ROOT = `${ACCOUNT_ROOT}/${ACCOUNT}/capacityPools`;
const VOLUMES_COLLECTION = `${POOL_ROOT}/${POOL}/volumes`;
const VOLUME_ROOT = `${VOLUMES_COLLECTION}/${VOLUME}`;
const SNAPSHOTS_COLLECTION = `${VOLUME_ROOT}/snapshots`;
const SNAPSHOT_ROOT = `${SNAPSHOTS_COLLECTION}/${SNAPSHOT}`;

const ACCOUNT_TMPL =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts";
const POOL_TMPL = `${ACCOUNT_TMPL}/{accountName}/capacityPools`;
const VOLUME_TMPL = `${POOL_TMPL}/{poolName}/volumes`;
const SNAPSHOT_TMPL = `${VOLUME_TMPL}/{volumeName}/snapshots`;

const EXPECTED_OPERATIONS = [
  "GET /providers/Microsoft.NetApp/operations",
  `GET ${ACCOUNT_TMPL}`,
  `DELETE ${ACCOUNT_TMPL}/{accountName}`,
  `GET ${ACCOUNT_TMPL}/{accountName}`,
  `PATCH ${ACCOUNT_TMPL}/{accountName}`,
  `PUT ${ACCOUNT_TMPL}/{accountName}`,
  `GET ${POOL_TMPL}`,
  `DELETE ${POOL_TMPL}/{poolName}`,
  `GET ${POOL_TMPL}/{poolName}`,
  `PATCH ${POOL_TMPL}/{poolName}`,
  `PUT ${POOL_TMPL}/{poolName}`,
  `GET ${VOLUME_TMPL}`,
  `DELETE ${VOLUME_TMPL}/{volumeName}`,
  `GET ${VOLUME_TMPL}/{volumeName}`,
  `PATCH ${VOLUME_TMPL}/{volumeName}`,
  `PUT ${VOLUME_TMPL}/{volumeName}`,
  `GET ${VOLUME_TMPL}/{volumeName}/mountTargets`,
  `GET ${SNAPSHOT_TMPL}`,
  `DELETE ${SNAPSHOT_TMPL}/{snapshotName}`,
  `GET ${SNAPSHOT_TMPL}/{snapshotName}`,
  `PATCH ${SNAPSHOT_TMPL}/{snapshotName}`,
  `PUT ${SNAPSHOT_TMPL}/{snapshotName}`,
].sort();

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(22);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(
      EXPECTED_OPERATIONS
    );
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(22);
  });
});

describe("NetAppClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.NetApp/netAppAccounts/read", origin: "user" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetAppClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload as never);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-08-15");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAccounts and getAccount build nested Azure resource paths", async () => {
    const account: NetAppAccount = {
      location: "eastus",
      properties: { provisioningState: "Succeeded" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [account] }) : json(account)
    );
    const client = createClient({ fetch });
    await client.listAccounts(SUBSCRIPTION, RESOURCE_GROUP);
    await client.getAccount(SCOPE);
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.pathname).toBe(ACCOUNT_ROOT);
    const getUrl = new URL(calls[1]?.url ?? "");
    expect(getUrl.pathname).toBe(`${ACCOUNT_ROOT}/${ACCOUNT}`);
    expect(getUrl.searchParams.get("api-version")).toBe("2017-08-15");
  });

  test("createOrUpdateAccount sends a JSON body and deleteAccount resolves on 202", async () => {
    const account: NetAppAccount = {
      location: "eastus",
      properties: { activeDirectories: [{ domain: "contoso.com" }] },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(account, 201) : new Response(null, { status: 202 })
    );
    const client = new NetAppClient({ fetch });
    const created = await client.createOrUpdateAccount(SCOPE, account);
    expect(created).toEqual(account);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(account);

    await expect(client.deleteAccount(SCOPE)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ACCOUNT_ROOT}/${ACCOUNT}`);
  });

  test("volume and pool helpers keep deep paths and forward patch bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus", properties: {} }));
    const client = new NetAppClient({ fetch });
    await client.updateVolume(VOLUME_SCOPE, { properties: { usageThreshold: 107374182400 } });
    await client.updatePool(POOL_SCOPE, { properties: { serviceLevel: "Ultra" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(VOLUME_ROOT);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { usageThreshold: 107374182400 } });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${POOL_ROOT}/${POOL}`);
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { serviceLevel: "Ultra" } });
  });

  test("listMountTargets and listSnapshots hit the volume sub-resources", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ location: "eastus", properties: { fileSystemId: "fs" } }] })
        : json({ value: [] })
    );
    const client = new NetAppClient({ fetch });
    const mountTargets = await client.listMountTargets(VOLUME_SCOPE);
    expect(mountTargets.value?.[0]?.properties.fileSystemId).toBe("fs");
    const snapshots = await client.listSnapshots(VOLUME_SCOPE);
    expect(snapshots.value).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VOLUME_ROOT}/mountTargets`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(SNAPSHOTS_COLLECTION);
  });

  test("createSnapshot sends the body and deleteSnapshot resolves on 204", async () => {
    const snapshot: Snapshot = {
      location: "eastus",
      properties: { fileSystemId: "9760acf5-4638-11e7-9bdb-020073ca3333" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(snapshot, 201) : new Response(null, { status: 204 })
    );
    const client = new NetAppClient({ fetch });
    const created = await client.createSnapshot(SNAPSHOT_SCOPE, snapshot);
    expect(created).toEqual(snapshot);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(snapshot);
    await expect(client.deleteSnapshot(SNAPSHOT_SCOPE)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(SNAPSHOT_ROOT);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const accounts = { value: [{ location: "eastus", properties: {} }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(accounts)
    );
    const client = new NetAppClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccounts(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(accounts as never);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new NetAppClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAccounts(SUBSCRIPTION, RESOURCE_GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new NetAppClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAccount({ ...SCOPE, accountName: "../secrets" })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetAppClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new NetAppClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new NetAppClient().buildUrl("/providers", { "api-version": "2017-08-15" })).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(22);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new NetAppClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("volumes_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new NetAppClient({ fetch }));
    const invalid = await server.callTool("volumes_get", { ...VOLUME_SCOPE, volumeName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("volumes_get", VOLUME_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("snapshots_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ location: "eastus", properties: { fileSystemId: "fs" } })
    );
    const server = createMcpServer(new NetAppClient({ fetch }));
    const result = await server.callTool("snapshots_create", {
      ...SNAPSHOT_SCOPE,
      body: { location: "eastus", properties: { fileSystemId: "fs" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SNAPSHOT_ROOT);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { fileSystemId: "fs" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });
});
