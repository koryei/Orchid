import { describe, expect, test } from "bun:test";
import {
  DiskClient,
  HttpError,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
  type Disk,
  type Snapshot,
} from "../src/client.js";
import {
  DisksCreateOrUpdateInput,
  DisksListInput,
  MCP_TOOLS,
  SnapshotsGrantAccessInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const DISK: Disk = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/disks/myDisk",
  location: "West US",
  name: "myDisk",
  type: "Microsoft.Compute/disks",
  properties: {
    creationData: { createOption: "Empty" },
    diskSizeGB: 200,
    osType: "Windows",
    provisioningState: "Updating",
  },
  sku: { name: "Standard_LRS" },
};

const SNAPSHOT: Snapshot = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/snapshots/mySnapshot",
  location: "West US",
  name: "mySnapshot",
  type: "Microsoft.Compute/snapshots",
  properties: {
    creationData: { createOption: "Copy", sourceResourceId: "subscriptions/sub-1/resourceGroups/rg-1" },
    diskSizeGB: 100,
    provisioningState: "Succeeded",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 16 disk and snapshot operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("disks_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks", { subscriptionId: "sub-1" })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Compute/disks");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("DiskClient", () => {
  test("listDisks calls the subscription disks endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [DISK], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listDisks({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("myDisk");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Compute/disks");
    expect(url.searchParams.get("api-version")).toBe("2017-03-30");
  });

  test("listSnapshots calls the subscription snapshots endpoint", async () => {
    const mock = makeFetch([jsonResponse({ value: [SNAPSHOT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSnapshots({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.properties?.diskSizeGB).toBe(100);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Compute/snapshots"
    );
  });

  test("listDisksByResourceGroup targets the resource group scope", async () => {
    const mock = makeFetch([jsonResponse({ value: [DISK] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listDisksByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/disks"
    );
  });

  test("getDisk returns the disk payload", async () => {
    const mock = makeFetch([jsonResponse(DISK)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDisk({ subscriptionId: "sub-1", resourceGroupName: "rg-1", diskName: "myDisk" });

    expect(result?.sku?.name).toBe("Standard_LRS");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/disks/myDisk"
    );
  });

  test("deleteDisk accepts a 202 and returns the operation status", async () => {
    const mock = makeFetch([jsonResponse({ status: "InProgress", name: "op-1" }, 202)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteDisk({ subscriptionId: "sub-1", resourceGroupName: "rg-1", diskName: "myDisk" });

    expect(result?.status).toBe("InProgress");
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("updateDisk PATCHes the JSON body", async () => {
    const mock = makeFetch([jsonResponse(DISK)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { diskSizeGB: 500 }, tags: { project: "ManagedDisks" } };
    const result = await client.updateDisk({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      diskName: "myDisk",
      body,
    });

    expect(result?.name).toBe("myDisk");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("createOrUpdateDisk PUTs the disk body", async () => {
    const mock = makeFetch([jsonResponse(DISK, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateDisk({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      diskName: "myDisk",
      body: DISK,
    });

    expect(result?.location).toBe("West US");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(DISK));
  });

  test("grantDiskAccess posts the grant data and returns the SAS uri", async () => {
    const mock = makeFetch([
      jsonResponse({ properties: { output: { accessSAS: "https://sas.example/disk?sig=abc" } } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.grantDiskAccess({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      diskName: "myDisk",
      body: { access: "Read", durationInSeconds: 300 },
    });

    expect(result?.properties?.output?.accessSAS).toBe("https://sas.example/disk?sig=abc");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/disks/myDisk/beginGetAccess"
    );
  });

  test("revokeDiskAccess posts to endGetAccess", async () => {
    const mock = makeFetch([jsonResponse({ status: "Succeeded" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.revokeDiskAccess({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      diskName: "myDisk",
    });

    expect(result?.status).toBe("Succeeded");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/disks/myDisk/endGetAccess"
    );
  });

  test("listSnapshotsByResourceGroup targets the resource group scope", async () => {
    const mock = makeFetch([jsonResponse({ value: [SNAPSHOT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listSnapshotsByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Compute/snapshots"
    );
  });

  test("getSnapshot returns the snapshot payload", async () => {
    const mock = makeFetch([jsonResponse(SNAPSHOT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSnapshot({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      snapshotName: "mySnapshot",
    });

    expect(result?.name).toBe("mySnapshot");
  });

  test("updateSnapshot and createOrUpdateSnapshot issue PATCH and PUT", async () => {
    const mock = makeFetch([jsonResponse(SNAPSHOT), jsonResponse(SNAPSHOT, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", snapshotName: "mySnapshot" };

    await client.updateSnapshot({ ...scope, body: { tags: { project: "Snapshots" } } });
    await client.createOrUpdateSnapshot({ ...scope, body: SNAPSHOT });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[1]?.method).toBe("PUT");
  });

  test("deleteSnapshot accepts a 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteSnapshot({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      snapshotName: "mySnapshot",
    });

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("snapshot grant and revoke access hit beginGetAccess and endGetAccess", async () => {
    const mock = makeFetch([jsonResponse({ properties: { output: { accessSAS: "sas" } } }), jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", snapshotName: "mySnapshot" };

    await client.grantSnapshotAccess({ ...scope, body: { access: "Read", durationInSeconds: 60 } });
    await client.revokeSnapshotAccess(scope);

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/snapshots/mySnapshot/beginGetAccess");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/snapshots/mySnapshot/endGetAccess");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [DISK] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listDisks({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws HttpError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listDisks({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(HttpError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws HttpError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listSnapshots({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(HttpError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws HttpError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listDisks({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(HttpError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listDisks({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listDisks({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new DiskClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listDisks({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("disks_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(DISK)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "disks_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      diskName: "myDisk",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(DISK);
    expect(mock.calls.length).toBe(1);
  });

  test("disks_create_or_update handler sends the disk body", async () => {
    const mock = makeFetch([jsonResponse(DISK)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "disks_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      diskName: "myDisk",
      body: { location: "West US", properties: { creationData: { createOption: "Empty" }, diskSizeGB: 200 } },
    });

    expect(result).toEqual(DISK);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain('"createOption":"Empty"');
  });

  test("disks_delete handler reports the operation status on a 202", async () => {
    const mock = makeFetch([jsonResponse({ status: "InProgress" }, 202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "disks_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1", diskName: "myDisk" });
    expect(result).toEqual({ status: "InProgress" });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("disks_grant_access handler returns the SAS uri", async () => {
    const mock = makeFetch([jsonResponse({ properties: { output: { accessSAS: "sas-token" } } })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "disks_grant_access");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      diskName: "myDisk",
      body: { access: "Read", durationInSeconds: 120 },
    });
    expect(result).toEqual({ properties: { output: { accessSAS: "sas-token" } } });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/disks/myDisk/beginGetAccess");
  });

  test("snapshots_revoke_access handler resolves on a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "snapshots_revoke_access");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      snapshotName: "mySnapshot",
    });
    expect(result).toEqual({ revoked: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("snapshots_list handler returns the snapshot collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [SNAPSHOT] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "snapshots_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1" });
    expect(result).toEqual({ value: [SNAPSHOT] });
  });

  test("every tool exposes a Zod schema and an executable handler", () => {
    const tools = createTools({ fetch: makeFetch([]).fetch });
    let counted = 0;
    for (const tool of tools) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      counted++;
    }
    expect(counted).toBe(SDK_ENDPOINTS.length);
  });
});

describe("Zod schemas", () => {
  test("DisksListInput rejects unknown properties", () => {
    expect(DisksListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("DisksListInput rejects an empty subscription id", () => {
    expect(DisksListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("DisksCreateOrUpdateInput requires a well-formed body", () => {
    const scope = { subscriptionId: "s", resourceGroupName: "rg", diskName: "d" };
    expect(DisksCreateOrUpdateInput.safeParse(scope).success).toBe(false);
    expect(
      DisksCreateOrUpdateInput.safeParse({
        ...scope,
        body: { location: "West US", properties: { creationData: { createOption: "Empty" } } },
      }).success
    ).toBe(true);
    expect(
      DisksCreateOrUpdateInput.safeParse({
        ...scope,
        body: { location: "West US", properties: { creationData: { createOption: "Bogus" } } },
      }).success
    ).toBe(false);
  });

  test("SnapshotsGrantAccessInput rejects an unknown access level", () => {
    const scope = { subscriptionId: "s", resourceGroupName: "rg", snapshotName: "sn" };
    expect(
      SnapshotsGrantAccessInput.safeParse({ ...scope, body: { access: "Write", durationInSeconds: 1 } }).success
    ).toBe(false);
    expect(
      SnapshotsGrantAccessInput.safeParse({ ...scope, body: { access: "Read", durationInSeconds: 1 } }).success
    ).toBe(true);
  });
});
