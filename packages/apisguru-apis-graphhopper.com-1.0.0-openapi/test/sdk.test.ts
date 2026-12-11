import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer, pathParamNames } from "../src/index";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly body: string;
}

const recorded: Recorded[] = [];
const hits = new Map<string, number>();
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "POST" ? await request.text() : "";
      recorded.push({ method: request.method, path: url.pathname, query: url.searchParams, body });
      const hit = (hits.get(url.pathname) ?? 0) + 1;
      hits.set(url.pathname, hit);

      if (url.pathname === "/api/1/route/info") {
        return Response.json({ version: "0.4", bbox: "13.07,52.33,13.76,52.67" });
      }
      if (url.pathname.startsWith("/api/1/vrp/solution/")) {
        return Response.json({ status: "finished", job_id: url.pathname.split("/").pop() });
      }
      if (url.pathname === "/api/1/route") {
        return Response.json({ paths: [{ distance: 1791.011, time: 370962 }] });
      }
      if (url.pathname === "/api/1/matrix") {
        return Response.json({ weights: [[0, 5662.551]], times: [[0, 4197]] });
      }
      if (url.pathname === "/api/1/geocode") {
        if (hit === 1) {
          return new Response(JSON.stringify({ message: "rate limited" }), {
            status: 429,
            headers: { "Retry-After": "0" },
          });
        }
        return Response.json({ hits: [], took: 3, attempts: hit });
      }
      if (url.pathname === "/api/1/isochrone") {
        return new Response("upstream exploded", { status: 500 });
      }
      return Response.json({ ok: true, path: url.pathname }, { status: 200 });
    },
  });
});

afterAll(() => {
  server.stop(true);
});

function makeClient(maxRetries = 0): OrchidClient {
  return new OrchidClient({
    baseUrl: `http://localhost:${server.port}/api/1`,
    apiKey: "test-key",
    maxRetries,
    baseDelayMs: 1,
  });
}

describe("sdk", () => {
  test("SDK_ENDPOINTS covers every operation of the spec", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("POST /cluster");
    expect(keys).toContain("GET /cluster/solution/{jobId}");
    expect(keys).toContain("GET /route");
    expect(keys).toContain("POST /route");
    expect(keys).toContain("GET /route/info");
    expect(keys).toContain("POST /vrp");
    expect(keys).toContain("GET /vrp/solution/{jobId}");
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("GET /route/info returns coverage information and sends the api key", async () => {
    const client = makeClient();
    const result = await client.call("GET", "/route/info");
    expect(result).toEqual({ version: "0.4", bbox: "13.07,52.33,13.76,52.67" });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/api/1/route/info");
    expect(last?.query.get("key")).toBe("test-key");
  });

  test("GET /route repeats array query parameters (explode)", async () => {
    const client = makeClient();
    const result = await client.call("GET", "/route", {
      query: {
        point: ["51.131,12.414", "48.224,3.867"],
        vehicle: "car",
        snap_prevention: ["ferry", "tunnel"],
      },
    });
    expect(result).toEqual({ paths: [{ distance: 1791.011, time: 370962 }] });
    const last = recorded[recorded.length - 1];
    expect(last?.query.getAll("point")).toEqual(["51.131,12.414", "48.224,3.867"]);
    expect(last?.query.getAll("snap_prevention")).toEqual(["ferry", "tunnel"]);
    expect(last?.query.get("vehicle")).toBe("car");
  });

  test("POST /matrix sends a JSON body and path parameters are encoded", async () => {
    const client = makeClient();
    const body = { points: [[13.29895, 52.48696]], out_arrays: ["weights"] };
    await client.call("POST", "/matrix", { body });
    const matrixCall = recorded[recorded.length - 1];
    expect(matrixCall?.method).toBe("POST");
    expect(JSON.parse(matrixCall?.body ?? "{}")).toEqual(body);

    const solution = await client.call("GET", "/matrix/solution/{jobId}", {
      pathParams: { jobId: "7ac65787-fb99-4e02-a832-2c3010c70097" },
    });
    expect(solution).toEqual({
      ok: true,
      path: "/api/1/matrix/solution/7ac65787-fb99-4e02-a832-2c3010c70097",
    });

    await client.call("GET", "/vrp/solution/{jobId}", { pathParams: { jobId: "../escape" } });
    const escapeCall = recorded[recorded.length - 1];
    expect(escapeCall?.path).toBe("/api/1/vrp/solution/..%2Fescape");
  });

  test("missing path parameters, unknown endpoints and bad protocols are rejected", async () => {
    const client = makeClient();
    await expect(client.call("GET", "/vrp/solution/{jobId}")).rejects.toThrow(
      "Missing path parameter: jobId"
    );
    await expect(client.callOperation("doesNotExist")).rejects.toThrow("Unknown operationId");
    expect(() => client.buildUrl("/route", {})).not.toThrow();
    const insecure = new OrchidClient({ baseUrl: "ftp://example.com/api/1" });
    expect(() => insecure.buildUrl("/route", {})).toThrow("Unsupported protocol");
  });

  test("retries 429 responses and surfaces 5xx as ApiError", async () => {
    const retrying = makeClient(2);
    const ok = await retrying.call("GET", "/geocode", { query: { q: "berlin" } });
    expect(ok).toEqual({ hits: [], took: 3, attempts: 2 });

    const failing = makeClient(0);
    await expect(failing.call("GET", "/isochrone")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("mcp", () => {
  test("MCP_TOOLS covers every endpoint with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const byKey = new Map(MCP_TOOLS.map((tool) => [`${tool.method} ${tool.path}`, tool]));
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = byKey.get(`${endpoint.method} ${endpoint.path}`);
      expect(tool).toBeDefined();
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(typeof tool?.handler).toBe("function");
      if (pathParamNames(endpoint.path).length === 0) {
        expect(tool?.inputSchema.safeParse({}).success).toBe(true);
      }
    }
  });

  test("path parameter schemas are required and derived from the path template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/vrp/solution/{jobId}");
    expect(tool?.method).toBe("GET");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ jobId: "abc" }).success).toBe(true);
  });

  test("tool handler executes the real SDK call against the mock server", async () => {
    const mcp = createMcpServer(makeClient());
    const info = await mcp.callTool("get_route_info", {});
    expect(info.isError).toBeUndefined();
    expect(info.content[0]?.text).toContain("0.4");

    const solution = await mcp.callTool("get_solution", { jobId: "job-42" });
    expect(solution.isError).toBeUndefined();
    expect(solution.content[0]?.text).toContain("job-42");

    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });

  test("tool handler reports schema failures as error results", async () => {
    const mcp = createMcpServer(makeClient());
    const result = await mcp.callTool("get_cluster_solution", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("jobId");
  });
});
