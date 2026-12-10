import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DiskClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type Disk,
  type DiskUpdate,
  type Snapshot,
  type SnapshotUpdate,
} from "../src/client.js";
import {
  DiskInput,
  GrantAccessDataSchema,
  MCP_TOOLS,
  SnapshotInput,
  SubscriptionInput,
  createDiskMcpServer,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "myResourceGroup";
const DISK = "myManagedDisk";
const SNAP = "mySnapshot";
const BASE = "https://management.azure.com";

const DISK_BODY: Disk = {
  location: "westus",
  properties: { creationData: { createOption: "Empty" }, diskSizeGB: 10, osType: "Windows" },
  sku: { name: "Standard_LRS" },
  tags: { department: "Development" },
};

const SNAPSHOT_BODY: Snapshot = {
  location: "westus",
  properties: { creationData: { createOption: "Empty" }, diskSizeGB: 100 },
  sku: { name: "Standard_LRS" },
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
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function newClient(options: ClientOptions): DiskClient {
  return new DiskClient(options);
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 16 operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(16);
    expect(keys.has(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks`)).toBe(true);
    expect(
      keys.has(
        `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`
      )
    ).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(16);
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("disks_get")?.operationId).toBe("Disks_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("DiskClient", () => {
  test("listDisks issues GET with the api-version query parameter", async () => {
    const mock = makeFetch([jsonResponse({ value: [DISK_BODY] })]);
    const client = createClient({ fetch: mock.fetch, token: "tkn" });
    const result = await client.listDisks(SUB);

    expect(result.value.length).toBe(1);
    const call = mock.calls[0];
    const url = new URL(call?.url ?? "");
    expect(call?.method).toBe("GET");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Compute/disks`);
    expect(url.searchParams.get("api-version")).toBe("2018-09-30");
    expect(call?.headers.get("Authorization")).toBe("Bearer tkn");
  });

  test("snapshot collections are addressed correctly", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [SNAPSHOT_BODY] }),
      jsonResponse({ value: [], nextLink: "https://next" }),
    ]);
    const client = newClient({ fetch: mock.fetch });

    await client.listSnapshots(SUB);
    const page = await client.listSnapshotsByResourceGroup(SUB, RG);

    expect(page.nextLink).toBe("https://next");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Compute/snapshots`
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute/snapshots`
    );
  });

  test("getDisk encodes path parameters and returns the disk payload", async () => {
    const mock = makeFetch([jsonResponse(DISK_BODY)]);
    const client = newClient({ fetch: mock.fetch });
    const disk = await client.getDisk(SUB, "rg with space", DISK);

    expect(disk.sku?.name).toBe("Standard_LRS");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20with%20space/providers/Microsoft.Compute/disks/${DISK}`
    );
  });

  test("createOrUpdateDisk sends a PUT body and parses the response", async () => {
    const mock = makeFetch([jsonResponse(DISK_BODY, 202)]);
    const client = newClient({ fetch: mock.fetch });
    const disk = await client.createOrUpdateDisk(SUB, RG, DISK, DISK_BODY);

    expect(disk.location).toBe("westus");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toMatchObject({ location: "westus" });
  });

  test("updateDisk and updateSnapshot send PATCH bodies", async () => {
    const diskPatch: DiskUpdate = { tags: { project: "ManagedDisks" }, properties: { diskSizeGB: 20 } };
    const snapshotPatch: SnapshotUpdate = { tags: { project: "Snapshots" } };
    const mock = makeFetch([jsonResponse(DISK_BODY, 202), jsonResponse(SNAPSHOT_BODY)]);
    const client = newClient({ fetch: mock.fetch });

    await client.updateDisk(SUB, RG, DISK, diskPatch);
    await client.updateSnapshot(SUB, RG, SNAP, snapshotPatch);

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toMatchObject({ tags: { project: "Snapshots" } });
  });

  test("delete operations accept 202 and 204 with empty bodies", async () => {
    const mock = makeFetch([emptyResponse(202), emptyResponse(204)]);
    const client = newClient({ fetch: mock.fetch });

    await expect(client.deleteDisk(SUB, RG, DISK)).resolves.toBeUndefined();
    await expect(client.deleteSnapshot(SUB, RG, SNAP)).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[1]?.method).toBe("DELETE");
  });

  test("grant and revoke access use the beginGetAccess and endGetAccess paths", async () => {
    const mock = makeFetch([
      jsonResponse({ accessSAS: "https://sas-disk" }),
      emptyResponse(200),
      jsonResponse({ accessSAS: "https://sas-snapshot" }, 202),
      emptyResponse(202),
    ]);
    const client = newClient({ fetch: mock.fetch });

    const diskSas = await client.grantDiskAccess(SUB, RG, DISK, { access: "Read", durationInSeconds: 300 });
    await client.revokeDiskAccess(SUB, RG, DISK);
    const snapshotSas = await client.grantSnapshotAccess(SUB, RG, SNAP, {
      access: "Write",
      durationInSeconds: 60,
    });
    await client.revokeSnapshotAccess(SUB, RG, SNAP);

    expect(diskSas.accessSAS).toBe("https://sas-disk");
    expect(snapshotSas.accessSAS).toBe("https://sas-snapshot");
    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths[0]?.endsWith(`/disks/${DISK}/beginGetAccess`)).toBe(true);
    expect(paths[1]?.endsWith(`/disks/${DISK}/endGetAccess`)).toBe(true);
    expect(paths[2]?.endsWith(`/snapshots/${SNAP}/beginGetAccess`)).toBe(true);
    expect(paths[3]?.endsWith(`/snapshots/${SNAP}/endGetAccess`)).toBe(true);
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(DISK_BODY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const disk = await client.getDisk(SUB, RG, DISK);

    expect(disk.location).toBe("westus");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 responses up to maxRetries then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 502),
      jsonResponse(DISK_BODY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const disk = await client.getDisk(SUB, RG, DISK);

    expect(disk.location).toBe("westus");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with retryAfterSeconds when retries are exhausted", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "busy" }, 503, { "Retry-After": "7" }),
      jsonResponse({ error: "busy" }, 503, { "Retry-After": "7" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetryDelayMs: 5, maxRetries: 1 });

    const error = await client.getDisk(SUB, RG, DISK).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect((error as ApiError).retryAfterSeconds).toBe(7);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSnapshot(SUB, RG, SNAP)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listDisks(SUB)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(DISK_BODY)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getDisk("", RG, DISK)).rejects.toThrow("Missing required path parameter: subscriptionId");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base urls (SSRF guard)", async () => {
    const mock = makeFetch([jsonResponse(DISK_BODY)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listDisks(SUB)).rejects.toThrow("Unsupported protocol: file:");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(DISK_BODY)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });

    await expect(client.listDisks(SUB)).rejects.toThrow("CRLF");
  });

  test("aborts on timeout when the transport never settles", async () => {
    const hangingFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const signal = init?.signal;
      return await new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.listDisks(SUB)).rejects.toThrow("aborted");
  });
});

interface ToolCase {
  name: string;
  input: Record<string, unknown>;
  response: Response;
}

const TOOL_CASES: ToolCase[] = [
  { name: "disks_list", input: { subscriptionId: SUB }, response: jsonResponse({ value: [DISK_BODY] }) },
  { name: "snapshots_list", input: { subscriptionId: SUB }, response: jsonResponse({ value: [SNAPSHOT_BODY] }) },
  {
    name: "disks_list_by_resource_group",
    input: { subscriptionId: SUB, resourceGroupName: RG },
    response: jsonResponse({ value: [] }),
  },
  {
    name: "disks_delete",
    input: { subscriptionId: SUB, resourceGroupName: RG, diskName: DISK },
    response: emptyResponse(202),
  },
  {
    name: "disks_get",
    input: { subscriptionId: SUB, resourceGroupName: RG, diskName: DISK },
    response: jsonResponse(DISK_BODY),
  },
  {
    name: "disks_update",
    input: { subscriptionId: SUB, resourceGroupName: RG, diskName: DISK, disk: { tags: { a: "b" } } },
    response: jsonResponse(DISK_BODY),
  },
  {
    name: "disks_create_or_update",
    input: { subscriptionId: SUB, resourceGroupName: RG, diskName: DISK, disk: DISK_BODY },
    response: jsonResponse(DISK_BODY, 202),
  },
  {
    name: "disks_grant_access",
    input: {
      subscriptionId: SUB,
      resourceGroupName: RG,
      diskName: DISK,
      data: { access: "Read", durationInSeconds: 120 },
    },
    response: jsonResponse({ accessSAS: "https://sas" }),
  },
  {
    name: "disks_revoke_access",
    input: { subscriptionId: SUB, resourceGroupName: RG, diskName: DISK },
    response: emptyResponse(200),
  },
  {
    name: "snapshots_list_by_resource_group",
    input: { subscriptionId: SUB, resourceGroupName: RG },
    response: jsonResponse({ value: [] }),
  },
  {
    name: "snapshots_delete",
    input: { subscriptionId: SUB, resourceGroupName: RG, snapshotName: SNAP },
    response: emptyResponse(204),
  },
  {
    name: "snapshots_get",
    input: { subscriptionId: SUB, resourceGroupName: RG, snapshotName: SNAP },
    response: jsonResponse(SNAPSHOT_BODY),
  },
  {
    name: "snapshots_update",
    input: { subscriptionId: SUB, resourceGroupName: RG, snapshotName: SNAP, snapshot: { tags: { a: "b" } } },
    response: jsonResponse(SNAPSHOT_BODY),
  },
  {
    name: "snapshots_create_or_update",
    input: { subscriptionId: SUB, resourceGroupName: RG, snapshotName: SNAP, snapshot: SNAPSHOT_BODY },
    response: jsonResponse(SNAPSHOT_BODY),
  },
  {
    name: "snapshots_grant_access",
    input: {
      subscriptionId: SUB,
      resourceGroupName: RG,
      snapshotName: SNAP,
      data: { access: "Write", durationInSeconds: 60 },
    },
    response: jsonResponse({ accessSAS: "https://sas-snap" }, 202),
  },
  {
    name: "snapshots_revoke_access",
    input: { subscriptionId: SUB, resourceGroupName: RG, snapshotName: SNAP },
    response: emptyResponse(200),
  },
];

describe("MCP tool handlers", () => {
  test("every MCP tool has an executable case in this suite", () => {
    expect(TOOL_CASES.map((c) => c.name).sort()).toEqual(MCP_TOOLS.map((t) => t.name).sort());
  });

  for (const toolCase of TOOL_CASES) {
    test(`${toolCase.name} validates input and calls its endpoint`, async () => {
      const mock = makeFetch([toolCase.response]);
      const tools = createDiskMcpServer({ fetch: mock.fetch });
      const tool = tools.find((entry) => entry.name === toolCase.name);
      expect(tool).toBeDefined();
      if (!tool) return;

      const parsed = tool.inputSchema.safeParse(toolCase.input);
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;

      await tool.handler(parsed.data);
      const call = mock.calls[0];
      expect(call?.method).toBe(tool.method);
      expect(call?.url).toContain("api-version=2018-09-30");
      const filledPath = tool.path
        .replace("{subscriptionId}", SUB)
        .replace("{resourceGroupName}", RG)
        .replace("{diskName}", DISK)
        .replace("{snapshotName}", SNAP);
      expect(new URL(call?.url ?? "").pathname).toBe(filledPath);
    });
  }

  test("strict schemas reject unknown properties and invalid identifiers", () => {
    expect(SubscriptionInput.safeParse({ subscriptionId: SUB, extra: 1 }).success).toBe(false);
    expect(SubscriptionInput.safeParse({ subscriptionId: "" }).success).toBe(false);
    expect(DiskInput.safeParse({ subscriptionId: SUB, resourceGroupName: RG }).success).toBe(false);
    expect(
      SnapshotInput.safeParse({ subscriptionId: SUB, resourceGroupName: RG, snapshotName: "x".repeat(81) }).success
    ).toBe(false);
    expect(GrantAccessDataSchema.safeParse({ access: "Read" }).success).toBe(false);
    expect(GrantAccessDataSchema.safeParse({ access: "Execute", durationInSeconds: 1 }).success).toBe(false);
    expect(GrantAccessDataSchema.safeParse({ access: "Read", durationInSeconds: 1 }).success).toBe(true);
  });

  test("handler rejects invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(DISK_BODY)]);
    const tool = createDiskMcpServer({ fetch: mock.fetch }).find((entry) => entry.name === "disks_get");
    expect(tool).toBeDefined();
    if (!tool) return;

    await expect(tool.handler({ subscriptionId: SUB })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});
