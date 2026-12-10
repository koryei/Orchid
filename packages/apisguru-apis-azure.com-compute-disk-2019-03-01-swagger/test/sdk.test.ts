import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DISK_GRANT_ACCESS_PATH,
  DISK_PATH,
  DISK_REVOKE_ACCESS_PATH,
  OrchidClient,
  RESOURCE_GROUP_DISKS_PATH,
  RESOURCE_GROUP_SNAPSHOTS_PATH,
  SDK_ENDPOINTS,
  SNAPSHOT_GRANT_ACCESS_PATH,
  SNAPSHOT_PATH,
  SNAPSHOT_REVOKE_ACCESS_PATH,
  SUBSCRIPTION_DISKS_PATH,
  SUBSCRIPTION_SNAPSHOTS_PATH,
  createClient,
  type Disk,
  type DiskList,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "04666444-56f0-4d4f-afc5-dbd6b134b084";
const GROUP = "myResourceGroup";
const DISK_NAME = "myDisk";
const SNAPSHOT_NAME = "mySnapshot";

const DISK: Disk = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Compute/disks/${DISK_NAME}`,
  location: "westus",
  name: DISK_NAME,
  type: "Microsoft.Compute/disks",
  properties: {
    creationData: { createOption: "Empty" },
    diskSizeGB: 10,
    osType: "Windows",
    provisioningState: "Succeeded",
  },
  sku: { name: "Standard_LRS" },
  tags: { project: "ManagedDisks" },
};

const DISK_LIST: DiskList = { value: [DISK] };

const SNAPSHOT: Snapshot = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Compute/snapshots/${SNAPSHOT_NAME}`,
  location: "westus",
  name: SNAPSHOT_NAME,
  type: "Microsoft.Compute/snapshots",
  properties: { creationData: { createOption: "Empty" }, diskSizeGB: 100 },
  sku: { name: "Standard_LRS" },
};

const EXPECTED_KEYS = [
  `GET ${SUBSCRIPTION_DISKS_PATH}`,
  `GET ${SUBSCRIPTION_SNAPSHOTS_PATH}`,
  `GET ${RESOURCE_GROUP_DISKS_PATH}`,
  `DELETE ${DISK_PATH}`,
  `GET ${DISK_PATH}`,
  `PATCH ${DISK_PATH}`,
  `PUT ${DISK_PATH}`,
  `POST ${DISK_GRANT_ACCESS_PATH}`,
  `POST ${DISK_REVOKE_ACCESS_PATH}`,
  `GET ${RESOURCE_GROUP_SNAPSHOTS_PATH}`,
  `DELETE ${SNAPSHOT_PATH}`,
  `GET ${SNAPSHOT_PATH}`,
  `PATCH ${SNAPSHOT_PATH}`,
  `PUT ${SNAPSHOT_PATH}`,
  `POST ${SNAPSHOT_GRANT_ACCESS_PATH}`,
  `POST ${SNAPSHOT_REVOKE_ACCESS_PATH}`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(16);
    expect([...keys].sort()).toEqual([...EXPECTED_KEYS].sort());
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("disksList targets the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.disksList({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(DISK_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute/disks`);
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("disksGet and disksDelete interpolate the resource group and disk name", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 0 ? json(DISK) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    const disk = await client.disksGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      diskName: DISK_NAME,
    });
    expect(disk).toEqual(DISK);
    await client.disksDelete({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      diskName: DISK_NAME,
    });
    const expected = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Compute/disks/${DISK_NAME}`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(expected);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(expected);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("disksCreateOrUpdate sends a JSON body and Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK, 202));
    const client = new OrchidClient({ fetch });
    await client.disksCreateOrUpdate(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP, diskName: DISK_NAME },
      DISK
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(DISK);
  });

  test("disksGrantAccess posts the SAS request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessSAS: "https://sas" }, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.disksGrantAccess(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP, diskName: DISK_NAME },
      { access: "Read", durationInSeconds: 300 }
    );
    expect(result.accessSAS).toBe("https://sas");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/beginGetAccess")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ access: "Read", durationInSeconds: 300 });
  });

  test("snapshot operations hit the snapshot paths", async () => {
    const { fetch, calls } = mockFetch(() => json(SNAPSHOT));
    const client = new OrchidClient({ fetch });
    await client.snapshotsGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      snapshotName: SNAPSHOT_NAME,
    });
    await client.snapshotsUpdate(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP, snapshotName: SNAPSHOT_NAME },
      { tags: { a: "b" } }
    );
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Compute/snapshots/${SNAPSHOT_NAME}`
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.disksList({ subscriptionId: SUBSCRIPTION });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("honours a per-call api version override", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const client = new OrchidClient({ fetch });
    await client.disksList({ subscriptionId: SUBSCRIPTION, apiVersion: "2020-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 0 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(DISK_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.disksList({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(DISK_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .disksList({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.disksList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.disksList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/disks")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().buildPath(DISK_PATH, {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new OrchidClient().buildPath(DISK_PATH, {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: GROUP,
        diskName: "../secrets",
      })
    ).toThrow("Unsafe path parameter");
    const safe = new OrchidClient().buildPath(DISK_PATH, {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      diskName: DISK_NAME,
    });
    expect(safe.endsWith(`/disks/${DISK_NAME}`)).toBe(true);
    expect(new OrchidClient().buildUrl("/disks", { a: 1, b: undefined }).search).toBe("?a=1");
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.disksList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.disksList({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect([...keys].sort()).toEqual([...EXPECTED_KEYS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("disks_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK));
    const tool = createMcpTools(new OrchidClient({ fetch })).find((e) => e.name === "disks_get");
    if (!tool) {
      throw new Error("disks_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      diskName: DISK_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DISK));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/disks/${DISK_NAME}`)).toBe(true);
  });

  test("disks_create_or_update validates the required body", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (e) => e.name === "disks_create_or_update"
    );
    if (!tool) {
      throw new Error("disks_create_or_update tool missing");
    }
    const invalid = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      diskName: DISK_NAME,
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
    const ok = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      diskName: DISK_NAME,
      body: DISK,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("callTool reports HTTP failures and unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("disks_list", { subscriptionId: SUBSCRIPTION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("listTools mirrors the catalogue and rejects extra properties", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
    const rejected = await server.callTool("disks_list", {
      subscriptionId: SUBSCRIPTION,
      extra: true,
    });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("disks_list", { subscriptionId: SUBSCRIPTION });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DISK_LIST));
  });
});
