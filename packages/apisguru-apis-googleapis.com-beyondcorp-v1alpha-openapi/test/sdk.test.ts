import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string | null;
  readonly authorization: string | null;
}

const ENDPOINT_COUNT = 35;
const recorded: Recorded[] = [];
const servers: { stop: (force?: boolean) => void }[] = [];

function startMock(handler: (req: Request, url: URL) => Response | Promise<Response>): string {
  const server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "DELETE" ? null : await req.clone().text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        body,
        authorization: req.headers.get("authorization"),
      });
      return handler(req, url);
    },
  });
  servers.push(server);
  return `http://127.0.0.1:${server.port}`;
}

afterEach(() => {
  recorded.length = 0;
  while (servers.length > 0) {
    servers.pop()?.stop(true);
  }
});

describe("SDK endpoints", () => {
  test("SDK_ENDPOINTS covers every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_COUNT);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(ENDPOINT_COUNT);
  });
});

describe("OrchidClient", () => {
  test("calls a GET operation with path and query parameters", async () => {
    const baseUrl = startMock(() => Response.json({ locations: [] }));
    const client = new OrchidClient({ baseUrl });
    const result = await client.call<{ locations: unknown[] }>("GET", "/v1alpha/{name}/locations", {
      pathParams: { name: "projects/demo" },
      query: { pageSize: 5, filter: "displayName=tokyo" },
    });
    expect(result.locations).toEqual([]);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe("/v1alpha/projects/demo/locations");
    expect(recorded[0]?.query).toContain("pageSize=5");
    expect(recorded[0]?.query).toContain("filter=displayName%3Dtokyo");
  });

  test("encodes path parameters and sends JSON bodies with bearer auth", async () => {
    const baseUrl = startMock(() => Response.json({ name: "operations/1" }));
    const client = new OrchidClient({ baseUrl, accessToken: "secret-token", apiKey: "key-123" });
    await client.call("POST", "/v1alpha/{parent}/connectors", {
      pathParams: { parent: "projects/p1/locations/eu" },
      query: { connectorId: "c-1" },
      body: { displayName: "primary" },
    });
    expect(recorded[0]?.path).toBe("/v1alpha/projects/p1/locations/eu/connectors");
    expect(recorded[0]?.body).toBe(JSON.stringify({ displayName: "primary" }));
    expect(recorded[0]?.authorization).toBe("Bearer secret-token");
    expect(recorded[0]?.query).toContain("key=key-123");
  });

  test("retries a 503 response and then succeeds", async () => {
    let calls = 0;
    const baseUrl = startMock(() => {
      calls += 1;
      if (calls === 1) {
        return new Response("busy", { status: 503 });
      }
      return Response.json({ ok: true });
    });
    const client = new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean }>("GET", "/v1alpha/{name}", {
      pathParams: { name: "operations/7" },
    });
    expect(result.ok).toBe(true);
    expect(calls).toBe(2);
  });

  test("raises ApiError for a non-retryable failure", async () => {
    const baseUrl = startMock(() => Response.json({ error: { message: "denied" } }, { status: 403 }));
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    expect(client.call("DELETE", "/v1alpha/{name}", { pathParams: { name: "operations/9" } })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("rejects unknown operations and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "http://127.0.0.1:1" });
    expect(client.call("GET", "/v1alpha/unknown")).rejects.toThrow("Unknown operation");
    expect(client.call("GET", "/v1alpha/{name}/locations")).rejects.toThrow("Missing path parameter");
    expect(client.call("GET", "/v1alpha/{name}", { pathParams: { name: "x" }, body: {} })).rejects.toThrow(
      "does not accept a request body"
    );
  });

  test("blocks SSRF, traversal and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "https://beyondcorp.googleapis.com" });
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "https://evil.example.com/x" })).toThrow(
      "absolute URL not allowed"
    );
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "../../admin" })).toThrow("path traversal blocked");
    const injecting = new OrchidClient({
      baseUrl: "https://beyondcorp.googleapis.com",
      headers: { "X-Test": "a\r\nb" },
    });
    expect(injecting.call("GET", "/v1alpha/{name}", { pathParams: { name: "operations/1" } })).rejects.toThrow(
      "CRLF"
    );
  });
});

describe("MCP tools", () => {
  test("every tool exposes a strict schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_COUNT);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("handler forwards validated input to the API and returns text content", async () => {
    const baseUrl = startMock(() => Response.json({ appConnectors: [] }));
    const client = new OrchidClient({ baseUrl });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "beyondcorp.projects.locations.appConnectors.list");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ parent: "projects/p1/locations/us", query: { pageSize: 10 } });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toBe(JSON.stringify({ appConnectors: [] }));
    expect(recorded[0]?.path).toBe("/v1alpha/projects/p1/locations/us/appConnectors");
  });

  test("server rejects invalid input and unknown tools", async () => {
    const baseUrl = startMock(() => Response.json({}));
    const server = createMcpServer(new OrchidClient({ baseUrl }));
    const tool = server.tools[0];
    expect(tool).toBeDefined();
    const invalid = await tool?.handler({});
    expect(invalid?.isError).toBe(true);
    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBe(ENDPOINT_COUNT);
  });

  test("server surfaces API errors as error results", async () => {
    const baseUrl = startMock(() => Response.json({ error: "boom" }, { status: 500 }));
    const server = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const tool = server.tools.find((entry) => entry.method === "GET");
    expect(tool).toBeDefined();
    const params: Record<string, string> = {};
    for (const name of tool?.path.match(/\{([^}]+)\}/g) ?? []) {
      params[name.slice(1, -1)] = "projects/p/locations/l";
    }
    const result = await tool?.handler(params);
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("500");
  });
});
