import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer } from "../src/index";
import { ENDPOINT_TABLE } from "../src/endpoints/index";

interface Recorded {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string;
  readonly authorization: string;
  readonly contentType: string;
}

const seen: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      seen.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body: request.method === "GET" || request.method === "DELETE" ? "" : await request.text(),
        authorization: request.headers.get("authorization") ?? "",
        contentType: request.headers.get("content-type") ?? "",
      });
      if (url.pathname === "/v1/Channels/CHmissing") {
        return new Response(JSON.stringify({ message: "not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === "/v1/FlexFlows/FObroken") {
        return new Response("{not json", { status: 200, headers: { "content-type": "application/json" } });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ ok: true, method: request.method, path: url.pathname }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): OrchidClient {
  return new OrchidClient({
    baseUrl,
    username: "AC00000000000000000000000000000000",
    password: "test-token",
    maxRetries: 0,
    baseDelayMs: 1,
  });
}

describe("SDK endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every row of the endpoint table exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(ENDPOINT_TABLE.length);
    for (const [method, path, operationId] of ENDPOINT_TABLE) {
      expect(keys.has(`${method} ${path}`)).toBe(true);
      expect(SDK_ENDPOINTS.some((endpoint) => endpoint.operationId === operationId)).toBe(true);
    }
  });

  test("MCP_TOOLS exposes one strict Zod schema and handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_TABLE.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ bogus: true }).success).toBe(false);
    }
  });
});

describe("SDK requests", () => {
  test("GET list endpoint sends query parameters and basic auth", async () => {
    const result = await client().request("GET", "/v1/Channels", { query: { PageSize: 20, Page: 0 } });
    expect(result).toEqual({ ok: true, method: "GET", path: "/v1/Channels" });
    const last = seen[seen.length - 1];
    expect(last?.query).toBe("?PageSize=20&Page=0");
    expect(last?.authorization.startsWith("Basic ")).toBe(true);
  });

  test("path parameters are encoded and filled into the template", async () => {
    const sid = "CH0123456789abcdef0123456789abcdef";
    await client().request("GET", "/v1/Channels/{Sid}", { path: { Sid: sid } });
    const last = seen[seen.length - 1];
    expect(last?.path).toBe(`/v1/Channels/${sid}`);
  });

  test("POST bodies are sent form-encoded", async () => {
    await client().request("POST", "/v1/WebChannels", {
      body: { FlexFlowSid: "FO00000000000000000000000000000000", Identity: "user@example.com" },
    });
    const last = seen[seen.length - 1];
    expect(last?.contentType).toContain("application/x-www-form-urlencoded");
    expect(last?.body).toBe("FlexFlowSid=FO00000000000000000000000000000000&Identity=user%40example.com");
  });

  test("DELETE endpoints resolve to an empty 204 response", async () => {
    const result = await client().request("DELETE", "/v1/Channels/{Sid}", {
      path: { Sid: "CH0123456789abcdef0123456789abcdef" },
    });
    expect(result).toBeUndefined();
  });

  test("non-2xx responses throw ApiError with the status", async () => {
    const failure = client().request("GET", "/v1/Channels/{Sid}", { path: { Sid: "CHmissing" } });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(client().request("GET", "/v1/Channels/{Sid}", { path: { Sid: "CHmissing" } })).rejects.toMatchObject({
      status: 404,
    });
  });

  test("malformed JSON on a 2xx response throws ApiError", async () => {
    await expect(
      client().request("GET", "/v1/FlexFlows/{Sid}", { path: { Sid: "FObroken" } })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("missing path parameter is rejected before any request", async () => {
    await expect(client().request("GET", "/v1/Channels/{Sid}", { path: {} })).rejects.toThrow(
      "Missing path parameter: Sid"
    );
  });

  test("non-HTTP base URL protocols are rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://files.example" }).buildUrl("/v1/Channels")).toThrow(
      "Unsupported protocol: ftp:"
    );
  });

  test("CRLF in a header value is rejected", async () => {
    const injected = new OrchidClient({ baseUrl, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.request("GET", "/v1/Channels")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP tool handlers", () => {
  test("handler executes the underlying SDK call", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("fetch_channel", {
      path: { Sid: "CH0123456789abcdef0123456789abcdef" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("CH0123456789abcdef0123456789abcdef");
  });

  test("handler reports schema violations as tool errors", async () => {
    const tool = MCP_TOOLS[0];
    expect(tool).toBeDefined();
    const result = tool ? await tool.handler({ path: { Nope: 1 } }) : { isError: false };
    expect(result.isError).toBe(true);
  });

  test("handler surfaces API failures as tool errors", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("fetch_channel", { path: { Sid: "CHmissing" } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tool names are rejected", async () => {
    const result = await createMcpServer(client()).callTool("nope", {});
    expect(result.isError).toBe(true);
  });
});
