import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const PARENT = "projects/123";

function mockFetch(body: unknown, status = 200): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(new URL(input instanceof Request ? input.url : String(input)));
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, urls };
}

describe("route table coverage", () => {
  test("every endpoint row has exactly one MCP tool with a strict schema", () => {
    const endpointKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys).toEqual(endpointKeys);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("optional query parameters are accepted and forwarded", async () => {
    const { fetch, urls } = mockFetch({ services: [] });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("projects_services_list", {
      parent: PARENT,
      pageSize: 2,
      pageToken: "cursor",
      fields: "services(name)",
      prettyPrint: true,
      quotaUser: "tester",
    });
    expect(result.isError).toBeUndefined();
    const url = urls[0];
    expect(url?.searchParams.get("pageSize")).toBe("2");
    expect(url?.searchParams.get("pageToken")).toBe("cursor");
    expect(url?.searchParams.get("fields")).toBe("services(name)");
    expect(url?.searchParams.get("prettyPrint")).toBe("true");
    expect(url?.searchParams.get("quotaUser")).toBe("tester");
  });

  test("an empty body field is rejected while a JSON object is accepted", async () => {
    const { fetch } = mockFetch({ token: "jwt" });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const empty = await server.callTool("projects_apps_exchange_debug_token", {
      app: PARENT,
      body: {},
    });
    expect(empty.isError).toBeUndefined();
    const missing = await server.callTool("projects_apps_exchange_debug_token", { app: PARENT });
    expect(missing.isError).toBe(true);
  });

  test("server errors surface as an MCP error result with the HTTP status", async () => {
    const { fetch } = mockFetch({ error: "boom" }, 500);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("projects_services_list", { parent: PARENT });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });
});
