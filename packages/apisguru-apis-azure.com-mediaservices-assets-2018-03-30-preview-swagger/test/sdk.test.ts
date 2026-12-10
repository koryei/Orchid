import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Asset,
  type AssetCollection,
  type AssetContainerSas,
  type AssetStorageEncryptionKey,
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

const ACCOUNT = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "contoso",
  accountName: "contosomedia",
};

const ASSET: Asset = {
  id: "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/contoso/providers/Microsoft.Media/mediaservices/contosomedia/assets/ClimbingMountAdams",
  name: "ClimbingMountAdams",
  properties: {
    alternateId: "CLIMB00002",
    assetId: "1b648c1a-2268-461d-a1da-742bde23db40",
    created: "2013-02-01T00:00:00Z",
    description: "A documentary showing the ascent of Mount Adams",
    lastModified: "2017-11-01T00:00:00Z",
    storageEncryptionFormat: "None",
  },
  type: "Microsoft.Media/mediaservices/assets",
};

const COLLECTION: AssetCollection = { value: [ASSET], "@odata.nextLink": "https://azure.local/next" };
const ENCRYPTION_KEY: AssetStorageEncryptionKey = { storageEncryptionKey: "key-material" };
const SAS: AssetContainerSas = {
  assetContainerSasUrls: ["https://storage0.blob.core.windows.net/asset-1?sr=b&sig=x&se=2018-01-01T10:00:00Z&sp=lrw"],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}/getEncryptionKey`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}/listContainerSas`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("assetsList sends OData query parameters and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.assetsList({
      ...ACCOUNT,
      filter: "properties/created gt 2012-06-01",
      top: 10,
      orderby: "properties/created",
    });
    expect(result).toEqual(COLLECTION);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(
      `/subscriptions/${ACCOUNT.subscriptionId}/resourceGroups/contoso/providers/Microsoft.Media/mediaServices/contosomedia/assets`
    );
    expect(url.searchParams.get("$filter")).toBe("properties/created gt 2012-06-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$orderby")).toBe("properties/created");
    expect(url.searchParams.get("api-version")).toBe("2018-03-30-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("assetsGet interpolates and encodes path parameters, sending the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSET));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.assetsGet({ ...ACCOUNT, assetName: "Climbing Mount Adams" });
    expect(result).toEqual(ASSET);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${ACCOUNT.subscriptionId}/resourceGroups/contoso/providers/Microsoft.Media/mediaServices/contosomedia/assets/Climbing%20Mount%20Adams`
    );
  });

  test("assetsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSET, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.assetsCreateOrUpdate({ ...ACCOUNT, assetName: "ClimbingMountAdams" }, ASSET);
    expect(result.name).toBe("ClimbingMountAdams");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ASSET);
  });

  test("assetsUpdate issues PATCH and returns the updated Asset", async () => {
    const updated: Asset = { ...ASSET, properties: { ...ASSET.properties, description: "in HD" } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new OrchidClient({ fetch });
    const result = await client.assetsUpdate(
      { ...ACCOUNT, assetName: "ClimbingMountBaker" },
      { properties: { description: "in HD" } }
    );
    expect(result.properties?.description).toBe("in HD");
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("assetsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.assetsDelete({ ...ACCOUNT, assetName: "ClimbingMountAdams" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("assetsGetEncryptionKey issues POST on the getEncryptionKey sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(ENCRYPTION_KEY));
    const client = new OrchidClient({ fetch });
    const result = await client.assetsGetEncryptionKey({ ...ACCOUNT, assetName: "ClimbingMountAdams" });
    expect(result).toEqual(ENCRYPTION_KEY);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/assets/ClimbingMountAdams/getEncryptionKey")).toBe(true);
  });

  test("assetsListContainerSas posts the SAS input and returns container URLs", async () => {
    const { fetch, calls } = mockFetch(() => json(SAS));
    const client = new OrchidClient({ fetch });
    const result = await client.assetsListContainerSas(
      { ...ACCOUNT, assetName: "ClimbingMountBaker" },
      { permissions: "ReadWrite", expiryTime: "2018-01-01T10:00:00Z" }
    );
    expect(result).toEqual(SAS);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      permissions: "ReadWrite",
      expiryTime: "2018-01-01T10:00:00Z",
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ASSET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.assetsGet({ ...ACCOUNT, assetName: "a" })).resolves.toEqual(ASSET);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .assetsList(ACCOUNT)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.assetsGet({ ...ACCOUNT, assetName: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.assetsList(ACCOUNT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters, missing parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/assets", { assetName: "a" })).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/assets/{assetName}", {})).toThrow("Missing required path parameter");
    expect(() => safe.buildUrl("/assets/{assetName}", { assetName: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.assetsList(ACCOUNT, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("assets_list handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assets_list");
    if (!tool) {
      throw new Error("assets_list tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(COLLECTION));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("assets_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assets_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("assets_get", { ...ACCOUNT, assetName: "ClimbingMountAdams" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("assets_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assets_delete");
    if (!tool) {
      throw new Error("assets_delete tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT, assetName: "ClimbingMountAdams" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("create_or_update and list_container_sas handlers forward JSON bodies", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/listContainerSas") ? json(SAS) : json(ASSET)));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("assets_create_or_update", {
      ...ACCOUNT,
      assetName: "ClimbingMountLogan",
      body: ASSET,
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe(JSON.stringify(ASSET));
    const sas = await server.callTool("assets_list_container_sas", {
      ...ACCOUNT,
      assetName: "ClimbingMountBaker",
      body: { permissions: "Read" },
    });
    expect(sas.isError).toBeUndefined();
    expect(sas.content[0]?.text).toBe(JSON.stringify(SAS));
    expect(calls.map((call) => call.method)).toEqual(["PUT", "POST"]);
  });

  test("lists every tool and rejects unknown tool names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ASSET)).fetch }));
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-mediaservices-assets-2018-03-30-preview-swagger");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("assets_get_encryption_key handler returns the storage key", async () => {
    const { fetch } = mockFetch(() => json(ENCRYPTION_KEY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assets_get_encryption_key");
    if (!tool) {
      throw new Error("assets_get_encryption_key tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT, assetName: "ClimbingMountAdams" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ENCRYPTION_KEY));
  });
});
