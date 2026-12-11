import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  auth: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body: "",
        auth: request.headers.get("authorization") ?? "",
      });
      if (url.pathname === "/api/v1/Locations") {
        return Response.json({ current: 1502, available: [1502, 1507] });
      }
      if (url.pathname === "/api/v1/Environments" && request.method === "POST") {
        return Response.json({ id: "env-1", state: "Created" }, { status: 201 });
      }
      if (url.pathname === "/health") {
        return new Response("ok", { status: 200 });
      }
      if (url.pathname === "/retry") {
        return new Response("busy", { status: 503, headers: { "Retry-After": "0" } });
      }
      if (url.pathname === "/broken") {
        return new Response("not json", { status: 400 });
      }
      if (url.pathname.startsWith("/api/v1/Environments/")) {
        return Response.json({ id: url.pathname.split("/")[4] ?? "", friendlyName: "sandbox" });
      }
      return new Response("missing", { status: 404 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("OrchidClient", () => {
  test("GET /api/v1/Locations returns parsed JSON", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.call<{ current: number }>("GET", "/api/v1/Locations");
    expect(result.current).toBe(1502);
    expect(recorded.at(-1)?.method).toBe("GET");
  });

  test("POST /api/v1/Environments sends a JSON body and query", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.call<{ id: string }>("POST", "/api/v1/Environments", {
      query: { access: true },
      body: { friendlyName: "sandbox", type: "codespace" },
    });
    expect(result.id).toBe("env-1");
    const last = recorded.at(-1);
    expect(last?.query).toBe("?access=true");
    expect(last?.method).toBe("POST");
  });

  test("path parameters are substituted and encoded", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.call<{ id: string }>(
      "GET",
      "/api/v1/Environments/{environmentId}",
      { pathParams: { environmentId: "abc 123" } }
    );
    expect(result.id).toBe("abc%20123");
    expect(recorded.at(-1)?.path).toBe("/api/v1/Environments/abc%20123");
  });

  test("path parameters reject traversal and missing values", async () => {
    const client = new OrchidClient({ baseUrl });
    await expect(
      client.call("GET", "/api/v1/Environments/{environmentId}", { pathParams: { environmentId: "../evil" } })
    ).rejects.toThrow("Invalid path parameter");
    await expect(client.call("GET", "/api/v1/Environments/{environmentId}")).rejects.toThrow(
      "Missing path parameter"
    );
  });

  test("non-retryable errors raise ApiError with the status", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const failure = client.call("GET", "/broken");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(client.call("GET", "/broken")).rejects.toMatchObject({ status: 400 });
  });

  test("retryable responses are retried then surfaced", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.call("GET", "/retry")).rejects.toMatchObject({ status: 503 });
    expect(recorded.filter((entry) => entry.path === "/retry").length).toBeGreaterThanOrEqual(3);
  });

  test("custom headers are forwarded on every request", async () => {
    const client = new OrchidClient({ baseUrl, headers: { Authorization: "Bearer token" } });
    await client.call("GET", "/health");
    expect(recorded.at(-1)?.auth).toBe("Bearer token");
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS covers every SDK endpoint with a strict schema", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("tool schema requires declared path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/api/v1/Environments/{environmentId}" && entry.method === "GET");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({});
    expect(parsed?.success).toBe(false);
  });

  test("tool handler executes the request through the client", async () => {
    const client = new OrchidClient({ baseUrl });
    const mcp = createMcpServer(client);
    const tool = mcp.tools.find((entry) => entry.path === "/api/v1/Locations");
    expect(tool).toBeDefined();
    const result = await mcp.callTool(tool?.name ?? "", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("1502");
  });

  test("tool handler reports invalid input as an error result", async () => {
    const client = new OrchidClient({ baseUrl });
    const mcp = createMcpServer(client);
    const tool = mcp.tools.find((entry) => entry.path === "/api/v1/Environments/{environmentId}" && entry.method === "GET");
    const result = await mcp.callTool(tool?.name ?? "", { environmentId: "" });
    expect(result.isError).toBe(true);
  });

  test("unknown tool names return an error result", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
