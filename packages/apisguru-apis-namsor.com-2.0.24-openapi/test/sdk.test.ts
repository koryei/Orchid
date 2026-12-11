import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, NamsorClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, type McpTool } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  apiKey: string | null;
  contentType: string | null;
  body: string;
}

const calls: Recorded[] = [];
let baseUrl = "";
let server: ReturnType<typeof Bun.serve> | undefined;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "POST" ? await request.text() : "";
      calls.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        apiKey: request.headers.get("x-api-key"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.endsWith("/apiKeyInfo")) {
        return Response.json({ apiKey: "test-key", admin: false, learnable: true });
      }
      if (url.pathname.endsWith("/softwareVersion")) {
        return Response.json({ softwareNameAndVersion: "NamSorAPI v2.0.24" });
      }
      if (url.pathname.includes("/gender/")) {
        return Response.json({ firstName: "John", likelyGender: "male", genderScale: 0.99 });
      }
      if (url.pathname.endsWith("/regions")) {
        return Response.json({ countriesAndRegions: [{ countryISO2: "US", region: "Americas" }] });
      }
      if (url.pathname.endsWith("/genderBatch")) {
        return Response.json({ personalNames: [{ name: "John Smith", likelyGender: "male" }] });
      }
      if (url.pathname.endsWith("/apiStatus")) {
        return new Response("upstream unavailable", {
          status: 503,
          headers: { "Retry-After": "0" },
        });
      }
      if (url.pathname.includes("/religionFull/")) {
        return Response.json({ message: "Email not verified" }, { status: 403 });
      }
      return Response.json({ echo: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/NamSorAPIv2`;
});

afterAll(() => {
  server?.stop(true);
});

function client(options: Partial<{ maxRetries: number; baseDelayMs: number }> = {}): NamsorClient {
  return new NamsorClient({
    baseUrl,
    apiKey: "test-key",
    maxRetries: options.maxRetries ?? 0,
    baseDelayMs: options.baseDelayMs ?? 1,
  });
}

function toolFor(operationId: string, tools: readonly McpTool[]): McpTool {
  const tool = tools.find((entry) => entry.operationId === operationId);
  if (!tool) {
    throw new Error(`tool ${operationId} missing`);
  }
  return tool;
}

describe("SDK endpoint manifest", () => {
  test("covers all 88 operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(88);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(88);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(88);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/api2/json/"))).toBe(true);
  });
});

describe("NamsorClient", () => {
  test("GET with path parameters hits the real mock server", async () => {
    calls.length = 0;
    const result = await client().call<{ firstName: string; likelyGender: string }>(
      "GET",
      "/api2/json/gender/{firstName}/{lastName}",
      { path: { firstName: "John", lastName: "Smith" } }
    );
    expect(result.likelyGender).toBe("male");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.path).toBe("/NamSorAPIv2/api2/json/gender/John/Smith");
    expect(calls[0]?.apiKey).toBe("test-key");
  });

  test("query parameters are appended and empty values dropped", async () => {
    calls.length = 0;
    await client().call("GET", "/api2/json/regions", {
      query: { limit: 5, skip: "", none: undefined },
    });
    expect(calls[0]?.search).toBe("?limit=5");
    expect(calls[0]?.path).toBe("/NamSorAPIv2/api2/json/regions");
  });

  test("POST sends a JSON body with the right content type", async () => {
    calls.length = 0;
    const payload = { personalNames: [{ firstName: "John", lastName: "Smith" }] };
    const result = await client().call<{ personalNames: unknown[] }>(
      "POST",
      "/api2/json/genderBatch",
      { body: payload }
    );
    expect(result.personalNames).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.contentType).toContain("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("retries a 503 with Retry-After and then fails with ApiError", async () => {
    calls.length = 0;
    const error = await client({ maxRetries: 1 })
      .call("GET", "/api2/json/apiStatus")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("surfaces non-retryable 403 as ApiError without retrying", async () => {
    calls.length = 0;
    const error = await client({ maxRetries: 3 })
      .call(
        "GET",
        "/api2/json/religionFull/{countryIso2}/{subDivisionIso31662}/{personalNameFull}",
        { path: { countryIso2: "IN", subDivisionIso31662: "IN-MH", personalNameFull: "Amit Kumar" } }
      )
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects unknown endpoints, missing parameters and unsafe path values", async () => {
    const c = client();
    await expect(c.call("GET", "/api2/json/nope")).rejects.toThrow("Unknown endpoint");
    await expect(c.call("GET", "/api2/json/gender/{firstName}/{lastName}")).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(
      c.call("GET", "/api2/json/parseName/{nameFull}", { path: { nameFull: "../../etc/passwd" } })
    ).rejects.toThrow("Unsafe path parameter");
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const injected = createClient({ baseUrl, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(injected.call("GET", "/api2/json/regions")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() =>
      createClient({ baseUrl: "ftp://example.test" }).buildUrl("/api2/json/regions")
    ).toThrow("Unsupported protocol");
    expect(createClient({ baseUrl }).buildUrl("/api2/json/regions").origin).toBe(
      new URL(baseUrl).origin
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per operation with a real Zod schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("path parameters become required schema fields", () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.path === "/api2/json/diaspora/{countryIso2}/{firstName}/{lastName}"
    );
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(
      schema?.safeParse({ countryIso2: "US", firstName: "John", lastName: "Smith" }).success
    ).toBe(true);
    expect(schema?.safeParse({ countryIso2: "US", firstName: "John" }).success).toBe(false);
    expect(
      schema?.safeParse({ countryIso2: "U$", firstName: "John", lastName: "Smith" }).success
    ).toBe(false);
    const post = MCP_TOOLS.find((entry) => entry.method === "POST");
    expect(post?.inputSchema.safeParse({}).success).toBe(false);
    expect(post?.inputSchema.safeParse({ body: { personalNames: [] } }).success).toBe(true);
  });

  test("handlers execute against the mock server and report HTTP errors", async () => {
    calls.length = 0;
    const tools = createMcpTools(client());
    const mcp = createMcpServer(client());

    const ok = await toolFor("apiKeyInfo", tools).handler({});
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({
      apiKey: "test-key",
      admin: false,
      learnable: true,
    });
    expect(calls[0]?.path).toBe("/NamSorAPIv2/api2/json/apiKeyInfo");

    const failure = await toolFor("apiStatus", tools).handler({});
    expect(failure.isError).toBe(true);

    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(mcp.name).toBe("apisguru-apis-namsor.com-2.0.24-openapi");
  });

  test("invalid tool input is rejected before any HTTP call", async () => {
    calls.length = 0;
    const tools = createMcpTools(client());
    const result = await toolFor("gender", tools).handler({ firstName: "John" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
