import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, toToolName } from "../src/mcp";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  responder: (request: RecordedRequest, callIndex: number) => Response
): { fetch: FetchLike; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const fetch: FetchLike = async (input, init) => {
    const request: RecordedRequest = {
      url: input instanceof Request ? input.url : String(input),
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    requests.push(request);
    return responder(request, requests.length - 1);
  };
  return { fetch, requests };
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI paths and methods", () => {
    const specUrl = new URL(
      "../../../specs/valid/apisguru-apis-meraki.com-0.0.0-streaming-openapi.json",
      import.meta.url
    );
    const spec = JSON.parse(fs.readFileSync(specUrl, "utf8")) as {
      paths: Record<string, Record<string, unknown>>;
    };
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [path, operations] of Object.entries(spec.paths)) {
      for (const method of methods) {
        if (operations[method]) {
          expected.push(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(expected.length).toBeGreaterThan(0);
    expect(actual.length).toBe(expected.length);
    expect([...actual].sort()).toEqual([...expected].sort());
  });

  test("declares unique operation ids", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("OrchidClient", () => {
  test("expands path parameters and serializes query parameters", async () => {
    const { fetch, requests } = mockFetch(() => jsonResponse({ id: "N_1" }));
    const client = new OrchidClient({ apiKey: "secret-key", fetch });
    const network = await client.call<{ id: string }>("GET", "/networks/{networkId}", {
      path: { networkId: "N_1" },
      query: { t0: "0", timespan: 3600, band: "5", ignored: undefined },
    });
    expect(network.id).toBe("N_1");
    expect(requests).toHaveLength(1);
    const sent = requests[0];
    expect(sent?.method).toBe("GET");
    expect(sent?.url).toBe("https://api.meraki.com/api/v0/networks/N_1?t0=0&timespan=3600&band=5");
    expect(sent?.headers.get("X-Cisco-Meraki-API-Key")).toBe("secret-key");
    expect(sent?.headers.get("Accept")).toBe("application/json");
  });

  test("sends JSON bodies for write operations", async () => {
    const { fetch, requests } = mockFetch(() => jsonResponse({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.call("PUT", "/networks/{networkId}", {
      path: { networkId: "N_2" },
      body: { name: "Main Office" },
    });
    const sent = requests[0];
    expect(sent?.method).toBe("PUT");
    expect(sent?.headers.get("Content-Type")).toBe("application/json");
    expect(sent?.body).toBe(JSON.stringify({ name: "Main Office" }));
  });

  test("retries 429 responses honoring Retry-After", async () => {
    const { fetch, requests } = mockFetch((_request, index) =>
      index === 0
        ? jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" })
        : jsonResponse({ organizations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<{ organizations: unknown[] }>("GET", "/organizations");
    expect(result.organizations).toEqual([]);
    expect(requests).toHaveLength(2);
  });

  test("throws ApiError for non-retryable failures", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ errors: ["not found"] }, 404));
    const client = new OrchidClient({ fetch });
    let caught: unknown = null;
    try {
      await client.call("GET", "/networks/{networkId}", { path: { networkId: "missing" } });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    let caught: unknown = null;
    try {
      await client.call("GET", "/organizations");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("CRLF");
  });

  test("expandPath encodes values and rejects missing parameters", () => {
    expect(expandPath("/networks/{networkId}/ssids/{number}", { networkId: "N 1", number: 0 })).toBe(
      "/networks/N%201/ssids/0"
    );
    expect(() => expandPath("/networks/{networkId}", {})).toThrow("Missing path parameter: networkId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("tool handler executes the bound SDK operation", async () => {
    const { fetch, requests } = mockFetch(() => jsonResponse([{ id: "2930418" }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool(toToolName("getOrganizations"), {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([{ id: "2930418" }]));
    expect(requests[0]?.url).toBe("https://api.meraki.com/api/v0/organizations");
  });

  test("tool handler validates input and reports schema errors", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool(toToolName("getNetwork"), {});
    expect(result.isError).toBe(true);
    const networkTool = MCP_TOOLS.find((tool) => tool.operationId === "getNetwork");
    expect(networkTool?.inputSchema.safeParse({ networkId: "N_1" }).success).toBe(true);
    expect(networkTool?.inputSchema.safeParse({ networkId: "N_1", extra: true }).success).toBe(false);
  });

  test("tool handler surfaces API errors", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ errors: ["unauthorized"] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool(toToolName("getOrganizations"), {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("401");
  });

  test("unknown tool names return an error result", async () => {
    const server = createMcpServer(new OrchidClient({}));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
