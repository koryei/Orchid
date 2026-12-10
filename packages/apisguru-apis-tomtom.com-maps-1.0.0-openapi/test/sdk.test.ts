import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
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

function png(bytes: readonly number[] = [137, 80, 78, 71]): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { "Content-Type": "image/png" },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /map/{versionNumber}/copyrights.{format}",
      "GET /map/{versionNumber}/copyrights/caption.{format}",
      "GET /map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}",
      "GET /map/{versionNumber}/copyrights/{zoom}/{X}/{Y}.{format}",
      "GET /map/{versionNumber}/staticimage",
      "GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.pbf",
      "GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.{format}",
      "GET /map/{versionNumber}/wms/",
      "GET /map/{versionNumber}/wms//",
      "GET /map/{versionNumber}/wmts/{key}/{wmtsVersion}/WMTSCapabilities.xml",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/map/{versionNumber}/tile/{layer}", { versionNumber: 1, layer: "basic" })).toBe(
      "/map/1/tile/basic"
    );
    expect(() => fillPath("/map/{missing}", {})).toThrow("Missing path parameter: missing");
  });
});

describe("OrchidClient text endpoints", () => {
  test("getCopyrights hits the copyrights path with format and callback", async () => {
    const { fetch, calls } = mockFetch(() => new Response("<copyrights/>", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const body = await client.getCopyrights({ format: "xml", callback: "cb" });
    expect(body).toBe("<copyrights/>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.tomtom.com");
    expect(url.pathname).toBe("/map/1/copyrights.xml");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("application/json");
  });

  test("getCopyrightsCaption targets the caption path", async () => {
    const { fetch, calls } = mockFetch(() => json({ caption: "TomTom" }));
    const client = createClient({ fetch });
    const body = await client.getCopyrightsCaption({ format: "json" });
    expect(body).toBe("{\"caption\":\"TomTom\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/map/1/copyrights/caption.json");
  });

  test("getCopyrightsBoundingBox encodes all four coordinates", async () => {
    const { fetch, calls } = mockFetch(() => new Response("ok", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.getCopyrightsBoundingBox({
      format: "jsonp",
      minLon: -179.1506,
      minLat: 18.9117,
      maxLon: -66.9406,
      maxLat: 71.441,
      callback: "cb",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/map/1/copyrights/-179.1506/18.9117/-66.9406/71.441.jsonp");
    expect(url.searchParams.get("callback")).toBe("cb");
  });

  test("getCopyrightsTile uses zoom/X/Y placeholders", async () => {
    const { fetch, calls } = mockFetch(() => new Response("ok", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.getCopyrightsTile({ format: "xml", zoom: 5, x: 12, y: 34 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/map/1/copyrights/5/12/34.xml");
  });

  test("getWmsCapabilities forwards WMS query parameters and the API key", async () => {
    const { fetch, calls } = mockFetch(() => new Response("<WMS_Capabilities/>", { status: 200 }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const body = await client.getWmsCapabilities({ service: "WMS", request: "GetCapabilities", version: "1.1.1" });
    expect(body).toBe("<WMS_Capabilities/>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/map/1/wms//");
    expect(url.searchParams.get("service")).toBe("WMS");
    expect(url.searchParams.get("request")).toBe("GetCapabilities");
    expect(url.searchParams.get("version")).toBe("1.1.1");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("getWmtsCapabilities renders the WMTS path segments", async () => {
    const { fetch, calls } = mockFetch(() => new Response("<Capabilities/>", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const body = await client.getWmtsCapabilities({ key: "my key", wmtsVersion: "1.0.0" });
    expect(body).toBe("<Capabilities/>");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/map/1/wmts/my%20key/1.0.0/WMTSCapabilities.xml");
  });
});

describe("OrchidClient binary endpoints", () => {
  test("getStaticImage returns the content type and bytes", async () => {
    const { fetch, calls } = mockFetch(() => png());
    const client = new OrchidClient({ fetch });
    const result = await client.getStaticImage({ zoom: 12, center: "4.899886, 52.379031", width: 512, height: 512 });
    expect(result.contentType).toBe("image/png");
    expect(Array.from(result.bytes)).toEqual([137, 80, 78, 71]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/map/1/staticimage");
    expect(url.searchParams.get("zoom")).toBe("12");
    expect(url.searchParams.get("width")).toBe("512");
    expect(url.searchParams.get("center")).toBe("4.899886, 52.379031");
  });

  test("getVectorTile targets the .pbf path with view and language", async () => {
    const { fetch, calls } = mockFetch(() => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.getVectorTile({
      layer: "basic",
      style: "main",
      zoom: 10,
      x: 1,
      y: 2,
      view: "Unified",
      language: "en-GB",
    });
    expect(result.bytes.length).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/map/1/tile/basic/main/10/1/2.pbf");
    expect(url.searchParams.get("view")).toBe("Unified");
    expect(url.searchParams.get("language")).toBe("en-GB");
  });

  test("getRasterTile targets the format path with tileSize", async () => {
    const { fetch, calls } = mockFetch(() => png([1, 2]));
    const client = new OrchidClient({ fetch });
    const result = await client.getRasterTile({
      layer: "labels",
      style: "night",
      zoom: 3,
      x: 4,
      y: 5,
      format: "png",
      tileSize: 512,
    });
    expect(result.contentType).toBe("image/png");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/map/1/tile/labels/night/3/4/5.png");
    expect(url.searchParams.get("tileSize")).toBe("512");
  });

  test("getWmsMap sends every required GetMap parameter", async () => {
    const { fetch, calls } = mockFetch(() => png());
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.getWmsMap({
      request: "GetMap",
      srs: "EPSG:4326",
      bbox: "-0.489,51.28,0.236,51.686",
      width: 512,
      height: 512,
      format: "image/png",
      layers: "basic",
      styles: "",
      version: "1.1.1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/map/1/wms/");
    expect(url.searchParams.get("request")).toBe("GetMap");
    expect(url.searchParams.get("srs")).toBe("EPSG:4326");
    expect(url.searchParams.get("bbox")).toBe("-0.489,51.28,0.236,51.686");
    expect(url.searchParams.get("format")).toBe("image/png");
    expect(url.searchParams.get("layers")).toBe("basic");
    expect(url.searchParams.get("styles")).toBe("");
    expect(url.searchParams.get("key")).toBe("k");
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : new Response("ok")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCopyrights({ format: "xml" })).resolves.toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCopyrights({ format: "json" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCopyrights({ format: "json" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCopyrights({ format: "json" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/map/1/staticimage")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => new Response("ok")).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(injected.getCopyrights({ format: "xml" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("copyrights tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => new Response("copyright-text"));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_copyrights");
    if (!tool) {
      throw new Error("get_copyrights tool missing");
    }
    const result = await tool.handler({ format: "xml" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("copyright-text");
  });

  test("binary tools summarise the payload", async () => {
    const { fetch } = mockFetch(() => png([1, 2, 3]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_raster_tile", {
      layer: "basic",
      style: "main",
      zoom: 1,
      x: 0,
      y: 0,
      format: "png",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      contentType: "image/png",
      byteLength: 3,
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_copyrights_tile", { format: "json", zoom: 99, x: 0, y: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_copyrights", { format: "json" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe("apisguru-apis-tomtom.com-maps-1.0.0-openapi");
  });
});
