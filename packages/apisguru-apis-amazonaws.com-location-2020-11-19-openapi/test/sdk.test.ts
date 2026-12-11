import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  LocationApiError,
  LocationClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  createMcpTools,
} from "../src/index.js";

interface Captured {
  method: string;
  pathname: string;
  search: URLSearchParams;
  body: string;
  headers: Headers;
}

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      captured.push({
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        body: await request.text(),
        headers: request.headers,
      });
      if (url.pathname.includes("/missing")) {
        return Response.json({ message: "not found here" }, { status: 404 });
      }
      if (url.pathname.endsWith("/empty")) {
        return new Response(null, { status: 200 });
      }
      if (url.pathname.endsWith("/text")) {
        return new Response("plain body", { status: 200, headers: { "content-type": "text/plain" } });
      }
      return Response.json({ ok: true, path: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): LocationClient {
  return new LocationClient({ baseUrl });
}

describe("SDK client", () => {
  test("SDK_ENDPOINTS exposes unique operations with methods and paths", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(50);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((e) => e.operationId === "CalculateRoute")).toBe(true);
    expect(SDK_ENDPOINTS.some((e) => e.operationId === "UntagResource")).toBe(true);
  });

  test("GET request fills path parameters and query string", async () => {
    captured.length = 0;
    const client = makeClient();
    const result = await client.request("GET", "/maps/v0/maps/{MapName}", {
      pathParams: { MapName: "Example Map" },
      query: { key: "abc", tags: ["a", "b"] },
    });
    expect(result).toEqual({ ok: true, path: "/maps/v0/maps/Example%20Map", method: "GET" });
    expect(captured.length).toBe(1);
    const req = captured[0];
    expect(req?.pathname).toBe("/maps/v0/maps/Example%20Map");
    expect(req?.search.get("key")).toBe("abc");
    expect(req?.search.getAll("tags")).toEqual(["a", "b"]);
  });

  test("POST request serializes a JSON body and merges headers", async () => {
    captured.length = 0;
    const client = makeClient();
    await client.request("POST", "/tracking/v0/trackers/{TrackerName}/positions", {
      pathParams: { TrackerName: "tracker-1" },
      body: { Updates: [{ DeviceId: "d1" }] },
      headers: { "x-amz-date": "20240101T000000Z" },
    });
    const req = captured[0];
    expect(req?.method).toBe("POST");
    expect(req?.body).toBe(JSON.stringify({ Updates: [{ DeviceId: "d1" }] }));
    expect(req?.headers.get("x-amz-date")).toBe("20240101T000000Z");
    expect(req?.headers.get("content-type")).toBe("application/json");
  });

  test("non-2xx responses throw LocationApiError with status and details", async () => {
    const client = makeClient();
    const failing = client.request("GET", "/missing/{Id}", { pathParams: { Id: "1" } });
    await expect(failing).rejects.toBeInstanceOf(LocationApiError);
    await expect(failing).rejects.toMatchObject({ status: 404 });
  });

  test("empty and plain-text responses are handled", async () => {
    const client = makeClient();
    expect(await client.request("DELETE", "/thing/empty")).toBeNull();
    expect(await client.request("GET", "/thing/text")).toBe("plain body");
  });

  test("call() dispatches by operationId and rejects unknown ids", async () => {
    const client = makeClient();
    const result = await client.call("DescribeTracker", { pathParams: { TrackerName: "t1" } });
    expect(result).toEqual({ ok: true, path: "/tracking/v0/trackers/t1", method: "GET" });
    await expect(client.call("NoSuchOperation")).rejects.toThrow('unknown operationId "NoSuchOperation"');
  });

  test("missing path parameters are reported", () => {
    const client = makeClient();
    expect(() => client.buildPath("/maps/{MapName}", {})).toThrow('missing path parameter "MapName"');
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS covers every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("path parameter schema is generated from the path template", () => {
    const tool = MCP_TOOLS.find((t) => t.path === "/maps/v0/maps/{MapName}/tiles/{Z}/{X}/{Y}");
    expect(tool).toBeDefined();
    if (!tool) return;
    const parsed = tool.inputSchema.safeParse({
      pathParams: { MapName: "m", Z: "1", X: "2", Y: "3" },
    });
    expect(parsed.success).toBe(true);
    const rejected = tool.inputSchema.safeParse({ pathParams: { MapName: "m", Z: "1" } });
    expect(rejected.success).toBe(false);
  });

  test("tool handler performs the HTTP request", async () => {
    captured.length = 0;
    const tools = createMcpTools(makeClient());
    const tool = tools.find((t) => t.name === "GetGeofence");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = await tool.handler({
      pathParams: { CollectionName: "col", GeofenceId: "gf-1" },
      query: { key: "k" },
    });
    expect(result).toEqual({ ok: true, path: "/geofencing/v0/collections/col/geofences/gf-1", method: "GET" });
    expect(captured[0]?.search.get("key")).toBe("k");
  });
});
