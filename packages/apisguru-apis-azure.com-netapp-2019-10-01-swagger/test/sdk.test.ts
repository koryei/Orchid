import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CapacityPool,
  type FetchLike,
  type Volume,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "D633CC2E-722B-4AE1-B636-BBD9E4C60ED9";
const RESOURCE_GROUP = "myRG";
const ACCOUNT = "account1";
const POOL = "pool1";
const VOLUME = "volume1";
const SNAPSHOT = "snapshot1";

const ACCOUNTS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.NetApp/netAppAccounts`;
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/${ACCOUNT}`;
const POOL_PATH = `${ACCOUNT_PATH}/capacityPools/${POOL}`;
const VOLUME_PATH = `${POOL_PATH}/volumes/${VOLUME}`;
const SNAPSHOT_PATH = `${VOLUME_PATH}/snapshots/${SNAPSHOT}`;

const ACCOUNT_BODY = {
  id: ACCOUNT_PATH,
  location: "eastus",
  name: ACCOUNT,
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.NetApp/netAppAccounts",
};
const POOL_BODY: CapacityPool = {
  id: POOL_PATH,
  location: "eastus",
  name: `${ACCOUNT}/${POOL}`,
  properties: {
    poolId: "9760acf5-4638-11e7-9bdb-020073ca7778",
    provisioningState: "Succeeded",
    serviceLevel: "Premium",
    size: 4398046511104,
  },
  type: "Microsoft.NetApp/netAppAccounts/capacityPools",
};
const VOLUME_BODY: Volume = {
  id: VOLUME_PATH,
  location: "eastus",
  name: `${ACCOUNT}/${POOL}/${VOLUME}`,
  properties: {
    creationToken: "some-amazing-filepath",
    fileSystemId: "9760acf5-4638-11e7-9bdb-020073ca7778",
    provisioningState: "Succeeded",
    serviceLevel: "Premium",
    subnetId: `/subscriptions/${SUB_ID}/resourceGroups/myRP/providers/Microsoft.Network/virtualNetworks/testvnet3/subnets/testsubnet3`,
    usageThreshold: 107374182400,
  },
  type: "Microsoft.NetApp/netAppAccounts/capacityPools/volumes",
};
const SNAPSHOT_BODY = {
  id: SNAPSHOT_PATH,
  location: "eastus",
  name: `${ACCOUNT}/${POOL}/${VOLUME}/${SNAPSHOT}`,
  properties: {
    created: "2017-08-15T13:23:33Z",
    fileSystemId: "9760acf5-4638-11e7-9bdb-020073ca3333",
    provisioningState: "Succeeded",
    snapshotId: "9760acf5-4638-11e7-9bdb-020073ca3333",
  },
  type: "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots",
};
const OPERATIONS = {
  value: [
    {
      display: { operation: "read", provider: "Microsoft NetApp", resource: "operations" },
      name: "Microsoft.NetApp/operations/read",
      origin: "user,system",
    },
  ],
};
const REPLICATION_STATUS = {
  errorMessage: "",
  healthy: true,
  mirrorState: "Mirrored",
  relationshipStatus: "Idle",
  totalProgress: "1048576",
};
const MOUNT_TARGETS = {
  value: [
    {
      id: `${VOLUME_PATH}/mountTargets/target1`,
      location: "eastus",
      name: `${ACCOUNT}/${POOL}/${VOLUME}/target1`,
      properties: {
        endIp: "1.2.3.4",
        fileSystemId: "9760acf5-4638-11e7-9bdb-020073ca3333",
        gateway: "1.2.3.1",
        ipAddress: "1.2.3.4",
        mountTargetId: "9760acf5-4638-11e7-9bdb-020073ca3333",
        netmask: "255.255.255.0",
        provisioningState: "Succeeded",
        smbServerFqdn: "fullyqualified.domainname.com",
        startIp: "1.2.3.4",
        subnet: "1.2.3.4",
      },
      type: "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/mountTargets",
    },
  ],
};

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

const ACCOUNT_SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT } as const;
const POOL_SCOPE = { ...ACCOUNT_SCOPE, poolName: POOL } as const;
const VOLUME_SCOPE = { ...POOL_SCOPE, volumeName: VOLUME } as const;
const SNAPSHOT_SCOPE = { ...VOLUME_SCOPE, snapshotName: SNAPSHOT } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(29);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(29);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(29);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("NetAppResource_CheckFilePathAvailability");
  });
});

describe("OrchidClient", () => {
  test("listOperations targets the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.NetApp/operations/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("account CRUD round-trips through the SDK with the right verbs and bodies", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname === ACCOUNTS_PATH) return json({ value: [ACCOUNT_BODY] });
      return json(ACCOUNT_BODY);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listAccounts({ resourceGroupName: RESOURCE_GROUP });
    expect(list.value?.[0]?.location).toBe("eastus");
    const fetched = await client.getAccount(ACCOUNT_SCOPE);
    expect(fetched.name).toBe(ACCOUNT);
    const created = await client.createOrUpdateAccount(ACCOUNT_SCOPE, {
      location: "eastus",
      properties: { activeDirectories: [{ dns: "10.0.0.4", domain: "contoso.com" }] },
    });
    expect(created.location).toBe("eastus");
    const patched = await client.updateAccount(ACCOUNT_SCOPE, { tags: { env: "test" } });
    expect(patched.type).toBe("Microsoft.NetApp/netAppAccounts");
    const deleted = await client.deleteAccount(ACCOUNT_SCOPE);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(ACCOUNTS_PATH);
    for (const call of calls.slice(1)) {
      expect(call.url.pathname).toBe(ACCOUNT_PATH);
    }
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { activeDirectories: [{ dns: "10.0.0.4", domain: "contoso.com" }] },
    });
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("pool and volume listing interpolate every path parameter", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/volumes") ? json({ value: [VOLUME_BODY] }) : json({ value: [POOL_BODY] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const pools = await client.listPools(ACCOUNT_SCOPE);
    expect(pools.value?.[0]?.properties.serviceLevel).toBe("Premium");
    const volumes = await client.listVolumes(POOL_SCOPE);
    expect(volumes.value?.[0]?.properties.creationToken).toBe("some-amazing-filepath");
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/capacityPools`);
    expect(calls[1]?.url.pathname).toBe(`${POOL_PATH}/volumes`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-10-01");
  });

  test("volume create sends the PUT body and update uses PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, init) => json(VOLUME_BODY, init?.method === "PUT" ? 201 : 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateVolume(VOLUME_SCOPE, VOLUME_BODY);
    expect(created.properties.usageThreshold).toBe(107374182400);
    const updated = await client.updateVolume(VOLUME_SCOPE, { properties: { serviceLevel: "Ultra" } });
    expect(updated.name).toBe(`${ACCOUNT}/${POOL}/${VOLUME}`);
    expect(calls[0]?.url.pathname).toBe(VOLUME_PATH);
    expect(calls[1]?.url.pathname).toBe(VOLUME_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.creationToken).toBe("some-amazing-filepath");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { serviceLevel: "Ultra" } });
  });

  test("replication, mount target and snapshot helpers hit their sub-resources", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/mountTargets")) return json(MOUNT_TARGETS);
      if (url.pathname.endsWith("/replicationStatus")) return json(REPLICATION_STATUS);
      if (url.pathname.endsWith("/snapshots")) return json({ value: [SNAPSHOT_BODY] });
      return new Response(null, { status: 202 });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.authorizeReplication(VOLUME_SCOPE, { remoteVolumeResourceId: "/remote/volume" });
    await client.breakReplication(VOLUME_SCOPE);
    await client.deleteReplication(VOLUME_SCOPE);
    await client.resyncReplication(VOLUME_SCOPE);
    const targets = await client.listMountTargets(VOLUME_SCOPE);
    expect(targets.value?.[0]?.properties.ipAddress).toBe("1.2.3.4");
    const status = await client.getReplicationStatus(VOLUME_SCOPE);
    expect(status.healthy).toBe(true);
    const snapshots = await client.listSnapshots(VOLUME_SCOPE);
    expect(snapshots.value?.[0]?.properties?.snapshotId).toBe("9760acf5-4638-11e7-9bdb-020073ca3333");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${VOLUME_PATH}/authorizeReplication`,
      `${VOLUME_PATH}/breakReplication`,
      `${VOLUME_PATH}/deleteReplication`,
      `${VOLUME_PATH}/resyncReplication`,
      `${VOLUME_PATH}/mountTargets`,
      `${VOLUME_PATH}/replicationStatus`,
      `${VOLUME_PATH}/snapshots`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ remoteVolumeResourceId: "/remote/volume" });
  });

  test("snapshot CRUD dispatches GET, PUT, PATCH and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(SNAPSHOT_BODY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.getSnapshot(SNAPSHOT_SCOPE);
    await client.createSnapshot(SNAPSHOT_SCOPE, { location: "eastus" });
    await client.updateSnapshot(SNAPSHOT_SCOPE, { tags: { a: "b" } });
    await client.deleteSnapshot(SNAPSHOT_SCOPE);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(call.url.pathname).toBe(SNAPSHOT_PATH);
    }
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "eastus" });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("location availability checks post to the subscription-scoped paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ isAvailable: true }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = {
      name: ACCOUNT,
      resourceGroup: RESOURCE_GROUP,
      type: "Microsoft.NetApp/netAppAccounts",
    } as const;
    const filePath = await client.checkFilePathAvailability({ location: "eastus" }, body);
    expect(filePath.isAvailable).toBe(true);
    const name = await client.checkNameAvailability({ location: "eastus" }, body);
    expect(name.isAvailable).toBe(true);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.NetApp/locations/eastus/checkFilePathAvailability`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.NetApp/locations/eastus/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(POOL_BODY)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getPool(POOL_SCOPE)).resolves.toEqual(POOL_BODY);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getAccount(ACCOUNT_SCOPE)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listOperations()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in custom headers", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nX-Injected: evil" },
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_BODY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getAccount(ACCOUNT_SCOPE);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("netapp_accounts_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT_BODY));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "netapp_accounts_get");
    if (!tool) {
      throw new Error("netapp_accounts_get tool missing");
    }
    const result = await tool.handler(ACCOUNT_SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT_BODY));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("netapp_accounts_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("netapp_accounts_get", ACCOUNT_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("account create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT_BODY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const created = await server.callTool("netapp_accounts_create_or_update", {
      ...ACCOUNT_SCOPE,
      account: { location: "eastus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ACCOUNT);
    const updated = await server.callTool("netapp_accounts_update", {
      ...ACCOUNT_SCOPE,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("netapp_accounts_delete", ACCOUNT_SCOPE);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(ACCOUNT_PATH);
  });

  test("pool, volume and snapshot tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/snapshots")) return json({ value: [SNAPSHOT_BODY] });
      if (url.pathname.endsWith("/volumes")) return json({ value: [VOLUME_BODY] });
      if (url.pathname.endsWith("/capacityPools")) return json({ value: [POOL_BODY] });
      if (url.pathname.includes("/snapshots/")) return json(SNAPSHOT_BODY);
      if (url.pathname.includes("/volumes/")) return json(VOLUME_BODY);
      return json(POOL_BODY);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("netapp_pools_list", ACCOUNT_SCOPE);
    await server.callTool("netapp_volumes_list", POOL_SCOPE);
    await server.callTool("netapp_volumes_get", VOLUME_SCOPE);
    await server.callTool("netapp_snapshots_list", VOLUME_SCOPE);
    await server.callTool("netapp_snapshots_get", SNAPSHOT_SCOPE);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCOUNT_PATH}/capacityPools`,
      `${POOL_PATH}/volumes`,
      VOLUME_PATH,
      `${VOLUME_PATH}/snapshots`,
      SNAPSHOT_PATH,
    ]);
  });

  test("replication and mount target tools reach their sub-resources", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/mountTargets")) return json(MOUNT_TARGETS);
      if (url.pathname.endsWith("/replicationStatus")) return json(REPLICATION_STATUS);
      return new Response(null, { status: 202 });
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("netapp_volumes_authorize_replication", {
      ...VOLUME_SCOPE,
      parameters: { remoteVolumeResourceId: "/remote/volume" },
    });
    await server.callTool("netapp_volumes_break_replication", VOLUME_SCOPE);
    await server.callTool("netapp_volumes_delete_replication", VOLUME_SCOPE);
    await server.callTool("netapp_volumes_resync_replication", VOLUME_SCOPE);
    const targets = await server.callTool("netapp_mount_targets_list", VOLUME_SCOPE);
    expect(JSON.parse(targets.content[0]?.text ?? "{}").value[0].properties.ipAddress).toBe("1.2.3.4");
    const status = await server.callTool("netapp_volumes_replication_status", VOLUME_SCOPE);
    expect(JSON.parse(status.content[0]?.text ?? "{}").mirrorState).toBe("Mirrored");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${VOLUME_PATH}/authorizeReplication`,
      `${VOLUME_PATH}/breakReplication`,
      `${VOLUME_PATH}/deleteReplication`,
      `${VOLUME_PATH}/resyncReplication`,
      `${VOLUME_PATH}/mountTargets`,
      `${VOLUME_PATH}/replicationStatus`,
    ]);
  });

  test("availability checks and operations listing are exposed as tools", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json(OPERATIONS) : json({ isAvailable: false, reason: "AlreadyExists" })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const operations = await server.callTool("netapp_operations_list", {});
    expect(JSON.parse(operations.content[0]?.text ?? "{}").value[0].origin).toBe("user,system");
    const check = await server.callTool("netapp_check_name_availability", {
      subscriptionId: SUB_ID,
      location: "eastus",
      parameters: { name: ACCOUNT, resourceGroup: RESOURCE_GROUP, type: "Microsoft.NetApp/netAppAccounts" },
    });
    expect(JSON.parse(check.content[0]?.text ?? "{}").reason).toBe("AlreadyExists");
    const filePath = await server.callTool("netapp_check_file_path_availability", {
      subscriptionId: SUB_ID,
      location: "eastus",
      parameters: {
        name: "path",
        resourceGroup: RESOURCE_GROUP,
        type: "Microsoft.NetApp/netAppAccounts/capacityPools/volumes",
      },
    });
    expect(filePath.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.NetApp/locations/eastus/checkNameAvailability`
    );
    expect(calls[2]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.NetApp/locations/eastus/checkFilePathAvailability`
    );
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
