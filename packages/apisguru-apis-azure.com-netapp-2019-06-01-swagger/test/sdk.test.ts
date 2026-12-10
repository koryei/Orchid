import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetAppClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const accountPath = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.NetApp/netAppAccounts";
const poolPath = `${accountPath}/acct-1/capacityPools/pool-1`;
const volumePath = `${poolPath}/volumes/vol-1`;

describe("SDK endpoint manifest", () => {
  test("covers all 24 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(24);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(entry.method);
    }
  });
});

describe("NetAppClient", () => {
  test("listOperations hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.NetApp/accounts/read" }] }));
    const client = new NetAppClient({ fetch });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.NetApp/accounts/read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/providers/Microsoft.NetApp/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAccounts expands path parameters and encodes segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ location: "eastus" }] }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.listAccounts({ subscriptionId: "sub 1", resourceGroupName: "rg-1" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%201/resourceGroups/rg-1/providers/Microsoft.NetApp/netAppAccounts");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("createOrUpdateAccount sends the JSON body with PUT", async () => {
    const body = { location: "eastus", properties: { activeDirectories: [] } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "acct-1" }, 201));
    const client = new NetAppClient({ fetch });
    const result = await client.createOrUpdateAccount({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "acct-1",
      body,
    });
    expect(result.name).toBe("acct-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteSnapshot resolves with no content and uses DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new NetAppClient({ fetch });
    await expect(
      client.deleteSnapshot({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        accountName: "acct-1",
        poolName: "pool-1",
        volumeName: "vol-1",
        snapshotName: "snap-1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${volumePath}/snapshots/snap-1`);
  });

  test("checkNameAvailability posts the availability request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ isAvailable: true }));
    const client = new NetAppClient({ fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: "sub-1",
      location: "eastus",
      body: { name: "acct-1", type: "Microsoft.NetApp/netAppAccounts", resourceGroup: "rg-1" },
    });
    expect(result.isAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.NetApp/locations/eastus/checkNameAvailability"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe("acct-1");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new NetAppClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listPools({ subscriptionId: "sub-1", resourceGroupName: "rg-1", accountName: "acct-1" })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NetAppClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getVolume({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        accountName: "acct-1",
        poolName: "pool-1",
        volumeName: "vol-1",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new NetAppClient({ fetch, maxRetries: 3 });
    await expect(
      client.getAccount({ subscriptionId: "sub-1", resourceGroupName: "rg-1", accountName: "acct-1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetAppClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetAppClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new NetAppClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.NetApp/operations")).toThrow("Unsupported protocol");
    const ok = new NetAppClient();
    await expect(
      ok.getAccount({ subscriptionId: "", resourceGroupName: "rg-1", accountName: "acct-1" })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op-1" }] }));
    const tools = createMcpTools(new NetAppClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op-1\"}]}");
  });

  test("accounts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "not found" }, 404));
    const server = createMcpServer(new NetAppClient({ fetch }));
    const invalid = await server.callTool("accounts_get", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("accounts_get", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "acct-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("volumes_list routes to the capacity pool volumes path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "vol-1" }] }));
    const server = createMcpServer(new NetAppClient({ fetch }));
    const result = await server.callTool("volumes_list", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "acct-1",
      poolName: "pool-1",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${poolPath}/volumes`);
  });

  test("snapshots_update sends a PATCH with the patch body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "snap-1", location: "eastus" }));
    const tools = createMcpTools(new NetAppClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "snapshots_update");
    if (!tool) {
      throw new Error("snapshots_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      accountName: "acct-1",
      poolName: "pool-1",
      volumeName: "vol-1",
      snapshotName: "snap-1",
      body: { tags: { env: "test" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new NetAppClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
    expect(server.name).toBe("apisguru-apis-azure.com-netapp-2019-06-01-swagger");
  });
});
