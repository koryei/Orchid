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
    calls.push({
      url: url.toString(),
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

const SUB = "04666444-56f0-4d4f-afc5-dbd6b134b084";
const JOB_ID = "ec9f79cf-e4d7-4d37-926a-e69c2198be8a";
const job = {
  id: `/subscriptions/${SUB}/providers/Microsoft.Compute.Admin/locations/redmond/diskmigrationjobs/${JOB_ID}`,
  location: "redmond",
  name: `redmond/${JOB_ID}`,
  type: "Microsoft.Compute.Admin/locations/diskmigrationjobs",
  properties: {
    migrationId: JOB_ID,
    status: "Pending",
    targetShare: "\\\\SU1FileServer.mydomain.com\\SU1_ObjStore_1",
    subtasks: [
      {
        migrationSubTaskId: "726dff1c-e765-44c6-b16d-f66f2c28e730",
        properties: {
          diskId: "423e4eb4-f791-4d13-ad5b-4d415733b0d6",
          migrationSubtaskStatus: "Pending",
          targetDiskStateForMigration: "Unattached",
        },
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs/{migrationId}/Cancel",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDiskMigrationJobs builds the collection URL with api-version and status", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [job], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listDiskMigrationJobs({
      subscriptionId: SUB,
      location: "redmond",
      status: "Succeeded",
    });
    expect(result.value?.[0]?.properties?.status).toBe("Pending");
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Compute.Admin/locations/redmond/diskmigrationjobs`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-30-preview");
    expect(url.searchParams.get("status")).toBe("Succeeded");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDiskMigrationJob resolves the migrationId path parameter and sends auth", async () => {
    const { fetch, calls } = mockFetch(() => json(job));
    const client = createClient({ fetch, apiKey: "Bearer token-value" });
    const result = await client.getDiskMigrationJob({
      subscriptionId: SUB,
      location: "redmond",
      migrationId: JOB_ID,
    });
    expect(result.properties?.migrationId).toBe(JOB_ID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Compute.Admin/locations/redmond/diskmigrationjobs/${JOB_ID}`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-07-30-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createDiskMigrationJob PUTs the disk list body with targetShare", async () => {
    const { fetch, calls } = mockFetch(() => json(job));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/admin/" });
    const disks = [
      { properties: { diskId: "423e4eb4-f791-4d13-ad5b-4d415733b0d6", sharePath: "\\\\share" } },
    ];
    await client.createDiskMigrationJob({
      subscriptionId: SUB,
      location: "redmond",
      migrationId: JOB_ID,
      targetShare: "\\\\SU1FileServer.mydomain.com\\SU1_ObjStore_1",
      body: disks,
      apiVersion: "2018-07-30-preview",
    });
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      `/admin/subscriptions/${SUB}/providers/Microsoft.Compute.Admin/locations/redmond/diskmigrationjobs/${JOB_ID}`
    );
    expect(url.searchParams.get("targetShare")).toBe("\\\\SU1FileServer.mydomain.com\\SU1_ObjStore_1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(disks);
  });

  test("cancelDiskMigrationJob POSTs to the Cancel sub-resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...job, properties: { ...job.properties, status: "Canceled" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.cancelDiskMigrationJob({
      subscriptionId: SUB,
      location: "redmond",
      migrationId: JOB_ID,
    });
    expect(result.properties?.status).toBe("Canceled");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/${JOB_ID}/Cancel`)).toBe(true);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(job)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getDiskMigrationJob({
      subscriptionId: SUB,
      location: "redmond",
      migrationId: JOB_ID,
    });
    expect(result.location).toBe("redmond");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listDiskMigrationJobs({ subscriptionId: SUB, location: "redmond" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(
      client.getDiskMigrationJob({ subscriptionId: SUB, location: "redmond", migrationId: JOB_ID })
    ).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(
      broken.listDiskMigrationJobs({ subscriptionId: SUB, location: "redmond" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal and blocks unsafe path parameters", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, baseDelayMs: 1 });
    await expect(
      client.listDiskMigrationJobs(
        { subscriptionId: SUB, location: "redmond" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");

    expect(() =>
      client.getDiskMigrationJob({ subscriptionId: SUB, location: "redmond", migrationId: "../secrets" })
    ).toThrow("Unsafe path parameter");

    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/jobs")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [job] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_disk_migration_jobs");
    if (!tool) {
      throw new Error("list_disk_migration_jobs tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, location: "redmond" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.value[0].properties.migrationId).toBe(JOB_ID);
  });

  test("create and cancel handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_disk_migration_job", {
      subscriptionId: SUB,
      location: "redmond",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cancel_disk_migration_job", {
      subscriptionId: SUB,
      location: "redmond",
      migrationId: JOB_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and the catalogue is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.name).toContain("diskmigrationjobs");
  });
});
