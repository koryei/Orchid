import { describe, expect, test } from "bun:test";
import {
  ApiError,
  Open511Client,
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

const areasBody = {
  url: "https://api.open511.gov.bc.ca/areas",
  version: "v1",
  areas: [{ id: "drivebc.ca/1", name: "Lower Mainland District", active: true }],
};

const eventsBody = {
  url: "https://api.open511.gov.bc.ca/events",
  version: "v1",
  events: [
    {
      id: "drivebc.ca/DRIVEBC-1",
      status: "ACTIVE",
      headline: "Vehicle incident on Highway 1",
      severity: "MAJOR",
      event_type: "INCIDENT",
      roads: [{ id: "drivebc.ca/1", name: "Highway 1" }],
    },
  ],
};

const jurisdictionBody = {
  jurisdictions: [{ id: "drivebc.ca", name: "DriveBC", active: true }],
};

const geographyBody = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "drivebc.ca",
      properties: { name: "DriveBC" },
      geometry: { type: "MultiPolygon", coordinates: [[[[-123.1, 49.1]]]] },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /areas",
      "GET /events",
      "GET /jurisdiction",
      "GET /jurisdictiongeography",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("Open511Client", () => {
  test("getAreas hits /areas and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(areasBody));
    const client = new Open511Client({ fetch });
    const result = await client.getAreas();
    expect(result.areas[0]?.id).toBe("drivebc.ca/1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.open511.gov.bc.ca/areas");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEvents forwards filtering parameters as query string", async () => {
    const { fetch, calls } = mockFetch(() => json(eventsBody));
    const client = createClient({ fetch });
    const result = await client.getEvents({
      status: "ACTIVE",
      event_type: "INCIDENT",
      severity: "MAJOR",
      bbox: "-130,48,-116,60",
      format: "json",
    });
    expect(result.events[0]?.headline).toBe("Vehicle incident on Highway 1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/events");
    expect(url.searchParams.get("status")).toBe("ACTIVE");
    expect(url.searchParams.get("event_type")).toBe("INCIDENT");
    expect(url.searchParams.get("severity")).toBe("MAJOR");
    expect(url.searchParams.get("bbox")).toBe("-130,48,-116,60");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("omits empty query values and honours a trailing-slash baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(jurisdictionBody));
    const client = new Open511Client({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getJurisdiction({ format: undefined });
    expect(result.jurisdictions[0]?.id).toBe("drivebc.ca");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/jurisdiction");
    expect(url.search).toBe("");
  });

  test("getJurisdictionGeography decodes GeoJSON features", async () => {
    const { fetch, calls } = mockFetch(() => json(geographyBody));
    const client = new Open511Client({ fetch });
    const result = await client.getJurisdictionGeography({ format: "json" });
    expect(result.features).toHaveLength(1);
    expect(result.features[0]?.geometry?.type).toBe("MultiPolygon");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("format")).toBe("json");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new Open511Client({ baseUrl: "ftp://example.test" }).buildUrl("/areas")).toThrow(
      "Unsupported protocol"
    );
    const client = new Open511Client({ baseUrl: "https://example.test/base" });
    expect(client.buildUrl("/events").toString()).toBe("https://example.test/base/events");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(areasBody)
    );
    const client = new Open511Client({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAreas();
    expect(result.areas).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new Open511Client({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new Open511Client({ fetch, maxRetries: 3 });
    await expect(client.getJurisdiction()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new Open511Client({ fetch, maxRetries: 0 });
    await expect(client.getAreas()).rejects.toThrow("Malformed JSON response");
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
    const client = new Open511Client({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getEvents({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new Open511Client({
      fetch: mockFetch(() => json(areasBody)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getAreas()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("get_areas handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(areasBody));
    const tools = createMcpTools(new Open511Client({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_areas");
    if (!tool) {
      throw new Error("get_areas tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { areas: { id: string }[] };
    expect(payload.areas[0]?.id).toBe("drivebc.ca/1");
  });

  test("get_events validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new Open511Client({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_events", { status: "UNKNOWN" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const badBbox = await server.callTool("get_events", { bbox: "not-a-bbox" });
    expect(badBbox.isError).toBe(true);
    const failure = await server.callTool("get_events", { status: "ACTIVE", event_type: "INCIDENT" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new Open511Client({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-gov.bc.ca-open511-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });

  test("get_jurisdiction_geography tool round-trips query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(geographyBody));
    const server = createMcpServer(new Open511Client({ fetch }));
    const result = await server.callTool("get_jurisdiction_geography", { format: "xml" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("format")).toBe("xml");
  });
});
