import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MerakiApiError, MerakiClient, SDK_ENDPOINTS, buildQuery, fillPath } from "../src/client";
import { MCP_TOOLS, buildTool, createMcpServer } from "../src/mcp";

interface SeenRequest {
  method: string;
  path: string;
  query: string;
  body: string;
  authorization: string | null;
  contentType: string | null;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const seen: SeenRequest[] = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      seen.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
      });
      if (url.pathname.endsWith("/missing")) {
        return Response.json({ errors: ["not found"] }, { status: 404 });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (request.method === "POST" || request.method === "PUT") {
        const echoed: unknown = body.length > 0 ? JSON.parse(body) : null;
        return Response.json({ created: true, path: url.pathname, echo: echoed }, { status: 201 });
      }
      return Response.json({
        ok: true,
        path: url.pathname,
        perPage: url.searchParams.get("perPage"),
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("MerakiClient", () => {
  test("GET fills path parameters, appends query and sends the API key", async () => {
    const client = new MerakiClient({ baseUrl, apiKey: "test-key" });
    const response = await client.get<{ ok: boolean; path: string; perPage: string | null }>(
      "/devices/{serial}/clients",
      { pathParams: { serial: "Q2XX-AAAA-BBBB" }, query: { timespan: 3600, perPage: 10 } },
    );
    expect(response.status).toBe(200);
    expect(response.data.path).toBe("/devices/Q2XX-AAAA-BBBB/clients");
    expect(response.data.perPage).toBe("10");
    const last = seen[seen.length - 1];
    expect(last?.query).toContain("timespan=3600");
    expect(last?.authorization).toBe("Bearer test-key");
  });

  test("POST serializes the body as JSON with a content type header", async () => {
    const client = new MerakiClient({ baseUrl });
    const response = await client.post<{ created: boolean; echo: unknown }>("/networks/{networkId}/groupPolicies", {
      pathParams: { networkId: "N_1234" },
      body: { name: "No video streaming" },
    });
    expect(response.status).toBe(201);
    expect(response.data.created).toBe(true);
    expect(response.data.echo).toEqual({ name: "No video streaming" });
    const last = seen[seen.length - 1];
    expect(last?.path).toBe("/networks/N_1234/groupPolicies");
    expect(last?.contentType).toContain("application/json");
  });

  test("DELETE tolerates an empty 204 response", async () => {
    const client = new MerakiClient({ baseUrl });
    const response = await client.delete("/networks/{networkId}", { pathParams: { networkId: "N_99" } });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
  });

  test("non-success responses raise MerakiApiError with the status", async () => {
    const client = new MerakiClient({ baseUrl });
    const failing = client.get("/devices/{serial}/missing", { pathParams: { serial: "Q2XX" } });
    expect(failing).rejects.toBeInstanceOf(MerakiApiError);
    try {
      await failing;
    } catch (error) {
      expect(error instanceof MerakiApiError ? error.status : 0).toBe(404);
    }
  });

  test("call() rejects unknown operation ids", async () => {
    const client = new MerakiClient({ baseUrl });
    expect(client.call("thisOperationDoesNotExist")).rejects.toThrow("Unknown operationId");
  });
});

describe("helpers", () => {
  test("fillPath encodes values and buildQuery drops empty values", () => {
    expect(fillPath("/devices/{serial}/ports/{portId}", { serial: "a b", portId: 3 })).toBe(
      "/devices/a%20b/ports/3",
    );
    expect(() => fillPath("/devices/{serial}", {})).toThrow("Missing path parameter");
    expect(buildQuery({ a: 1, b: undefined, c: null, d: false })).toBe("?a=1&d=false");
    expect(buildQuery({})).toBe("");
  });
});

describe("MCP tools", () => {
  test("generated schemas require every path parameter", () => {
    const client = new MerakiClient({ baseUrl });
    const tool = buildTool({ method: "GET", path: "/devices/{serial}/switch/ports/{portId}", operationId: "getDeviceSwitchPort" }, client);
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ serial: "Q2XX" }).success).toBe(false);
    const parsed = tool.inputSchema.safeParse({ serial: "Q2XX", portId: "1", query: { timespan: 60 } });
    expect(parsed.success).toBe(true);
  });

  test("tool handlers execute through the SDK against the mock server", async () => {
    const client = new MerakiClient({ baseUrl, apiKey: "mcp-key" });
    const tool = buildTool({ method: "GET", path: "/networks/{networkId}/events", operationId: "getNetworkEvents" }, client);
    const result = await tool.handler({ networkId: "N_77", query: { perPage: 5 } });
    expect(result.status).toBe(200);
    const last = seen[seen.length - 1];
    expect(last?.path).toBe("/networks/N_77/events");
    expect(last?.query).toBe("?perPage=5");
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one to one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(keys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("createMcpServer exposes a callable tool registry", async () => {
    const instance = createMcpServer({ baseUrl, apiKey: "mcp-key" });
    expect(instance.tools.length).toBe(MCP_TOOLS.length);
    expect(instance.call("unknownTool", {})).rejects.toThrow("Unknown MCP tool");
  });
});
