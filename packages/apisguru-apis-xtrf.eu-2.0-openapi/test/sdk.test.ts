import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, ENDPOINT_TABLE, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools, pathParamNames } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  search: string;
  token: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let flakyHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        token: request.headers.get("X-AUTH-ACCESS-TOKEN"),
        body,
      });
      if (url.pathname === "/home-api/flaky") {
        flakyHits += 1;
        if (flakyHits < 2) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "0" },
          });
        }
        return Response.json({ recovered: true });
      }
      if (url.pathname.endsWith("/boom")) {
        return new Response(JSON.stringify({ message: "down" }), { status: 503 });
      }
      if (url.pathname === "/home-api/no-content") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/home-api/plain") {
        return new Response("ok-text", { status: 200, headers: { "Content-Type": "text/plain" } });
      }
      return Response.json({ path: url.pathname, search: url.search, method: request.method, body });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/home-api`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(200);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys.has("GET /accounting/customers/invoices")).toBe(true);
    expect(keys.has("PUT /v2/quotes/{quoteId}/volume")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("substitutes path parameters, appends query params and sends the access token", async () => {
    const client = new OrchidClient({ baseUrl, accessToken: "secret-token" });
    const result = await client.call("getById", {
      pathParams: { invoiceId: 42 },
      query: { embed: "tasks", updatedSince: 7 },
    });
    expect(result).toEqual({
      path: "/home-api/accounting/customers/invoices/42",
      search: "?embed=tasks&updatedSince=7",
      method: "GET",
      body: "",
    });
    const last = recorded[recorded.length - 1];
    expect(last?.token).toBe("secret-token");
    expect(last?.method).toBe("GET");
  });

  test("encodes path parameters and rejects missing ones", async () => {
    const client = createClient({ baseUrl });
    await client.call("getByTypeAndId", { pathParams: { type: "country", id: 3 } });
    expect(recorded[recorded.length - 1]?.path).toBe("/home-api/dictionaries/country/3");
    await expect(client.call("getByTypeAndId", { pathParams: { type: "country" } })).rejects.toThrow(
      "Missing path parameter: id"
    );
  });

  test("serializes a JSON body for POST and PUT operations", async () => {
    const client = new OrchidClient({ baseUrl });
    const created = await client.call("create_3", { body: { name: "Acme", fullName: "Acme Ltd" } });
    expect(created).toEqual({
      path: "/home-api/customers",
      search: "",
      method: "POST",
      body: JSON.stringify({ name: "Acme", fullName: "Acme Ltd" }),
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ name: "Acme", fullName: "Acme Ltd" });
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.request("GET", "/flaky");
    expect(result).toEqual({ recovered: true });
  });

  test("surfaces ApiError with status and body once retries are exhausted", async () => {
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.request("GET", "/boom").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
  });

  test("handles 204 empty bodies and non-JSON payloads", async () => {
    const client = new OrchidClient({ baseUrl });
    await expect(client.request("DELETE", "/no-content")).resolves.toBeUndefined();
    await expect(client.request("GET", "/plain")).resolves.toBe("ok-text");
  });

  test("rejects unsupported protocols and unknown operation ids", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/customers")).toThrow("Unsupported protocol");
    await expect(new OrchidClient({ baseUrl }).call("nope_nope")).rejects.toThrow("Unknown operationId");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per operation with a real handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("generates path parameter schemas from the row path", () => {
    expect(pathParamNames("/v2/projects/{projectId}/finance/payables/{payableId}")).toEqual([
      "projectId",
      "payableId",
    ]);
    const schema = buildInputSchema("/v2/projects/{projectId}");
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ projectId: "p-1", query: { embed: "jobs" } }).success).toBe(true);
    expect(schema.safeParse({ projectId: "" }).success).toBe(false);
  });

  test("tool handler executes the SDK call against the mock server", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.operationId === "getById_2");
    if (!tool) {
      throw new Error("getById_2 tool missing");
    }
    const result = await tool.handler({ customerId: 9, query: { embed: "persons" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("/home-api/customers/9");
  });

  test("server reports validation and HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await mcp.callTool("getById_2", {});
    expect(invalid.isError).toBe(true);
    const jobTool = mcp.tools.find((entry) => entry.operationId === "getFileById_1");
    if (!jobTool) {
      throw new Error("getFileById_1 tool missing");
    }
    const failure = await jobTool.handler({ jobId: "boom" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("503:")).toBe(true);
    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
