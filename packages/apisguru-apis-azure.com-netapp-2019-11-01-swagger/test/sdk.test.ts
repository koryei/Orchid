import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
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

const SUB = "D633CC2E-722B-4AE1-B636-BBD9E4C60ED9";
const RG = "myRG";
const ACCOUNT = "account1";
const POOL = "pool1";
const VOLUME = "volume1";

const SPEC_PATH = join(import.meta.dir, "../../../specs/valid/apisguru-apis-azure.com-netapp-2019-11-01-swagger.json");

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) of the OpenAPI document", () => {
    const spec = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
      paths: Record<string, Record<string, { operationId?: string }>>;
    };
    const expected: string[] = [];
    for (const [path, ops] of Object.entries(spec.paths)) {
      for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
        if (ops[method]) expected.push(`${method.toUpperCase()} ${path}`);
      }
    }
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(actual.slice().sort()).toEqual(expected.slice().sort());
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.NetApp/operations/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsGet builds the account path and returns the decoded resource", async () => {
    const account = { id: "/x", location: "eastus", name: ACCOUNT, properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.accountsGet({ resourceGroupName: RG, accountName: ACCOUNT });
    expect(result).toEqual(account);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}`
    );
  });

  test("accountsCreateOrUpdate sends a PUT with a JSON body", async () => {
    const body = { location: "eastus", properties: { activeDirectories: [] } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: ACCOUNT }, 201));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.accountsCreateOrUpdate(
      { resourceGroupName: RG, accountName: ACCOUNT },
      body
    );
    expect(result.name).toBe(ACCOUNT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("poolsList and volumesList append api-version and honour nextLink", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.has("$skip")
        ? json({ value: [{ name: "paged" }] })
        : json({ value: [{ name: "first" }] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const first = await client.poolsList({ resourceGroupName: RG, accountName: ACCOUNT });
    expect(first.value?.[0]?.name).toBe("first");
    const paged = await client.poolsList({
      resourceGroupName: RG,
      accountName: ACCOUNT,
      nextLink: `https://management.azure.com/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}/capacityPools?$skip=1`,
    });
    expect(paged.value?.[0]?.name).toBe("paged");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skip")).toBe("1");
  });

  test("volumesReplicationStatus returns the replication status payload", async () => {
    const status = { healthy: true, mirrorState: "Mirrored", relationshipStatus: "Idle", totalProgress: "1048576" };
    const { fetch, calls } = mockFetch(() => json(status));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.volumesReplicationStatus({
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
    });
    expect(result).toEqual(status);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/volumes/${VOLUME}/replicationStatus`)).toBe(true);
  });

  test("snapshotsCreate sends a PUT and snapshotsDelete resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: "snapshot1", properties: { provisioningState: "Succeeded" } }, 201)
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const key = { resourceGroupName: RG, accountName: ACCOUNT, poolName: POOL, volumeName: VOLUME, snapshotName: "snapshot1" };
    const created = await client.snapshotsCreate(key, { location: "eastus" });
    expect(created.name).toBe("snapshot1");
    await expect(client.snapshotsDelete(key)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.accountsList({ resourceGroupName: RG })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe base URLs and path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB });
    expect(() => client.buildUrl("/providers/Microsoft.NetApp/operations")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const safe = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      safe.accountsGet({ resourceGroupName: "../etc", accountName: ACCOUNT })
    ).rejects.toThrow("Unsafe path parameter");
  });

  test("requires a subscription id for subscription-scoped calls", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.accountsList({ resourceGroupName: RG })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const expected = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).slice().sort();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).slice().sort();
    expect(actual).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_get handler executes the SDK call", async () => {
    const account = { name: ACCOUNT, location: "eastus" };
    const { fetch, calls } = mockFetch(() => json(account));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "accounts_get");
    if (!tool) {
      throw new Error("accounts_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, accountName: ACCOUNT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(account);
    expect(calls).toHaveLength(1);
  });

  test("volumes_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("volumes_create_or_update", {
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
      body: { location: "eastus", properties: {} },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("volumes_create_or_update", {
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
      volumeName: VOLUME,
      body: {
        location: "eastus",
        properties: { creationToken: "token", subnetId: "/subnets/x", usageThreshold: 107374182400 },
      },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete handlers resolve to an ok result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("pools_delete", {
      resourceGroupName: RG,
      accountName: ACCOUNT,
      poolName: POOL,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
