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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUB = "00000000-1111-2222-3333-444444444444";

const listPayload = {
  value: [
    {
      id: `subscriptions/${SUB}/resourceGroups/Default/providers/Microsoft.DBforMySQL/servers/test-svr/privateLinkResources/plr`,
      name: "plr",
      properties: { groupId: "mysqlServer", requiredMembers: ["mysqlServer"] },
      type: "Microsoft.DBforMySQL/servers/privateLinkResources",
    },
  ],
};

const getPayload = {
  id: `subscriptions/${SUB}/resourceGroups/Default/providers/Microsoft.DBforMySQL/servers/test-svr/privateLinkResources/plr`,
  name: "plr",
  properties: { groupId: "mysqlServer", requiredMembers: ["mysqlServer"] },
  type: "Microsoft.DBforMySQL/servers/privateLinkResources",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateLinkResources",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateLinkResources/{groupName}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "PrivateLinkResources_ListByServer",
      "PrivateLinkResources_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listByServer builds the ARM path with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(listPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.listByServer({
      subscriptionId: SUB,
      resourceGroupName: "Default",
      serverName: "test-svr",
    });
    expect(result).toEqual(listPayload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/Default/providers/Microsoft.DBforMySQL/servers/test-svr/privateLinkResources`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes groupName and forwards a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(getPayload));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const result = await client.get({
      subscriptionId: SUB,
      resourceGroupName: "Default",
      serverName: "test-svr",
      groupName: "plr",
    });
    expect(result).toEqual(getPayload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/privateLinkResources/plr")).toBe(true);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("custom baseUrl and apiVersion override are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/arm/" });
    await client.listByServer({
      subscriptionId: SUB,
      resourceGroupName: "rg",
      serverName: "srv",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname.startsWith("/arm/subscriptions/")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(getPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: SUB, resourceGroupName: "rg", serverName: "srv", groupName: "plr" })
    ).resolves.toEqual(getPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listByServer({ subscriptionId: SUB, resourceGroupName: "rg", serverName: "srv" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.listByServer({ subscriptionId: SUB, resourceGroupName: "rg", serverName: "srv" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listByServer({ subscriptionId: SUB, resourceGroupName: "rg", serverName: "srv" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listByServer(
        { subscriptionId: SUB, resourceGroupName: "rg", serverName: "srv" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin base URLs and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/privateLinkResources")).toThrow("Unsupported protocol");
    const ok = new OrchidClient();
    expect(() =>
      ok.listByServer({ subscriptionId: "", resourceGroupName: "rg", serverName: "srv" })
    ).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateLinkResources`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/privateLinkResources/{groupName}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(listPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_link_resources_list_by_server");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: "Default",
      serverName: "test-svr",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(listPayload);
  });

  test("get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_link_resources_get", {
      subscriptionId: SUB,
      resourceGroupName: "Default",
      serverName: "test-svr",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_link_resources_get", {
      subscriptionId: SUB,
      resourceGroupName: "Default",
      serverName: "test-svr",
      groupName: "plr",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
