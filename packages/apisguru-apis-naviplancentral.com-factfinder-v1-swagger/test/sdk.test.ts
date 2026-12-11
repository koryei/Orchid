import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, fillPath } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames, schemaForRow } from "../src/mcp";
import { ENDPOINT_TABLE } from "../src/endpoints/index";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  body: string;
  contentType: string | null;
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
        pathname: url.pathname,
        search: url.search,
        body,
        contentType: request.headers.get("content-type"),
      });

      if (url.pathname === "/api/boom") {
        return new Response("server exploded", { status: 404 });
      }
      if (url.pathname === "/api/flaky") {
        flakyHits += 1;
        if (flakyHits < 3) {
          return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
        }
        return Response.json({ ok: true, hits: flakyHits });
      }
      if (url.pathname === "/api/badjson") {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.pathname === "/api/empty") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/api/ServiceInformation") {
        return Response.json({ name: "FactFinder", schemaVersion: 1, serviceVersion: "v1", status: "ok" });
      }
      if (url.pathname.startsWith("/api/Accounts/") && url.pathname.endsWith("/Holdings")) {
        return Response.json({ holdings: [{ accountHoldingId: 7, accountId: 42, description: "Cash" }] });
      }
      if (request.method === "POST") {
        return Response.json({ created: true, echo: JSON.parse(body || "{}") }, { status: 201 });
      }
      return Response.json({ accounts: [{ accountId: 1, description: "Savings" }] });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function lastRecorded(): Recorded {
  const entry = recorded[recorded.length - 1];
  if (!entry) {
    throw new Error("no request recorded");
  }
  return entry;
}

describe("SDK", () => {
  it("declares 100% of the OpenAPI operations as SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBe(151);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /api/ServiceInformation")).toBe(true);
    expect(keys.has("PUT /api/FactFinders/{id}/Populate")).toBe(true);
    expect(keys.has("DELETE /api/Accounts/{accountId}/SavingsStrategies/{id}")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  it("performs a GET request against a real HTTP server", async () => {
    const client = createClient({ baseUrl });
    const info = await client.call<{ name: string; status: string }>("GET", "/api/ServiceInformation");
    expect(info.name).toBe("FactFinder");
    expect(info.status).toBe("ok");
    expect(lastRecorded().method).toBe("GET");
    expect(lastRecorded().pathname).toBe("/api/ServiceInformation");
  });

  it("substitutes path parameters and serialises query strings", async () => {
    const client = new OrchidClient({ baseUrl });
    const holdings = await client.call<{ holdings: { accountHoldingId: number }[] }>(
      "GET",
      "/api/Accounts/{accountId}/Holdings",
      { pathParams: { accountId: 42 }, query: { externalSourceId: "abc", skip: undefined } }
    );
    expect(holdings.holdings[0]?.accountHoldingId).toBe(7);
    const request = lastRecorded();
    expect(request.pathname).toBe("/api/Accounts/42/Holdings");
    expect(request.search).toBe("?externalSourceId=abc");
  });

  it("sends a JSON body with content-type for POST", async () => {
    const client = new OrchidClient({ baseUrl });
    const created = await client.call<{ created: boolean; echo: { description: string } }>(
      "POST",
      "/api/Accounts",
      { body: { description: "Brokerage", factFinderId: 9 } }
    );
    expect(created.created).toBe(true);
    expect(created.echo.description).toBe("Brokerage");
    const request = lastRecorded();
    expect(request.method).toBe("POST");
    expect(request.contentType).toBe("application/json");
    expect(JSON.parse(request.body)).toEqual({ description: "Brokerage", factFinderId: 9 });
  });

  it("retries 503 responses until the server recovers", async () => {
    flakyHits = 0;
    const client = new OrchidClient({ baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean; hits: number }>("GET", "/api/flaky");
    expect(result.ok).toBe(true);
    expect(result.hits).toBe(3);
    expect(flakyHits).toBe(3);
  });

  it("throws ApiError with the status for a 404", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.call("GET", "/api/boom")).rejects.toBeInstanceOf(ApiError);
    try {
      await client.call("GET", "/api/boom");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(404);
        expect(error.body).toBe("server exploded");
      }
    }
  });

  it("rejects malformed JSON and handles empty 204 bodies", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.call("GET", "/api/badjson")).rejects.toBeInstanceOf(ApiError);
    await expect(client.call("GET", "/api/empty")).resolves.toBeUndefined();
  });

  it("rejects missing or hostile path parameters", () => {
    expect(() => fillPath("/api/Accounts/{id}", {})).toThrow(/Missing path parameter/);
    expect(() => fillPath("/api/Accounts/{id}", { id: "../etc/passwd" })).toThrow(/Invalid path parameter/);
    expect(fillPath("/api/Accounts/{id}", { id: 12 })).toBe("/api/Accounts/12");
  });
});

describe("MCP", () => {
  it("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({}).success).toBe(pathParamNames(tool.path).length === 0);
    }
  });

  it("generates path-parameter schemas from the path template", () => {
    expect(pathParamNames("/api/Accounts/{accountId}/Holdings/{id}")).toEqual(["accountId", "id"]);
    const row = ENDPOINT_TABLE.find((entry) => entry[1] === "/api/Accounts/{accountId}/Holdings/{id}");
    if (!row) {
      throw new Error("row not found");
    }
    const schema = schemaForRow(row);
    expect(schema.safeParse({ accountId: 1, id: 2 }).success).toBe(true);
    expect(schema.safeParse({ accountId: 1 }).success).toBe(false);
    expect(schema.safeParse({ accountId: 1, id: 2, extra: true }).success).toBe(false);
  });

  it("executes a tool handler against the mock server", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const serviceInfoTool = tools.find((tool) => tool.path === "/api/ServiceInformation");
    if (!serviceInfoTool) {
      throw new Error("ServiceInformation tool missing");
    }
    const result = await mcp.callTool(serviceInfoTool.name, {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("FactFinder");
  });

  it("returns isError for invalid input and unknown tools", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const accountsTool = MCP_TOOLS.find((tool) => tool.path === "/api/Accounts/{id}" && tool.method === "GET");
    if (!accountsTool) {
      throw new Error("Accounts by id tool missing");
    }
    const invalid = await accountsTool.handler({});
    expect(invalid.isError).toBe(true);
    const unknown = await mcp.callTool("nope_tool", {});
    expect(unknown.isError).toBe(true);
    expect(mcp.listTools().length).toBe(MCP_TOOLS.length);
  });
});
