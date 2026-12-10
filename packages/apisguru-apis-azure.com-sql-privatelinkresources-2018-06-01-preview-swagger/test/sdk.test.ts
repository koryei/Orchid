import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PrivateLinkResource,
  type PrivateLinkResourceListResult,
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

const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/privateLinkResources";
const GET_TEMPLATE = `${LIST_TEMPLATE}/{groupName}`;
const LIST_PATH =
  "/subscriptions/sub/resourceGroups/Default/providers/Microsoft.Sql/servers/test-svr/privateLinkResources";

const RESOURCE: PrivateLinkResource = {
  id: "subscriptions/sub/resourceGroups/Default/providers/Microsoft.Sql/servers/test-svr/privateLinkResources/plr",
  name: "plr",
  properties: { groupId: "sqlServer", requiredMembers: ["sqlServer"] },
  type: "Microsoft.Sql/servers/privateLinkResources",
};

const LIST_RESULT: PrivateLinkResourceListResult = {
  value: [RESOURCE],
  nextLink: "https://management.azure.com/next-page",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${LIST_TEMPLATE}`, `GET ${GET_TEMPLATE}`]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("privateLinkResourcesListByServer hits the server scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.privateLinkResourcesListByServer({
      subscriptionId: "sub",
      resourceGroupName: "Default",
      serverName: "test-svr",
    });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("privateLinkResourcesGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(RESOURCE));
    const client = createClient({ fetch });
    const result = await client.privateLinkResourcesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      serverName: "srv",
      groupName: "plr",
    });
    expect(result).toEqual(RESOURCE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Sql/servers/srv/privateLinkResources/plr"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("sends the bearer token and honours an explicit apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(RESOURCE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.privateLinkResourcesGet({
      subscriptionId: "sub",
      resourceGroupName: "Default",
      serverName: "test-svr",
      groupName: "plr",
      apiVersion: "2018-06-01-preview",
    });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RESOURCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.privateLinkResourcesGet({
        subscriptionId: "sub",
        resourceGroupName: "Default",
        serverName: "test-svr",
        groupName: "plr",
      })
    ).resolves.toEqual(RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .privateLinkResourcesListByServer({
        subscriptionId: "sub",
        resourceGroupName: "Default",
        serverName: "test-svr",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.privateLinkResourcesGet({
        subscriptionId: "sub",
        resourceGroupName: "Default",
        serverName: "test-svr",
        groupName: "plr",
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.privateLinkResourcesListByServer({
        subscriptionId: "sub",
        resourceGroupName: "Default",
        serverName: "test-svr",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsafe segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(LIST_PATH)).toThrow("Unsupported protocol");
    expect(() =>
      client.privateLinkResourcesListByServer({
        subscriptionId: "",
        resourceGroupName: "Default",
        serverName: "test-svr",
      })
    ).toThrow("Missing required path parameter");
    expect(() =>
      client.privateLinkResourcesGet({
        subscriptionId: "sub",
        resourceGroupName: "Default",
        serverName: "test-svr",
        groupName: "..",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.privateLinkResourcesListByServer(
        { subscriptionId: "sub", resourceGroupName: "Default", serverName: "test-svr" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${LIST_TEMPLATE}`, `GET ${GET_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("private_link_resources_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_link_resources_list_by_server");
    if (!tool) {
      throw new Error("private_link_resources_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "Default",
      serverName: "test-svr",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("private_link_resources_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("private_link_resources_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("private_link_resources_get", {
      subscriptionId: "sub",
      resourceGroupName: "Default",
      serverName: "test-svr",
      groupName: "plr",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RESOURCE)).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    const ok = await server.callTool("private_link_resources_get", {
      subscriptionId: "sub",
      resourceGroupName: "Default",
      serverName: "test-svr",
      groupName: "plr",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(RESOURCE));
  });
});
