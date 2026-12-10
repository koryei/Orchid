import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Asset,
  type AssetType,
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
    const body = typeof init?.body === "string" ? init.body : null;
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

const sampleType: AssetType = {
  assetTypeId: "710255c6-d2ed-4463-b992-06c8685add5e",
  assetTypeName: "Computer Equipment",
  bookDepreciationSetting: { depreciationMethod: "StraightLine", averagingMethod: "ActualDays" },
};

const sampleAsset: Asset = {
  assetId: "68f17094-af97-4f1b-b36b-013b45b6ad3c",
  assetName: "Computer47822",
  assetNumber: "123478074",
  purchasePrice: 100,
  assetStatus: "Draft",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /AssetTypes",
      "POST /AssetTypes",
      "GET /Assets",
      "POST /Assets",
      "GET /Assets/{id}",
      "GET /Settings",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAssetTypes hits /AssetTypes with auth and tenant headers", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleType]));
    const client = new OrchidClient({ fetch, token: "tok", tenantId: "tenant-1" });
    const types = await client.getAssetTypes();
    expect(types).toEqual([sampleType]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.xero.com/assets.xro/1.0/AssetTypes");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("xero-tenant-id")).toBe("tenant-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAssetType posts the JSON body to /AssetTypes", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleType));
    const client = createClient({ fetch });
    const created = await client.createAssetType(sampleType);
    expect(created).toEqual(sampleType);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleType);
  });

  test("getAssets forwards every query parameter and requires status", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [sampleAsset], pagination: { page: 1 } }));
    const client = new OrchidClient({ fetch });
    const page = await client.getAssets({
      status: "DRAFT",
      page: 1,
      pageSize: 5,
      orderBy: "AssetName",
      sortDirection: "asc",
      filterBy: "Company Car",
    });
    expect(page.items).toEqual([sampleAsset]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/assets.xro/1.0/Assets");
    expect(url.searchParams.get("status")).toBe("DRAFT");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("orderBy")).toBe("AssetName");
    expect(url.searchParams.get("sortDirection")).toBe("asc");
    expect(url.searchParams.get("filterBy")).toBe("Company Car");
  });

  test("createAsset posts an asset and decodes the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAsset));
    const client = new OrchidClient({ fetch });
    const asset = await client.createAsset(sampleAsset);
    expect(asset.assetId).toBe(sampleAsset.assetId);
    expect(calls[0]?.url).toBe("https://api.xero.com/assets.xro/1.0/Assets");
    expect(calls[0]?.method).toBe("POST");
  });

  test("getAssetById interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAsset));
    const client = new OrchidClient({ fetch });
    const asset = await client.getAssetById("4f7bcdcb-5ec1-4258-9558-19f662fccdfe");
    expect(asset.assetName).toBe("Computer47822");
    expect(calls[0]?.url).toBe(
      "https://api.xero.com/assets.xro/1.0/Assets/4f7bcdcb-5ec1-4258-9558-19f662fccdfe"
    );
  });

  test("getAssetById escapes hostile path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAsset));
    const client = new OrchidClient({ fetch });
    await client.getAssetById("../../Settings");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/assets.xro/1.0/Assets/..%2F..%2FSettings");
  });

  test("getAssetSettings returns the settings object", async () => {
    const { fetch } = mockFetch(() => json({ assetNumberPrefix: "FA-", optInForTax: false }));
    const client = new OrchidClient({ fetch });
    const settings = await client.getAssetSettings();
    expect(settings.assetNumberPrefix).toBe("FA-");
    expect(settings.optInForTax).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json([sampleType])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAssetTypes()).resolves.toEqual([sampleType]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAssetSettings().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unauthorised" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAssetTypes()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAssetSettings()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAssetTypes({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Assets")).toThrow("Unsupported protocol");
    const good = new OrchidClient({ baseUrl: "https://example.test/api/" });
    expect(good.buildUrl("Assets").toString()).toBe("https://example.test/api/Assets");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, tenantId: "tenant\r\nX-Injected: 1" });
    await expect(client.getAssetTypes()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("times out slow requests through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getAssetSettings()).rejects.toThrow("timeout");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /AssetTypes",
      "POST /AssetTypes",
      "GET /Assets",
      "POST /Assets",
      "GET /Assets/{id}",
      "GET /Settings",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_asset_types handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([sampleType]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_asset_types");
    if (!tool) {
      throw new Error("get_asset_types tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([sampleType]));
  });

  test("get_assets validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "unauthorised" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_assets", { status: "NOPE" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_assets", { status: "DRAFT" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_asset_type and create_asset handlers post through the SDK", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/AssetTypes") ? json(sampleType) : json(sampleAsset)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const typeResult = await server.callTool("create_asset_type", { assetType: sampleType });
    expect(typeResult.isError).toBeUndefined();
    const assetResult = await server.callTool("create_asset", { asset: sampleAsset });
    expect(assetResult.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("get_asset_by_id requires a non-empty id", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(sampleAsset)).fetch }));
    const invalid = await server.callTool("get_asset_by_id", { id: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_asset_by_id", { id: "abc" });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
