import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DiskClient,
  SDK_ENDPOINTS,
  createClient,
  type Disk,
  type FetchLike,
  type GrantAccessData,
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
const RESOURCE_GROUP = "rg1";
const DISK = "myDisk";
const SNAPSHOT = "mySnapshot";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DiskClient", () => {
  test("listDisks targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: "/subscriptions/s/resourceGroups/rg1/providers/Microsoft.Compute/disks/d1", location: "westus" }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DiskClient({ fetch, token: "secret-token" });
    const result = await client.listDisks(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute/disks`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listSnapshotsByResourceGroup keeps resource group scoping", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listSnapshotsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/snapshots`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("getDisk encodes path segments and createOrUpdateDisk sends a JSON body", async () => {
    const disk: Disk = { location: "westus", properties: { creationData: { createOption: "Empty" }, diskSizeGB: 10 } };
    const { fetch, calls } = mockFetch(() => json(disk));
    const client = new DiskClient({ fetch });
    const fetched = await client.getDisk(SUBSCRIPTION, "rg with space", DISK);
    expect(fetched).toEqual(disk);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.Compute/disks/${DISK}`
    );

    const created = await client.createOrUpdateDisk(SUBSCRIPTION, RESOURCE_GROUP, DISK, disk);
    expect(created).toEqual(disk);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(disk);
  });

  test("updateSnapshot patches and deleteSnapshot resolves on 202", async () => {
    const snapshot = { location: "westus", properties: { creationData: { createOption: "Empty" } } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(snapshot) : new Response("", { status: 202, headers: { Location: "/operations/1" } })
    );
    const client = createClient({ fetch });
    const patched = await client.updateSnapshot(SUBSCRIPTION, RESOURCE_GROUP, SNAPSHOT, { tags: { env: "test" } });
    expect(patched).toEqual(snapshot);
    expect(calls[0]?.method).toBe("PATCH");

    const accepted = await client.deleteSnapshot(SUBSCRIPTION, RESOURCE_GROUP, SNAPSHOT);
    expect(accepted.status).toBe(202);
    expect(accepted.location).toBe("/operations/1");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("grantDiskAccess returns the SAS uri on 200 and the accepted operation on 202", async () => {
    const body: GrantAccessData = { access: "Read", durationInSeconds: 3600 };
    const ok = mockFetch(() => json({ accessSAS: "https://md-1.blob.core.windows.net/sas" }));
    const client = createClient({ fetch: ok.fetch });
    const granted = await client.grantDiskAccess(SUBSCRIPTION, RESOURCE_GROUP, DISK, body);
    expect(granted).toEqual({ accessSAS: "https://md-1.blob.core.windows.net/sas" });
    expect(ok.calls[0]?.method).toBe("POST");
    expect(JSON.parse(ok.calls[0]?.body ?? "{}")).toEqual(body);

    const accepted = mockFetch(() => new Response("", { status: 202, headers: { "Retry-After": "5" } }));
    const pending = await createClient({ fetch: accepted.fetch }).grantDiskAccess(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      DISK,
      body
    );
    expect(pending).toEqual({ status: 202, retryAfter: "5" });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const disks = { value: [{ location: "westus" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(disks)
    );
    const client = new DiskClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDisks(SUBSCRIPTION)).resolves.toEqual(disks);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DiskClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listDisks(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DiskClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getDisk(SUBSCRIPTION, "..", DISK)).rejects.toThrow("Path traversal segment rejected");

    const malformed = new DiskClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listDisks(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new DiskClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("disks_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ location: "westus" }] }));
    const tools = createMcpTools(new DiskClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "disks_list");
    if (!tool) {
      throw new Error("disks_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"location\":\"westus\"}]}");
  });

  test("snapshots_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DiskClient({ fetch }));
    const invalid = await server.callTool("snapshots_get", { subscriptionId: "", resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("snapshots_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      snapshotName: SNAPSHOT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("disks_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus" }));
    const server = createMcpServer(new DiskClient({ fetch }));
    const result = await server.callTool("disks_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      diskName: DISK,
      body: { location: "westus", properties: { creationData: { createOption: "Empty" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { creationData: { createOption: "Empty" } },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
