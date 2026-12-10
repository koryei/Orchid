import { describe, expect, test } from "bun:test";
import { ApiError, DiskClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "sub-123";
const RG = "myResourceGroup";
const BASE = `https://management.azure.com/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Compute`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("DiskClient", () => {
  test("listDisks issues GET with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ location: "westus", name: "d1" }] }));
    const client = new DiskClient({ fetch, token: "secret-token" });
    const result = await client.listDisks(SUB);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Compute/disks`);
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDisk encodes path segments and hits the disk resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus", name: "myDisk" }));
    const client = createClient({ fetch });
    const disk = await client.getDisk(SUB, RG, "my Disk/1");
    expect(disk.name).toBe("myDisk");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${new URL(BASE).pathname}/disks/my%20Disk%2F1`);
  });

  test("createOrUpdateDisk sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus", name: "myDisk" }, 202));
    const client = new DiskClient({ fetch });
    const payload = { location: "westus", properties: { creationData: { createOption: "Empty" as const } } };
    const result = await client.createOrUpdateDisk(SUB, RG, "myDisk", payload);
    expect(result.name).toBe("myDisk");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("updateDisk uses PATCH and deleteDisk tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ location: "westus", name: "myDisk" }) : new Response(null, { status: 202 })
    );
    const client = new DiskClient({ fetch });
    await client.updateDisk(SUB, RG, "myDisk", { tags: { env: "test" } });
    const deleted = await client.deleteDisk(SUB, RG, "myDisk");
    expect(deleted).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("grantDiskAccess posts the access payload and returns the SAS uri", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessSAS: "https://sas.example/disk?sig=abc" }));
    const client = new DiskClient({ fetch });
    const result = await client.grantDiskAccess(SUB, RG, "myDisk", { access: "Read", durationInSeconds: 600 });
    expect(result.accessSAS).toBe("https://sas.example/disk?sig=abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/disks/myDisk/beginGetAccess")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ access: "Read", durationInSeconds: 600 });
  });

  test("snapshot operations use the snapshots collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ location: "westus", name: "s1" }] }));
    const client = new DiskClient({ fetch });
    const list = await client.listSnapshotsByResourceGroup(SUB, RG);
    expect(list.value[0]?.name).toBe("s1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${new URL(BASE).pathname}/snapshots`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new DiskClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSnapshots(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DiskClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDisks(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new DiskClient({ fetch, maxRetries: 3 });
    await expect(client.getSnapshot(SUB, RG, "s1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DiskClient({ fetch, maxRetries: 0 });
    await expect(client.listDisks(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new DiskClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks", {
      subscriptionId: SUB,
    })).toThrow("Unsupported protocol");
    const https = new DiskClient();
    expect(() => https.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks")).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DiskClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listDisks(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("disks_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "westus", name: "myDisk" }));
    const tools = createMcpTools(new DiskClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "disks_get");
    if (!tool) {
      throw new Error("disks_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, diskName: "myDisk" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"location\":\"westus\",\"name\":\"myDisk\"}");
    expect(calls).toHaveLength(1);
  });

  test("disks_grant_access validates input and forwards the access payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessSAS: "https://sas.example/x" }));
    const server = createMcpServer(new DiskClient({ fetch }));
    const invalid = await server.callTool("disks_grant_access", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      diskName: "myDisk",
      access: "Write",
      durationInSeconds: 10,
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("disks_grant_access", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      diskName: "myDisk",
      access: "Read",
      durationInSeconds: 10,
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ access: "Read", durationInSeconds: 10 });
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new DiskClient({ fetch }));
    const failure = await server.callTool("snapshots_list", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new DiskClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
