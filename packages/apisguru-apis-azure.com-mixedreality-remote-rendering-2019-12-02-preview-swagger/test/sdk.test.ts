import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RemoteRenderingClient,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUB = "00000000-0000-0000-0000-000000000001";
const RG = "MyResourceGroup";
const ACCOUNT = "MyAccount";
const REF = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };
const ACCOUNT_RESOURCE = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MixedReality/RemoteRenderingAccounts/${ACCOUNT}`,
  location: "eastus2euap",
  name: ACCOUNT,
  properties: { accountId: "5007a881-6fb4-4c93-be52-942e355944a5" },
  tags: {},
  type: "Microsoft.MixedReality/RemoteRenderingAccounts",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/remoteRenderingAccounts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}/keys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/remoteRenderingAccounts/{accountName}/keys",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RemoteRenderingClient", () => {
  test("listBySubscription targets management.azure.com with api-version and bearer token", async () => {
    const payload = { value: [ACCOUNT_RESOURCE], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RemoteRenderingClient({ fetch, token: "token-value" });
    await expect(client.listBySubscription({ subscriptionId: SUB })).resolves.toEqual(payload);

    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.MixedReality/remoteRenderingAccounts`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-12-02-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listByResourceGroup encodes both path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(
      client.listByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG })
    ).resolves.toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MixedReality/remoteRenderingAccounts`
    );
  });

  test("get, create, update and delete hit the account path with the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(ACCOUNT_RESOURCE)
    );
    const client = new RemoteRenderingClient({ fetch });
    await expect(client.get(REF)).resolves.toEqual(ACCOUNT_RESOURCE);
    await expect(client.create(REF, ACCOUNT_RESOURCE)).resolves.toEqual(ACCOUNT_RESOURCE);
    await expect(client.update(REF, { location: "eastus2euap" })).resolves.toEqual(ACCOUNT_RESOURCE);
    await expect(client.delete(REF)).resolves.toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.pathname).toBe(
        `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.MixedReality/remoteRenderingAccounts/${ACCOUNT}`
      );
      expect(url.searchParams.get("api-version")).toBe("2019-12-02-preview");
    }
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(ACCOUNT_RESOURCE);
  });

  test("getKeys reads keys and regenerateKeys posts the serial", async () => {
    const keys = { primaryKey: "primary-placeholder", secondaryKey: "secondary-placeholder" };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new RemoteRenderingClient({ fetch });
    await expect(client.getKeys(REF)).resolves.toEqual(keys);
    await expect(client.regenerateKeys(REF, { serial: 2 })).resolves.toEqual(keys);

    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/keys")).toBe(true);
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ serial: 2 });
  });

  test("retries 429 honouring Retry-After and surfaces ApiError on persistent 503", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACCOUNT_RESOURCE)
    );
    const client = new RemoteRenderingClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(REF)).resolves.toEqual(ACCOUNT_RESOURCE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new RemoteRenderingClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getKeys(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection, missing params and unsafe protocols", async () => {
    const client = new RemoteRenderingClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/subscriptions/../secrets")).toThrow("Path traversal segment rejected");
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "a\r\nHost: evil" })
    ).toThrow("Invalid CRLF sequence");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}")).toThrow("Missing path parameter");
    expect(() => new RemoteRenderingClient({ baseUrl: "ftp://example.test" }).buildUrl("/accounts")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list and get handlers execute the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_RESOURCE));
    const tools = createMcpTools(new RemoteRenderingClient({ fetch }));
    const getTool = tools.find((entry) => entry.name === "remote_rendering_accounts_get");
    const listTool = tools.find((entry) => entry.name === "remote_rendering_accounts_list_by_subscription");
    if (!getTool || !listTool) {
      throw new Error("expected MCP tools missing");
    }
    const getResult = await getTool.handler(REF);
    expect(getResult.isError).toBeUndefined();
    expect(JSON.parse(getResult.content[0]?.text ?? "{}")).toEqual(ACCOUNT_RESOURCE);

    const listResult = await listTool.handler({ subscriptionId: SUB });
    expect(listResult.isError).toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("validates input schemas and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new RemoteRenderingClient({ fetch }));
    const invalid = await server.callTool("remote_rendering_accounts_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("remote_rendering_accounts_get", REF);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("regenerate_keys tool forwards the serial and defaults to the primary key", async () => {
    const { fetch, calls } = mockFetch(() => json({ primaryKey: "rotated-placeholder" }));
    const server = createMcpServer(new RemoteRenderingClient({ fetch }));
    const result = await server.callTool("remote_rendering_accounts_regenerate_keys", REF);
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ serial: 1 });

    const rejected = await server.callTool("remote_rendering_accounts_regenerate_keys", {
      ...REF,
      serial: 7,
    });
    expect(rejected.isError).toBe(true);
  });
});
