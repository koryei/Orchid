import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MediaServicesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MediaService,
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
const RESOURCE_GROUP = "contoso";
const ACCOUNT = "contososports";
const ACCOUNT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Media/mediaservices/${ACCOUNT}`;

const ACCOUNT_BODY: MediaService = {
  location: "South Central US",
  tags: { key1: "value1" },
  properties: {
    storageAccounts: [
      {
        id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts/contososportsstore`,
        type: "Primary",
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Media/operations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(
      SDK_ENDPOINTS.length
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MediaServicesClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ name: "Microsoft.Media/mediaservices/read", display: { operation: "Read" } }],
      "@odata.nextLink": "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MediaServicesClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Media/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-03-30-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("list and listBySubscription hit the right scopes", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list(SUBSCRIPTION, RESOURCE_GROUP);
    await client.listBySubscription(SUBSCRIPTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Media/mediaservices`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Media/mediaservices`
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2018-03-30-preview");
  });

  test("createOrUpdate sends the JSON body with PUT and get/update reuse the account path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const client = new MediaServicesClient({ fetch });
    const created = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, ACCOUNT_BODY);
    expect(created).toEqual({ name: ACCOUNT });
    await client.get(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    await client.update(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, { tags: { key1: "value3" } });

    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "PATCH"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(ACCOUNT_PATH);
    }
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ACCOUNT_BODY);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { key1: "value3" } });
  });

  test("checkNameAvailability posts the input to the location scope", async () => {
    const output = { nameAvailable: true, reason: "None", message: "" };
    const { fetch, calls } = mockFetch(() => json(output));
    const client = new MediaServicesClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, "japaneast", {
      name: ACCOUNT,
      type: "MediaServices",
    });
    expect(result).toEqual(output);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Media/locations/japaneast/checkNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: ACCOUNT, type: "MediaServices" });
  });

  test("deleteAccount and syncStorageKeys resolve on empty responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new MediaServicesClient({ fetch });
    await expect(client.deleteAccount(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).resolves.toBeUndefined();
    await expect(
      client.syncStorageKeys(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, { id: "storage-1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ACCOUNT_PATH}/syncStorageKeys`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ id: "storage-1" });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new MediaServicesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new MediaServicesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, bad protocols and CRLF headers", async () => {
    const traversal = new MediaServicesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..", ACCOUNT)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new MediaServicesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new MediaServicesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const crlf = new MediaServicesClient({
      headers: { "X-Bad": "a\r\nb" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(crlf.list(SUBSCRIPTION, RESOURCE_GROUP)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new MediaServicesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("mediaservices_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new MediaServicesClient({ fetch }));
    const invalid = await server.callTool("mediaservices_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("mediaservices_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("mediaservices_sync_storage_keys forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new MediaServicesClient({ fetch }));
    const result = await server.callTool("mediaservices_sync_storage_keys", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT,
      body: { id: "storage-1" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: "storage-1" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
