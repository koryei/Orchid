import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Disk,
  type DiskList,
  type FetchLike,
  type SnapshotList,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const DISK: Disk = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/disks/myDisk",
  location: "westus",
  name: "myDisk",
  properties: { creationData: { createOption: "Empty" }, diskSizeGB: 200 },
  type: "Microsoft.Compute/disks",
};

const DISK_LIST: DiskList = { value: [DISK], nextLink: "https://next.example/one" };
const SNAPSHOT_LIST: SnapshotList = {
  value: [{ name: "mySnapshot", location: "westus", properties: { creationData: { createOption: "Copy" } } }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("disksList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.disksList({ subscriptionId: "sub" });
    expect(result).toEqual(DISK_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Compute/disks");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and the bearer token is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.disksGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      diskName: "my Disk",
    });
    expect(result).toEqual(DISK);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Compute/disks/my%20Disk"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("disksCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.disksCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", diskName: "myDisk" },
      DISK
    );
    expect(result).toEqual(DISK);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(DISK);
  });

  test("disksGrantAccess posts the grant payload and returns the SAS uri", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessSAS: "https://sas.example/disk" }, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.disksGrantAccess(
      { subscriptionId: "sub", resourceGroupName: "rg", diskName: "myDisk" },
      { access: "Read", durationInSeconds: 600 }
    );
    expect(result).toEqual({ accessSAS: "https://sas.example/disk" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/disks/myDisk/beginGetAccess")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ access: "Read", durationInSeconds: 600 });
  });

  test("delete and revoke tolerate empty 202/204 bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.disksDelete({ subscriptionId: "sub", resourceGroupName: "rg", diskName: "myDisk" })
    ).resolves.toBeUndefined();
    await expect(
      client.snapshotsRevokeAccess({ subscriptionId: "sub", resourceGroupName: "rg", snapshotName: "s" })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
  });

  test("snapshotsListByResourceGroup returns the snapshot page", async () => {
    const { fetch, calls } = mockFetch(() => json(SNAPSHOT_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.snapshotsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(result).toEqual(SNAPSHOT_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Compute/snapshots"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DISK_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.disksList({ subscriptionId: "sub" })).resolves.toEqual(DISK_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.snapshotsList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "InvalidParameter" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.disksList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.disksList({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/s/providers/Microsoft.Compute/disks"
      )
    ).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient().disksGet({ subscriptionId: "", resourceGroupName: "rg", diskName: "d" })
    ).toThrow("Missing required path parameter");
    const built = new OrchidClient({ baseUrl: "https://management.azure.com" })
      .buildUrl("/subscriptions/s/providers/Microsoft.Compute/disks", {
        "api-version": "2019-07-01",
        skipped: undefined,
      })
      .toString();
    expect(built).toBe(
      "https://management.azure.com/subscriptions/s/providers/Microsoft.Compute/disks?api-version=2019-07-01"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.snapshotsList({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects CRLF injection in the access token at request time", async () => {
    const { fetch } = mockFetch(() => json(DISK_LIST));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.disksList({ subscriptionId: "sub" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(22);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("disks_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(DISK_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "disks_list");
    if (!tool) {
      throw new Error("disks_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(DISK_LIST));
    expect(calls[0]?.method).toBe("GET");
  });

  test("disks_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("disks_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("disks_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      diskName: "myDisk",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("grant access tool rejects an invalid access level", async () => {
    const { fetch } = mockFetch(() => json({ accessSAS: "https://sas.example/disk" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "snapshots_grant_access");
    if (!tool) {
      throw new Error("snapshots_grant_access tool missing");
    }
    const invalid = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      snapshotName: "s",
      body: { access: "Execute", durationInSeconds: 10 },
    });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      snapshotName: "s",
      body: { access: "Write", durationInSeconds: 10 },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ accessSAS: "https://sas.example/disk" }));
  });

  test("delete handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("disk_encryption_sets_delete", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      diskEncryptionSetName: "mySet",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });
});
