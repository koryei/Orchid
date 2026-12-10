import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SpatialAnchorsClient,
  createClient,
  type AccountKeys,
  type FetchLike,
  type SpatialAnchorsAccount,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "MyResourceGroup";
const ACCOUNT = "MyAccount";
const ACCOUNT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/${ACCOUNT}`;

const ACCOUNT_RESOURCE: SpatialAnchorsAccount = {
  id: ACCOUNT_PATH,
  location: "eastus2euap",
  name: ACCOUNT,
  properties: { accountDomain: "mixedreality.azure.com", accountId: "5007a881" },
  tags: {},
  type: "Microsoft.MixedReality/SpatialAnchorsAccounts",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}/keys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MixedReality/spatialAnchorsAccounts/{accountName}/keys",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SpatialAnchorsClient", () => {
  test("listBySubscription targets the management host with api-version and auth header", async () => {
    const payload = { value: [ACCOUNT_RESOURCE], nextLink: "https://aka.ms/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SpatialAnchorsClient({ fetch, token: "secret-token" });
    const result = await client.listBySubscription(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.MixedReality/spatialAnchorsAccounts`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-12-02-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup keeps the resource group in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MixedReality/spatialAnchorsAccounts`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-12-02-preview");
  });

  test("createAccount sends a JSON body with PUT and updateAccount uses PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      json(call === 1 ? ACCOUNT_RESOURCE : { ...ACCOUNT_RESOURCE, tags: { hero: "romeo" } })
    );
    const client = new SpatialAnchorsClient({ fetch });
    const created = await client.createAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, {
      location: "eastus2euap",
    });
    expect(created).toEqual(ACCOUNT_RESOURCE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus2euap" });

    const updated = await client.updateAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, {
      location: "eastus2euap",
      tags: { hero: "romeo" },
    });
    expect(updated.tags).toEqual({ hero: "romeo" });
    expect(calls[1]?.method).toBe("PATCH");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(ACCOUNT_PATH);
  });

  test("getAccount and deleteAccount hit the account path, delete resolving on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ACCOUNT_RESOURCE) : new Response(null, { status: 204 })
    );
    const client = new SpatialAnchorsClient({ fetch });
    await expect(client.getAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).resolves.toEqual(
      ACCOUNT_RESOURCE
    );
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACCOUNT_PATH);

    await expect(
      client.deleteAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(ACCOUNT_PATH);
  });

  test("getKeys and regenerateKeys call the keys sub-resource", async () => {
    const keys: AccountKeys = { primaryKey: "primary", secondaryKey: "secondary" };
    const { fetch, calls } = mockFetch(() => json(keys));
    const client = new SpatialAnchorsClient({ fetch });
    await expect(client.getKeys(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).resolves.toEqual(keys);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/keys`);

    await expect(
      client.regenerateKeys(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, { serial: 1 })
    ).resolves.toEqual(keys);
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ serial: 1 });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/keys`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SpatialAnchorsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down", code: "Unavailable" }, 503));
    const failing = new SpatialAnchorsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down", code: "Unavailable" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF injection, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SpatialAnchorsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAccount(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(
      traversal.getAccount(SUBSCRIPTION, RESOURCE_GROUP, "nested/segment")
    ).rejects.toThrow("Path parameter must not contain a separator");

    const crlf = new SpatialAnchorsClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "bad\r\nInjected: 1",
    });
    await expect(crlf.getKeys(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const malformed = new SpatialAnchorsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBySubscription(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new SpatialAnchorsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");

    const special = mockFetch(() => json({}));
    const specialClient = new SpatialAnchorsClient({ fetch: special.fetch });
    await specialClient.getAccount(SUBSCRIPTION, RESOURCE_GROUP, "a b#c?d");
    const specialUrl = new URL(special.calls[0]?.url ?? "");
    expect(specialUrl.pathname.endsWith("/a%20b%23c%3Fd")).toBe(true);
    expect(specialUrl.hash).toBe("");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [ACCOUNT_RESOURCE] }));
    const tools = createMcpTools(new SpatialAnchorsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "spatial_anchors_accounts_list_by_subscription");
    if (!tool) {
      throw new Error("list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [ACCOUNT_RESOURCE] }));
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden", code: "Forbidden" }, 403));
    const server = createMcpServer(new SpatialAnchorsClient({ fetch }));
    const invalid = await server.callTool("spatial_anchors_accounts_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("spatial_anchors_accounts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("regenerate_keys forwards the parsed body and unknown tools fail", async () => {
    const keys: AccountKeys = { primaryKey: "new-primary", secondaryKey: "secondary" };
    const { fetch, calls } = mockFetch(() => json(keys));
    const server = createMcpServer(new SpatialAnchorsClient({ fetch }));
    const result = await server.callTool("spatial_anchors_accounts_regenerate_keys", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      body: { serial: 2 },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ serial: 2 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/keys`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
