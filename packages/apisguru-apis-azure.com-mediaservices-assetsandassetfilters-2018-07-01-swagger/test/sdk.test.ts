import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Asset,
  type AssetFilter,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const ASSET_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets";
const ASSET_BASE = "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Media/mediaServices/acct/assets";

const ASSET: Asset = {
  id: `${ASSET_BASE}/ClimbingMountAdams`,
  name: "ClimbingMountAdams",
  type: "Microsoft.Media/mediaservices/assets",
  properties: {
    alternateId: "CLIMB00002",
    assetId: "1b648c1a-2268-461d-a1da-742bde23db40",
    container: "asset-1b648c1a-2268-461d-a1da-742bde23db40",
    storageEncryptionFormat: "None",
  },
};

const FILTER: AssetFilter = {
  id: `${ASSET_BASE}/ClimbingMountRainer/assetFilters/newAssetFilter`,
  name: "newAssetFilter",
  type: "Microsoft.Media/mediaservices/assets/assetFilters",
  properties: {
    firstQuality: { bitrate: 128000 },
    presentationTimeRange: { startTimestamp: 0, endTimestamp: 170000000, timescale: 10000000 },
    tracks: [{ trackSelections: [{ operation: "Equal", property: "Type", value: "Audio" }] }],
  },
};

const ACCOUNT = { subscriptionId: "sub", resourceGroupName: "rg", accountName: "acct" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${ASSET_TEMPLATE}`,
      `DELETE ${ASSET_TEMPLATE}/{assetName}`,
      `GET ${ASSET_TEMPLATE}/{assetName}`,
      `PATCH ${ASSET_TEMPLATE}/{assetName}`,
      `PUT ${ASSET_TEMPLATE}/{assetName}`,
      `GET ${ASSET_TEMPLATE}/{assetName}/assetFilters`,
      `DELETE ${ASSET_TEMPLATE}/{assetName}/assetFilters/{filterName}`,
      `GET ${ASSET_TEMPLATE}/{assetName}/assetFilters/{filterName}`,
      `PATCH ${ASSET_TEMPLATE}/{assetName}/assetFilters/{filterName}`,
      `PUT ${ASSET_TEMPLATE}/{assetName}/assetFilters/{filterName}`,
      `POST ${ASSET_TEMPLATE}/{assetName}/getEncryptionKey`,
      `POST ${ASSET_TEMPLATE}/{assetName}/listContainerSas`,
      `POST ${ASSET_TEMPLATE}/{assetName}/listStreamingLocators`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("assetsList sends $filter, $top and $orderby query parameters", async () => {
    const payload = { value: [ASSET] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.assetsList({
      ...ACCOUNT,
      filter: "properties/created gt 2012-06-01",
      top: 5,
      orderby: "properties/created",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ASSET_BASE);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(url.searchParams.get("$filter")).toBe("properties/created gt 2012-06-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("properties/created");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("assetsGet encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSET));
    const client = createClient({ fetch });
    const result = await client.assetsGet({ ...ACCOUNT, assetName: "Climbing Mount Adams" });
    expect(result).toEqual(ASSET);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ASSET_BASE}/Climbing%20Mount%20Adams`);
  });

  test("assetsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSET, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.assetsCreateOrUpdate({
      ...ACCOUNT,
      assetName: "ClimbingMountAdams",
      body: { properties: { alternateId: "CLIMB00002" } },
    });
    expect(result.name).toBe("ClimbingMountAdams");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { alternateId: "CLIMB00002" } });
  });

  test("assetsUpdate issues PATCH and assetsDelete tolerates an empty 204", async () => {
    const patch = mockFetch(() => json(ASSET));
    const patched = await new OrchidClient({ fetch: patch.fetch }).assetsUpdate({
      ...ACCOUNT,
      assetName: "ClimbingMountBaker",
      body: { properties: { description: "in HD" } },
    });
    expect(patched).toEqual(ASSET);
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const deleted = await new OrchidClient({ fetch: del.fetch }).assetsDelete({
      ...ACCOUNT,
      assetName: "ClimbingMountAdams",
    });
    expect(deleted).toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("assetsGetEncryptionKey posts to the getEncryptionKey path", async () => {
    const payload = { assetFileEncryptionMetadata: [{ assetFileId: "a9536fa7" }], key: "AAAA==" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await new OrchidClient({ fetch }).assetsGetEncryptionKey({
      ...ACCOUNT,
      assetName: "ClimbingMountSaintHelens",
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ASSET_BASE}/ClimbingMountSaintHelens/getEncryptionKey`);
  });

  test("assetsListContainerSas posts the SAS input body", async () => {
    const payload = { assetContainerSasUrls: ["https://storage.blob.core.windows.net/asset?sig=x"] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await new OrchidClient({ fetch }).assetsListContainerSas({
      ...ACCOUNT,
      assetName: "ClimbingMountBaker",
      body: { permissions: "ReadWrite", expiryTime: "2024-01-01T00:00:00Z" },
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      permissions: "ReadWrite",
      expiryTime: "2024-01-01T00:00:00Z",
    });
  });

  test("assetsListStreamingLocators posts and parses locators", async () => {
    const payload = { streamingLocators: [{ name: "clearStreamingLocator", assetName: "asset" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await new OrchidClient({ fetch }).assetsListStreamingLocators({
      ...ACCOUNT,
      assetName: "ClimbingMountSaintHelens",
    });
    expect(result.streamingLocators?.[0]?.name).toBe("clearStreamingLocator");
    expect(calls[0]?.method).toBe("POST");
  });

  test("assetFiltersList, get, create, update and delete hit the filter paths", async () => {
    const list = mockFetch(() => json({ value: [FILTER] }));
    const listed = await new OrchidClient({ fetch: list.fetch }).assetFiltersList({
      ...ACCOUNT,
      assetName: "ClimbingMountRainer",
    });
    expect(listed.value).toHaveLength(1);
    expect(new URL(list.calls[0]?.url ?? "").pathname).toBe(`${ASSET_BASE}/ClimbingMountRainer/assetFilters`);

    const filterPath = `${ASSET_BASE}/ClimbingMountRainer/assetFilters/newAssetFilter`;
    const get = mockFetch(() => json(FILTER));
    const fetched = await new OrchidClient({ fetch: get.fetch }).assetFiltersGet({
      ...ACCOUNT,
      assetName: "ClimbingMountRainer",
      filterName: "newAssetFilter",
    });
    expect(fetched).toEqual(FILTER);
    expect(get.calls[0]?.method).toBe("GET");
    expect(new URL(get.calls[0]?.url ?? "").pathname).toBe(filterPath);

    const create = mockFetch(() => json(FILTER, 201));
    await new OrchidClient({ fetch: create.fetch }).assetFiltersCreateOrUpdate({
      ...ACCOUNT,
      assetName: "ClimbingMountRainer",
      filterName: "newAssetFilter",
      body: { properties: { firstQuality: { bitrate: 128000 } } },
    });
    expect(create.calls[0]?.method).toBe("PUT");

    const update = mockFetch(() => json(FILTER));
    await new OrchidClient({ fetch: update.fetch }).assetFiltersUpdate({
      ...ACCOUNT,
      assetName: "ClimbingMountRainer",
      filterName: "newAssetFilter",
      body: { properties: { firstQuality: { bitrate: 256000 } } },
    });
    expect(update.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 200 }));
    await new OrchidClient({ fetch: del.fetch }).assetFiltersDelete({
      ...ACCOUNT,
      assetName: "ClimbingMountRainer",
      filterName: "newAssetFilter",
    });
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(ASSET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.assetsGet({ ...ACCOUNT, assetName: "a" })).resolves.toEqual(ASSET);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.assetsList(ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors and rejects malformed JSON", async () => {
    const bad = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    await expect(new OrchidClient({ fetch: bad.fetch, maxRetries: 3 }).assetsList(ACCOUNT)).rejects.toThrow(
      "HTTP 400"
    );
    expect(bad.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 }).assetsList(ACCOUNT)
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(ASSET_BASE)).toThrow("Unsupported protocol");
    await expect(client.assetsGet({ ...ACCOUNT, assetName: "" })).rejects.toThrow(
      "Missing required path parameter"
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
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(`POST ${ASSET_TEMPLATE}/{assetName}/listContainerSas`);
    expect(keys).toContain(`PATCH ${ASSET_TEMPLATE}/{assetName}/assetFilters/{filterName}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("assets_list handler executes the SDK call", async () => {
    const payload = { value: [ASSET] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assets_list");
    if (!tool) {
      throw new Error("assets_list tool missing");
    }
    const result = await tool.handler({ ...ACCOUNT, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("assets_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("assets_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("assets_get", { ...ACCOUNT, assetName: "ClimbingMountAdams" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("asset_filters_create_or_update serializes data and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("asset_filters_create_or_update", {
      ...ACCOUNT,
      assetName: "ClimbingMountRainer",
      filterName: "newAssetFilter",
      body: { properties: { firstQuality: { bitrate: 128000 } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(FILTER));
    expect(calls[0]?.method).toBe("PUT");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("assets_delete handler serializes the empty result", async () => {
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
});
