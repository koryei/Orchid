import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer } from "../src/mcp";

const OPERATION_COUNT = 76;

interface Hit {
  method: string;
  pathname: string;
  search: string;
  headers: Headers;
  body: string;
}

const hits: Hit[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let calls = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      calls += 1;
      hits.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        headers: request.headers,
        body: await request.text(),
      });
      if (url.pathname === "/retry-then-ok" && calls < 3) {
        return new Response(JSON.stringify({ message: "slow down" }), {
          status: 429,
          headers: { "Retry-After": "0", "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/always-down") {
        return new Response(JSON.stringify({ message: "down" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/forbidden") {
        return new Response(JSON.stringify({ message: "bad token" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/broken-json") {
        return new Response("{not-json", { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, search: url.search }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function reset(): void {
  hits.length = 0;
  calls = 0;
}

describe("SDK endpoint manifest", () => {
  test("covers every operation with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_COUNT);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(OPERATION_COUNT);
    expect(SDK_ENDPOINTS.some((entry) => entry.method === "DELETE")).toBe(true);
    expect(SDK_ENDPOINTS.some((entry) => entry.method === "PUT")).toBe(true);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("GET fills path parameters and forwards query parameters", async () => {
    reset();
    const client = new OrchidClient({ baseUrl });
    const data = await client.call<{ path: string }>("getSnapshotsUsingGET", {
      pathParams: { apiKey: "key-1", page: 2 },
      query: { pageSize: 20 },
    });
    expect(data.path).toBe("/restv2/game/key-1/admin/snapshots/page/2");
    const hit = hits[0];
    expect(hit?.method).toBe("GET");
    expect(hit?.search).toBe("?pageSize=20");
    expect(hit?.headers.get("Accept")).toBe("application/json;charset=UTF-8");
  });

  test("POST sends a JSON body and auth headers", async () => {
    reset();
    const client = createClient({ baseUrl, accessToken: "token-1", jwt: "jwt-1" });
    await client.call("createSnapshotsUsingPOST", {
      pathParams: { apiKey: "key-2" },
      body: { description: "snapshot" },
    });
    const hit = hits[0];
    expect(hit?.method).toBe("POST");
    expect(hit?.pathname).toBe("/restv2/game/key-2/admin/snapshots");
    expect(hit?.headers.get("accessToken")).toBe("token-1");
    expect(hit?.headers.get("jwt")).toBe("jwt-1");
    expect(hit?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(hit?.body ?? "{}")).toEqual({ description: "snapshot" });
  });

  test("DELETE encodes path parameters", async () => {
    reset();
    const client = new OrchidClient({ baseUrl });
    await client.call("deleteTestHarnessScenarioUsingDELETE", {
      pathParams: { apiKey: "a b", scenarioName: "my scenario" },
    });
    expect(hits[0]?.method).toBe("DELETE");
    expect(hits[0]?.pathname).toBe("/restv2/game/a%20b/admin/testHarness/scenarios/my%20scenario");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 3 });
    await client.callEndpoint("GET", "/retry-then-ok");
    expect(hits).toHaveLength(3);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.callEndpoint("GET", "/always-down").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(hits).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    await expect(client.callEndpoint("GET", "/forbidden")).rejects.toThrow("HTTP 401");
    expect(hits).toHaveLength(1);
    const strict = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(strict.callEndpoint("GET", "/broken-json")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrchidClient({ baseUrl, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.callEndpoint("GET", "/x")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(OPERATION_COUNT);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("generates a required schema field for every path parameter", () => {
    const row = { method: "GET", path: "/a/{one}/b/{two}", operationId: "example" };
    const schema = buildInputSchema(row);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ one: "x", two: "y" }).success).toBe(true);
  });

  test("handler executes the SDK call against the mock server", async () => {
    reset();
    const mcpServer = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await mcpServer.callTool("listUsingGET", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      ok: true,
      path: "/restv2/games",
      search: "",
    });
    expect(hits[0]?.pathname).toBe("/restv2/games");
  });

  test("handler reports validation and HTTP failures as tool errors", async () => {
    reset();
    const mcpServer = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await mcpServer.callTool("getSnapshotUsingGET", { apiKey: "k" });
    expect(invalid.isError).toBe(true);
    const unknown = await mcpServer.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    const ok = await mcpServer.callTool("listUsingGET", { query: { page: 1 } });
    expect(ok.isError).toBeUndefined();
    expect(mcpServer.listTools()).toHaveLength(OPERATION_COUNT);
  });
});
