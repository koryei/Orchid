import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VectorTileClient,
  createClient,
  encodeResourceName,
  type FetchLike,
  type TerrainTile,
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

const sampleTile: TerrainTile = {
  name: "terraintiles/@1,2,3z",
  coordinates: { x: 1, y: 2, zoom: 3 },
  firstDerivative: {
    altitudeMultiplier: 0.25,
    rows: [{ altitudeDiffs: [100, 3, -4] }, { altitudeDiffs: [98, 1] }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["GET /v1/{name}"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("vectortile.terraintiles.get");
  });
});

describe("VectorTileClient", () => {
  test("getTerrainTile requests the tile resource name and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTile));
    const client = new VectorTileClient({ fetch });
    const tile = await client.getTerrainTile("terraintiles/@1,2,3z");
    expect(tile.coordinates).toEqual({ x: 1, y: 2, zoom: 3 });
    expect(tile.firstDerivative?.rows?.[0]?.altitudeDiffs).toEqual([100, 3, -4]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://vectortile.googleapis.com/v1/terraintiles/@1,2,3z");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serialises every documented query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTile));
    const client = createClient({ fetch });
    await client.getTerrainTile("terraintiles/@1,2,3z", {
      altitudePrecisionCentimeters: 100,
      clientInfo: {
        apiClient: "orchid/1.0.0",
        applicationId: "com.example.app",
        applicationVersion: "1.2.3",
        deviceModel: "Pixel",
        operatingSystem: "Android 14",
        platform: "ANDROID",
        userId: "user-42",
      },
      maxElevationResolutionCells: 512,
      minElevationResolutionCells: 0,
      terrainFormats: ["FIRST_DERIVATIVE", "SECOND_DERIVATIVE"],
      enableModeledVolumes: true,
      enablePoliticalFeatures: false,
      enablePrivateRoads: true,
      enableUnclippedBuildings: false,
      languageCode: "en-US",
      regionCode: "US",
      xgafv: "2",
      accessToken: "access",
      alt: "json",
      callback: "cb",
      fields: "name,coordinates",
      key: "api-key",
      oauthToken: "oauth",
      prettyPrint: true,
      quotaUser: "quota",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    const params = new URL(calls[0]?.url ?? "").searchParams;
    expect(params.get("altitudePrecisionCentimeters")).toBe("100");
    expect(params.get("clientInfo.apiClient")).toBe("orchid/1.0.0");
    expect(params.get("clientInfo.applicationId")).toBe("com.example.app");
    expect(params.get("clientInfo.applicationVersion")).toBe("1.2.3");
    expect(params.get("clientInfo.deviceModel")).toBe("Pixel");
    expect(params.get("clientInfo.operatingSystem")).toBe("Android 14");
    expect(params.get("clientInfo.platform")).toBe("ANDROID");
    expect(params.get("clientInfo.userId")).toBe("user-42");
    expect(params.get("maxElevationResolutionCells")).toBe("512");
    expect(params.get("minElevationResolutionCells")).toBe("0");
    expect(params.getAll("terrainFormats")).toEqual(["FIRST_DERIVATIVE", "SECOND_DERIVATIVE"]);
    expect(params.get("enableModeledVolumes")).toBe("true");
    expect(params.get("enablePoliticalFeatures")).toBe("false");
    expect(params.get("enablePrivateRoads")).toBe("true");
    expect(params.get("enableUnclippedBuildings")).toBe("false");
    expect(params.get("languageCode")).toBe("en-US");
    expect(params.get("regionCode")).toBe("US");
    expect(params.get("$.xgafv")).toBe("2");
    expect(params.get("access_token")).toBe("access");
    expect(params.get("alt")).toBe("json");
    expect(params.get("callback")).toBe("cb");
    expect(params.get("fields")).toBe("name,coordinates");
    expect(params.get("key")).toBe("api-key");
    expect(params.get("oauth_token")).toBe("oauth");
    expect(params.get("prettyPrint")).toBe("true");
    expect(params.get("quotaUser")).toBe("quota");
    expect(params.get("upload_protocol")).toBe("raw");
    expect(params.get("uploadType")).toBe("media");
  });

  test("omits unset and empty parameters from the query string", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTile));
    const client = new VectorTileClient({ fetch });
    await client.getTerrainTile("terraintiles/@0,0,0z", { languageCode: "", prettyPrint: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("?prettyPrint=false");
  });

  test("rejects path traversal and malformed resource names", async () => {
    const client = new VectorTileClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTerrainTile("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getTerrainTile("terraintiles/..%2fsecret")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getTerrainTile("")).rejects.toThrow("Empty path parameter");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
    expect(encodeResourceName("terraintiles/@1,2,3z")).toBe("terraintiles/@1,2,3z");
  });

  test("rejects unsupported protocols and keeps requests same-origin", () => {
    expect(() => new VectorTileClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "a" })).toThrow(
      "Unsupported protocol"
    );
    const client = new VectorTileClient({ baseUrl: "https://example.test/root/" });
    expect(client.buildUrl("/v1/{name}", { name: "terraintiles/@1,2,3z" }).toString()).toBe(
      "https://example.test/root/v1/terraintiles/@1,2,3z"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleTile)
    );
    const client = new VectorTileClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTerrainTile("terraintiles/@1,2,3z")).resolves.toEqual(sampleTile);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new VectorTileClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTerrainTile("terraintiles/@1,2,3z").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new VectorTileClient({ fetch, maxRetries: 3 });
    await expect(client.getTerrainTile("terraintiles/@1,2,3z")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VectorTileClient({ fetch, maxRetries: 0 });
    await expect(client.getTerrainTile("terraintiles/@1,2,3z")).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new VectorTileClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getTerrainTile("terraintiles/@1,2,3z", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new VectorTileClient({
      fetch: mockFetch(() => json(sampleTile)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getTerrainTile("terraintiles/@1,2,3z")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_terrain_tile handler executes the SDK call with validated input", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTile));
    const tools = createMcpTools(new VectorTileClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_terrain_tile");
    if (!tool) {
      throw new Error("get_terrain_tile tool missing");
    }
    const result = await tool.handler({
      name: "terraintiles/@1,2,3z",
      terrainFormats: ["FIRST_DERIVATIVE"],
      enablePrivateRoads: true,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleTile);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/terraintiles/@1,2,3z");
    expect(url.searchParams.get("terrainFormats")).toBe("FIRST_DERIVATIVE");
    expect(url.searchParams.get("enablePrivateRoads")).toBe("true");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new VectorTileClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_terrain_tile", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_terrain_tile", { name: "terraintiles/../secret" });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const outOfRange = await server.callTool("get_terrain_tile", {
      name: "terraintiles/@1,2,3z",
      maxElevationResolutionCells: 4096,
    });
    expect(outOfRange.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_terrain_tile", { name: "terraintiles/@1,2,3z" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new VectorTileClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-vectortile-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
