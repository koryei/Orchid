import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer, fillPath } from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  authorization: string;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization") ?? "",
        body,
      });
      if (url.pathname === "/2.0/rate_limited") {
        return new Response(JSON.stringify({ type: "error", status: 429 }), {
          status: 429,
          headers: { "Retry-After": "0", "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/2.0/missing") {
        return new Response(JSON.stringify({ type: "error", status: 404 }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/2.0/broken") {
        return new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ id: "12345", type: "folder", path: url.pathname }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://localhost:${server.port}/2.0`;
});

afterAll(() => {
  server.stop(true);
});

describe("OrchidClient", () => {
  test("sends the bearer token and query parameters", async () => {
    const client = new OrchidClient({ baseUrl, accessToken: "test-token" });
    const result = await client.requestEndpoint<{ id: string }>("GET", "/folders/{folder_id}", {
      path: { folder_id: "42" },
      query: { limit: 10, fields: "name" },
    });
    expect(result.id).toBe("12345");
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/2.0/folders/42");
    expect(last?.query).toBe("?limit=10&fields=name");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("serialises a JSON body for POST operations", async () => {
    const client = new OrchidClient({ baseUrl });
    await client.requestEndpoint("POST", "/folders", { body: { name: "New Folder", parent: { id: "0" } } });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ name: "New Folder", parent: { id: "0" } });
  });

  test("raises ApiError for non-2xx responses", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.requestEndpoint("GET", "/missing")).rejects.toBeInstanceOf(ApiError);
  });

  test("retries 429 responses using Retry-After", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 1 });
    await expect(client.requestEndpoint("GET", "/rate_limited")).rejects.toBeInstanceOf(ApiError);
    const hits = recorded.filter((entry) => entry.path === "/2.0/rate_limited");
    expect(hits.length).toBe(2);
  });

  test("rejects path traversal and missing path parameters", () => {
    expect(() => fillPath("/folders/{folder_id}", { folder_id: "../admin" })).toThrow();
    expect(() => fillPath("/folders/{folder_id}", {})).toThrow();
    expect(fillPath("/folders/{folder_id}", { folder_id: "12345" })).toBe("/folders/12345");
  });

  test("keeps spec path variations out of the request URL", () => {
    const client = new OrchidClient({ baseUrl });
    const url = client.buildUrl("/shared_items", { fields: "id" });
    expect(url.pathname).toBe("/2.0/shared_items");
    expect(() => client.buildUrl("http://evil.example.com/steal")).toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("validates path parameters before calling the API", async () => {
    const client = new OrchidClient({ baseUrl });
    const server2 = createMcpServer(client);
    const result = await server2.callTool("GET /folders/{folder_id}", {});
    expect(result.isError).toBe(true);
  });

  test("executes a tool handler against the mock API", async () => {
    const client = new OrchidClient({ baseUrl, accessToken: "mcp-token" });
    const server2 = createMcpServer(client);
    const tool = server2.tools.find((entry) => entry.path === "/users/me");
    expect(tool?.method).toBe("GET");
    const result = await tool?.handler({});
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("12345");
  });

  test("reports unknown tools as errors", async () => {
    const server2 = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await server2.callTool("GET /does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
