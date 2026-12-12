import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Pool,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, inspectInput } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const POOL: Pool = {
  etag: 'W/"0x8D4EDFEBFADF4AB"',
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/pools/testpool",
  name: "testpool",
  properties: { allocationState: "Steady", provisioningState: "Succeeded", vmSize: "STANDARD_D4" },
  type: "Microsoft.Batch/batchAccounts/pools",
};

const ACCOUNT_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "sampleacct" };

describe("depth: operation dispatch by id", () => {
  test("call() resolves a known operation id and rejects an unknown one", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch });
    const result = await client.call("Pool_Get", { ...ACCOUNT_PARAMS, poolName: "testpool" });
    expect(result).toEqual(POOL);
    expect(calls[0]?.method).toBe("GET");
    expect(() => client.call("Pool_Missing", {})).toThrow("Unknown operation");
  });

  test("every SDK operation is reachable through call()", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    for (const endpoint of SDK_ENDPOINTS) {
      await client.call(endpoint.operationId, {
        ...ACCOUNT_PARAMS,
        applicationName: "app1",
        versionName: "1.0",
        certificateName: "sha1-abc",
        poolName: "testpool",
        locationName: "japaneast",
        body: {},
      });
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    expect(calls.map((entry) => entry.method)).toEqual(SDK_ENDPOINTS.map((entry) => entry.method));
  });

  test("a per-call apiVersion overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2019-08-01" });
    await client.operationsList({ apiVersion: "2020-06-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-06-01");
  });

  test("a base URL with a trailing slash resolves to the same origin", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.poolGet({ ...ACCOUNT_PARAMS, poolName: "testpool" });
    expect(client.baseUrl).toBe("https://management.azure.com");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/pools/testpool"
    );
  });

  test("poolUpdate forwards both entity headers and the body", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch });
    await client.poolUpdate({
      ...ACCOUNT_PARAMS,
      poolName: "testpool",
      ifMatch: 'W/"1"',
      ifNoneMatch: 'W/"2"',
      body: { properties: { vmSize: "STANDARD_D4" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('W/"1"');
    expect(calls[0]?.headers.get("If-None-Match")).toBe('W/"2"');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { vmSize: "STANDARD_D4" } });
  });
});

describe("depth: retry budget edges", () => {
  test("maxRetries of zero performs exactly one attempt", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(1);
  });

  test("a 500 is not retried but a 502 is", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "gateway" }, 502) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.operationsList();
    expect(calls).toHaveLength(2);

    const single = mockFetch(() => json({ message: "boom" }, 500));
    const strict = new OrchidClient({ fetch: single.fetch, maxRetries: 2 });
    await expect(strict.operationsList()).rejects.toThrow("HTTP 500");
    expect(single.calls).toHaveLength(1);
  });

  test("an expired HTTP-date Retry-After falls back to bounded backoff", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": past }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, maxRetryDelayMs: 20 });
    const started = Date.now();
    await client.operationsList();
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("depth: MCP tool catalogue", () => {
  test("tool names follow the snake_case convention of their operation ids", () => {
    const byOperation = new Map(MCP_TOOLS.map((entry) => [entry.operationId, entry.name]));
    expect(byOperation.get("BatchAccount_ListByResourceGroup")).toBe("batch_account_list_by_resource_group");
    expect(byOperation.get("ApplicationPackage_Activate")).toBe("application_package_activate");
    expect(byOperation.get("Certificate_CancelDeletion")).toBe("certificate_cancel_deletion");
    expect(byOperation.get("Pool_DisableAutoScale")).toBe("pool_disable_auto_scale");
  });

  test("each tool declares the method and path template of its endpoint", () => {
    for (const entry of MCP_TOOLS) {
      const endpoint = SDK_ENDPOINTS.find((spec) => spec.operationId === entry.operationId);
      expect(endpoint?.method).toBe(entry.method);
      expect(endpoint?.path).toBe(entry.path);
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  test("path parameters are required while query and body are optional", () => {
    const poolGet = MCP_TOOLS.find((entry) => entry.name === "pool_get");
    const poolList = MCP_TOOLS.find((entry) => entry.name === "pool_list_by_batch_account");
    if (!poolGet || !poolList) {
      throw new Error("expected pool tools");
    }
    expect(poolGet.inputSchema.safeParse(ACCOUNT_PARAMS).success).toBe(false);
    expect(poolGet.inputSchema.safeParse({ ...ACCOUNT_PARAMS, poolName: "p" }).success).toBe(true);
    expect(poolList.inputSchema.safeParse(ACCOUNT_PARAMS).success).toBe(true);
    expect(poolList.inputSchema.safeParse({ ...ACCOUNT_PARAMS, maxresults: 2_000 }).success).toBe(false);
    expect(poolList.inputSchema.safeParse({ ...ACCOUNT_PARAMS, select: "name" }).success).toBe(true);
  });

  test("entity header parameters are accepted only where the endpoint declares them", () => {
    const poolGet = MCP_TOOLS.find((entry) => entry.name === "pool_get");
    const poolCreate = MCP_TOOLS.find((entry) => entry.name === "pool_create");
    if (!poolGet || !poolCreate) {
      throw new Error("expected pool tools");
    }
    expect(poolGet.inputSchema.safeParse({ ...ACCOUNT_PARAMS, poolName: "p", ifMatch: "*" }).success).toBe(false);
    expect(
      poolCreate.inputSchema.safeParse({ ...ACCOUNT_PARAMS, poolName: "p", ifMatch: "*", body: {} }).success
    ).toBe(true);
    expect(
      poolCreate.inputSchema.safeParse({ ...ACCOUNT_PARAMS, poolName: "p", ifMatch: "a\nb", body: {} }).success
    ).toBe(false);
  });

  test("inspectInput passes plain JSON through and blocks polluted objects", () => {
    expect(inspectInput({ a: 1 })).toEqual({ a: 1 });
    expect(() => inspectInput(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow(
      "Prototype pollution blocked"
    );
  });

  test("an unknown tool name yields an error result", async () => {
    const server = createMcpServer(new OrchidClient({}));
    const result = await server.callTool("nope_tool", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("a delete tool renders an empty 204 body as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("pool_delete", { ...ACCOUNT_PARAMS, poolName: "testpool" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
