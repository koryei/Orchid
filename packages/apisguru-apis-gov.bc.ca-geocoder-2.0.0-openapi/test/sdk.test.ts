import { describe, expect, test } from "bun:test";
import {
  API,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const OK_PAYLOAD = { features: [], type: "FeatureCollection" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /addresses.{outputFormat}",
      "GET /intersections/near.{outputFormat}",
      "GET /intersections/nearest.{outputFormat}",
      "GET /intersections/within.{outputFormat}",
      "GET /intersections/{intersectionID}.{outputFormat}",
      "GET /occupants/addresses.{outputFormat}",
      "GET /occupants/near.{outputFormat}",
      "GET /occupants/nearest.{outputFormat}",
      "GET /occupants/within.{outputFormat}",
      "GET /occupants/{occupantID}.{outputFormat}",
      "GET /parcels/pids/{siteID}.{outputFormat}",
      "GET /sites/near.{outputFormat}",
      "GET /sites/nearest.{outputFormat}",
      "GET /sites/within.{outputFormat}",
      "GET /sites/{siteID}.{outputFormat}",
      "GET /sites/{siteID}/subsites.{outputFormat}",
    ]);
    expect(new Set(keys).size).toBe(16);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("geocodeAddress fills the outputFormat path segment and query params", async () => {
    const { fetch, calls } = mockFetch(() => json(OK_PAYLOAD));
    const client = new OrchidClient({ fetch, apiKey: "key-123" });
    const result = await client.geocodeAddress({
      addressString: "525 Superior Street, Victoria, BC",
      maxResults: 3,
      outputSRS: 4326,
    });
    expect(result).toEqual(OK_PAYLOAD);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/addresses.json");
    expect(url.searchParams.get("addressString")).toBe("525 Superior Street, Victoria, BC");
    expect(url.searchParams.get("maxResults")).toBe("3");
    expect(url.searchParams.get("outputSRS")).toBe("4326");
    expect(calls[0]?.headers.get("apikey")).toBe("key-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSite encodes the site id and honours a custom output format", async () => {
    const { fetch, calls } = mockFetch(() => json({ siteID: "abc" }));
    const client = createClient({ fetch, baseUrl: "https://geocodertst.api.gov.bc.ca/" });
    await client.getSite({ siteID: "a b/c", outputFormat: "geojson", locationDescriptor: "accessPoint" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://geocodertst.api.gov.bc.ca");
    expect(url.pathname).toBe("/sites/a%20b%2Fc.geojson");
    expect(url.searchParams.get("locationDescriptor")).toBe("accessPoint");
  });

  test("sitesNear forwards point, maxDistance and bounding options", async () => {
    const { fetch, calls } = mockFetch(() => json(OK_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.sitesNear({ point: "-122.377,50.121", maxDistance: 500, excludeUnits: true, onlyCivic: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/sites/near.json");
    expect(url.searchParams.get("point")).toBe("-122.377,50.121");
    expect(url.searchParams.get("maxDistance")).toBe("500");
    expect(url.searchParams.get("excludeUnits")).toBe("true");
    expect(url.searchParams.get("onlyCivic")).toBe("true");
  });

  test("getSitePids returns the raw comma separated body", async () => {
    const { fetch } = mockFetch(() => new Response("012-345-678,012-345-679", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getSitePids({ siteID: "12345" })).resolves.toBe("012-345-678,012-345-679");
  });

  test("every SDK endpoint is callable through call()", async () => {
    const { fetch, calls } = mockFetch(() => json(OK_PAYLOAD));
    const client = new OrchidClient({ fetch });
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string | number> = {};
      for (const placeholder of endpoint.path.match(/\{([^}]+)\}/g) ?? []) {
        const name = placeholder.slice(1, -1);
        params[name] = name === "outputFormat" ? "json" : "value1";
      }
      await client.call(endpoint, params);
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    for (const call of calls) {
      expect(call.method).toBe("GET");
    }
    expect(new URL(calls[10]?.url ?? "").pathname).toBe("/parcels/pids/value1.json");
    expect(new URL(calls[15]?.url ?? "").pathname).toBe("/sites/value1/subsites.json");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(OK_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await expect(client.call(API.getSite, { outputFormat: "json" })).rejects.toThrow(
      "Missing path parameter: siteID"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(OK_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.sitesNearest({ point: "1,2" })).resolves.toEqual(OK_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.intersectionsWithin({ bbox: "1,2,3,4" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOccupant({ occupantID: "1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sitesWithin({ bbox: "1,2,3,4" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.occupantsNearest({ point: "1,2" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and keeps requests on the configured origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/sites/near.json")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://geocoder.api.gov.bc.ca" });
    const url = client.buildUrl("/sites/near.json", { point: "1,2" });
    expect(url.origin).toBe("https://geocoder.api.gov.bc.ca");
    expect(url.pathname).toBe("/sites/near.json");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(OK_PAYLOAD));
    const client = new OrchidClient({
      fetch,
      headers: { "X-Test": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.sitesNear({ point: "1,2" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("only the address lookups accept an empty parameter set", () => {
    const optional = MCP_TOOLS.filter(
      (tool) => tool.inputSchema.safeParse({ outputFormat: "json" }).success
    ).map((tool) => tool.path);
    expect(optional).toEqual(["/addresses.{outputFormat}", "/occupants/addresses.{outputFormat}"]);
  });

  test("sites_near handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(OK_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sites_near");
    if (!tool) {
      throw new Error("sites_near tool missing");
    }
    const result = await tool.handler({ point: "-123.1,49.2", maxResults: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OK_PAYLOAD));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/sites/near.json");
    expect(url.searchParams.get("maxResults")).toBe("2");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_site", { siteID: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_site", { siteID: "123" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
