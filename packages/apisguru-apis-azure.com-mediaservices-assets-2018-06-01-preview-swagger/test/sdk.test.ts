import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MediaServicesAssetsClient,
  SDK_ENDPOINTS,
  createClient,
  type Asset,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "contoso";
const ACCOUNT = "contosomedia";
const ASSET = "ClimbingMountAdams";
const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  accountName: ACCOUNT,
};
const ASSET_SCOPE = { ...SCOPE, assetName: ASSET };
const ASSETS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets";
const ASSETS_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Media/mediaServices/${ACCOUNT}/assets`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${ASSETS_TEMPLATE}`,
      `DELETE ${ASSETS_TEMPLATE}/{assetName}`,
      `GET ${ASSETS_TEMPLATE}/{assetName}`,
      `PATCH ${ASSETS_TEMPLATE}/{assetName}`,
      `PUT ${ASSETS_TEMPLATE}/{assetName}`,
      `POST ${ASSETS_TEMPLATE}/{assetName}/getEncryptionKey`,
      `POST ${ASSETS_TEMPLATE}/{assetName}/listContainerSas`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MediaServicesAssetsClient", () => {
  test("listAssets targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: ASSET }], "@odata.nextLink": "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MediaServicesAssetsClient({ fetch, token: "secret-token" });
    const result = await client.listAssets(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ASSETS_BASE);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAssets forwards $filter, $top and $orderby", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAssets(SCOPE, { filter: "properties/created gt 2012-06-01", top: 5, orderBy: "properties/created" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("properties/created gt 2012-06-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("properties/created");
  });

  test("createOrUpdateAsset sends a JSON body and getAsset returns the asset", async () => {
    const asset: Asset = { name: ASSET, properties: { description: "A documentary" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(asset, 201) : json(asset)));
    const client = new MediaServicesAssetsClient({ fetch });
    const created = await client.createOrUpdateAsset(ASSET_SCOPE, asset);
    expect(created).toEqual(asset);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(asset);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ASSETS_BASE}/${ASSET}`);

    const fetched = await client.getAsset(ASSET_SCOPE);
    expect(fetched).toEqual(asset);
    expect(calls[1]?.method).toBe("GET");
  });

  test("updateAsset uses PATCH and deleteAsset resolves on 204", async () => {
    const asset: Asset = { name: ASSET, properties: { alternateId: "CLIMB00002" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(asset) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.updateAsset(ASSET_SCOPE, asset)).resolves.toEqual(asset);
    await expect(client.deleteAsset(ASSET_SCOPE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("getEncryptionKey and listContainerSas post to their action paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ storageEncryptionKey: "key-value" }) : json({ assetContainerSasUrls: ["https://sas"] })
    );
    const client = new MediaServicesAssetsClient({ fetch });
    const key = await client.getEncryptionKey(ASSET_SCOPE);
    expect(key.storageEncryptionKey).toBe("key-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ASSETS_BASE}/${ASSET}/getEncryptionKey`);
    expect(calls[0]?.method).toBe("POST");

    const sas = await client.listContainerSas(ASSET_SCOPE, { permissions: "Read", expiryTime: "2018-01-01T10:00:00Z" });
    expect(sas.assetContainerSasUrls).toEqual(["https://sas"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ASSETS_BASE}/${ASSET}/listContainerSas`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      permissions: "Read",
      expiryTime: "2018-01-01T10:00:00Z",
    });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const collection = { value: [{ name: ASSET }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new MediaServicesAssetsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAssets(SCOPE)).resolves.toEqual(collection);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { message: "down" } }, 503));
    const failing = new MediaServicesAssetsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAssets(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new MediaServicesAssetsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAsset({ ...SCOPE, assetName: "../secrets" })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new MediaServicesAssetsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAssets(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new MediaServicesAssetsClient({ baseUrl: "ftp://example.test" }).buildUrl("/assets")).toThrow(
      "Unsupported protocol"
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

  test("assets_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: ASSET }] }));
    const tools = createMcpTools(new MediaServicesAssetsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assets_list");
    if (!tool) {
      throw new Error("assets_list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"ClimbingMountAdams\"}]}");
  });

  test("assets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "not found" } }, 404));
    const server = createMcpServer(new MediaServicesAssetsClient({ fetch }));
    const invalid = await server.callTool("assets_get", { ...SCOPE, assetName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("assets_get", ASSET_SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("assets_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ASSET }, 201));
    const server = createMcpServer(new MediaServicesAssetsClient({ fetch }));
    const result = await server.callTool("assets_create_or_update", {
      ...ASSET_SCOPE,
      body: { properties: { description: "A documentary" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "A documentary" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
