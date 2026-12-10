import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCOUNT,
  ACCOUNT_KEYS,
  ACCOUNT_LIST,
  ACCOUNT_NAME,
  ACCOUNT_PATH,
  API_VERSION,
  LOCATION,
  OPERATIONS,
  PRIVATE_ATLAS,
  PRIVATE_ATLAS_LIST,
  PRIVATE_ATLAS_NAME,
  PRIVATE_ATLAS_PATH,
  RESOURCE_GROUP,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const ACCOUNT_SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME };
const ATLAS_SCOPE = { ...ACCOUNT_SCOPE, privateAtlasName: PRIVATE_ATLAS_NAME };
const PROVIDER_PATH = "/providers/Microsoft.Maps";
const SUBSCRIPTION_PATH = `/subscriptions/${SUB_ID}${PROVIDER_PATH}`;
const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}${PROVIDER_PATH}`;

describe("OrchidClient", () => {
  test("listOperations targets the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.Maps/accounts/write");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${PROVIDER_PATH}/operations`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listAccountsBySubscription and listAccountsByResourceGroup scope the path", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listAccountsBySubscription();
    expect(all.value).toHaveLength(1);
    const grouped = await client.listAccountsByResourceGroup(RESOURCE_GROUP);
    expect(grouped.value?.[0]?.name).toBe(ACCOUNT_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SUBSCRIPTION_PATH}/accounts`,
      `${RESOURCE_GROUP_PATH}/accounts`,
    ]);
  });

  test("getAccount interpolates the account path and sends no body", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const account = await client.getAccount({ resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME });
    expect(account.sku).toEqual({ name: "S0", tier: "Standard" });
    expect(calls[0]?.url.pathname).toBe(ACCOUNT_PATH);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("createOrUpdateAccount sends the PUT body and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = { location: LOCATION, sku: { name: "S0" }, tags: { test: "true" } };
    const created = await client.createOrUpdateAccount(
      { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME },
      body
    );
    expect(created.location).toBe(LOCATION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateAccount uses PATCH and deleteAccount tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateAccount(
      { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME },
      { tags: { stage: "prod" } }
    );
    expect(updated.name).toBe(ACCOUNT_NAME);
    const removed = await client.deleteAccount({ resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME });
    expect(removed).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("listAccountKeys and regenerateAccountKeys post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_KEYS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const keys = await client.listAccountKeys({ resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME });
    expect(keys.primaryKey).toBe("primary-key-value");
    const rotated = await client.regenerateAccountKeys(
      { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME },
      { keyType: "secondary" }
    );
    expect(rotated.secondaryKey).toBe("secondary-key-value");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${ACCOUNT_PATH}/listKeys`,
      `POST ${ACCOUNT_PATH}/regenerateKey`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyType: "secondary" });
  });

  test("Private Atlas methods cover list, get, put, patch and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return json(url.pathname.endsWith("/privateAtlases") ? PRIVATE_ATLAS_LIST : PRIVATE_ATLAS);
    });
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listPrivateAtlases({ resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME });
    expect(listed.value).toHaveLength(1);
    const fetched = await client.getPrivateAtlas({
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
      privateAtlasName: PRIVATE_ATLAS_NAME,
    });
    expect(fetched.properties?.provisioningState).toBe("Succeeded");
    await client.createOrUpdatePrivateAtlas(
      { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME, privateAtlasName: PRIVATE_ATLAS_NAME },
      { location: "unitedstates" }
    );
    await client.updatePrivateAtlas(
      { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME, privateAtlasName: PRIVATE_ATLAS_NAME },
      { tags: { specialTag: "true" } }
    );
    await client.deletePrivateAtlas({
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
      privateAtlasName: PRIVATE_ATLAS_NAME,
    });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${ACCOUNT_PATH}/privateAtlases`);
    expect(calls[1]?.url.pathname).toBe(PRIVATE_ATLAS_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getAccount({ resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME })
    ).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(
      client.getAccount({ resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/accounts")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getAccount({ resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("maps_list_operations handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "maps_list_operations");
    if (!tool) {
      throw new Error("maps_list_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("accounts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("accounts_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("accounts_get", ACCOUNT_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("account write tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const created = await server.callTool("accounts_create_or_update", {
      ...ACCOUNT_SCOPE,
      account: { location: LOCATION, sku: { name: "S0" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ACCOUNT_NAME);
    const updated = await server.callTool("accounts_update", { ...ACCOUNT_SCOPE, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const keys = await server.callTool("accounts_list_keys", ACCOUNT_SCOPE);
    expect(keys.isError).toBeUndefined();
    const deleted = await server.callTool("accounts_delete", ACCOUNT_SCOPE);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "POST", "DELETE"]);
  });

  test("key regeneration and Private Atlas tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listKeys") || url.pathname.endsWith("/regenerateKey")
        ? json(ACCOUNT_KEYS)
        : url.pathname.endsWith("/privateAtlases")
          ? json(PRIVATE_ATLAS_LIST)
          : json(PRIVATE_ATLAS)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const rotated = await server.callTool("accounts_regenerate_keys", {
      ...ACCOUNT_SCOPE,
      keySpecification: { keyType: "primary" },
    });
    expect(rotated.isError).toBeUndefined();
    const listed = await server.callTool("private_atlases_list_by_account", ACCOUNT_SCOPE);
    expect(listed.isError).toBeUndefined();
    const created = await server.callTool("private_atlases_create_or_update", {
      ...ATLAS_SCOPE,
      privateAtlas: { location: "unitedstates" },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("private_atlases_update", {
      ...ATLAS_SCOPE,
      parameters: { tags: { specialTag: "true" } },
    });
    expect(updated.isError).toBeUndefined();
    const fetched = await server.callTool("private_atlases_get", ATLAS_SCOPE);
    expect(fetched.isError).toBeUndefined();
    const deleted = await server.callTool("private_atlases_delete", ATLAS_SCOPE);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${ACCOUNT_PATH}/regenerateKey`,
      `GET ${ACCOUNT_PATH}/privateAtlases`,
      `PUT ${PRIVATE_ATLAS_PATH}`,
      `PATCH ${PRIVATE_ATLAS_PATH}`,
      `GET ${PRIVATE_ATLAS_PATH}`,
      `DELETE ${PRIVATE_ATLAS_PATH}`,
    ]);
  });

  test("subscription and resource group tools hit the collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("accounts_list_by_subscription", { subscriptionId: SUB_ID });
    await server.callTool("accounts_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${SUBSCRIPTION_PATH}/accounts`,
      `${RESOURCE_GROUP_PATH}/accounts`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
