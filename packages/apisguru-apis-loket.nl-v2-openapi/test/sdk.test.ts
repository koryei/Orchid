// Regenerates the endpoint table from the specification before anything else
// is imported, so the SDK and MCP modules always load a table in sync with it.
import { SPEC_PATH, syncEndpointTable } from "./endpoint-sync.js";
import { describe, expect, test } from "bun:test";
import { DEFAULT_BASE_URL, LoketClient, SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS, callTool } from "../src/mcp.js";
import { readOperations } from "../tools/generate-endpoints.js";

const specOperations = readOperations(SPEC_PATH);

let server: ReturnType<typeof Bun.serve> | undefined;

function origin(): string {
  if (!server) {
    server = Bun.serve({
      port: 0,
      fetch(request) {
        const url = new URL(request.url);
        if (url.pathname.endsWith("/missing")) {
          return new Response(JSON.stringify({ message: "Not Found" }), { status: 404 });
        }
        if (url.pathname.endsWith("/flaky")) {
          return new Response(JSON.stringify({ message: "unavailable" }), { status: 503 });
        }
        if (url.pathname.endsWith("/broken")) {
          return new Response("{not-json", { status: 200 });
        }
        return new Response(
          JSON.stringify({
            method: request.method,
            path: url.pathname,
            search: url.search,
            accept: request.headers.get("accept"),
            authorization: request.headers.get("authorization"),
          }),
          { headers: { "Content-Type": "application/json" } }
        );
      },
    });
  }
  return `http://127.0.0.1:${server.port}`;
}

describe("endpoint table", () => {
  test("is regenerated from the OpenAPI specification", () => {
    const rendered = syncEndpointTable();
    expect(rendered.endpointCount).toBe(specOperations.length);
    expect(rendered.partCount).toBeGreaterThan(0);
  });

  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(specOperations.length);
    expect([...keys].sort()).toEqual(specOperations.map((o) => `${o.method} ${o.path}`).sort());
    expect(keys).toContain("GET /providers/employers");
    for (const endpoint of SDK_ENDPOINTS) expect(endpoint.operationId.length).toBeGreaterThan(0);
  });

  test("exposes one MCP tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });
});

describe("LoketClient", () => {
  test("sends a bearer token and query parameters over real HTTP", async () => {
    const client = new LoketClient({ baseUrl: origin(), token: "test-token" });
    const result = (await client.request("GET", "/providers", { query: { pageSize: 20 } })) as Record<string, unknown>;
    expect(result.method).toBe("GET");
    expect(result.path).toBe("/providers");
    expect(result.search).toBe("?pageSize=20");
    expect(result.authorization).toBe("Bearer test-token");
    expect(result.accept).toBe("application/json");
  });

  test("fills path parameters and sends JSON bodies", async () => {
    const client = new LoketClient({ baseUrl: origin() });
    const result = (await client.request("POST", "/providers/employers/{employerId}/employees", {
      pathParams: { employerId: "b14acd0d-75d7-4fc8-8b22-4a3924585cab" },
      body: { firstName: "Susan" },
    })) as Record<string, unknown>;
    expect(result.method).toBe("POST");
    expect(result.path).toBe("/providers/employers/b14acd0d-75d7-4fc8-8b22-4a3924585cab/employees");
  });

  test("rejects missing path parameters and non-http base URLs", async () => {
    const client = new LoketClient({ baseUrl: origin() });
    await expect(client.request("GET", "/providers/{providerId}")).rejects.toThrow(/Missing path parameter/);
    const bad = new LoketClient({ baseUrl: "file:///etc/passwd" });
    await expect(bad.request("GET", "/providers")).rejects.toThrow(/Unsupported protocol/);
  });

  test("reports HTTP errors with the response status", async () => {
    const client = new LoketClient({ baseUrl: origin(), maxRetries: 0 });
    await expect(client.request("GET", "/missing")).rejects.toMatchObject({ status: 404 });
  });

  test("retries 503 responses and then gives up", async () => {
    const client = new LoketClient({ baseUrl: origin(), maxRetries: 1, baseDelayMs: 1 });
    await expect(client.request("GET", "/flaky")).rejects.toMatchObject({ status: 503 });
  });

  test("rejects malformed JSON on a successful response", async () => {
    const client = new LoketClient({ baseUrl: origin(), maxRetries: 0 });
    await expect(client.request("GET", "/broken")).rejects.toThrow(/Malformed JSON response/);
  });

  test("blocks header values containing CRLF sequences", async () => {
    const client = new LoketClient({ baseUrl: origin(), headers: { "X-Test": "bad\r\nInjected: 1" } });
    await expect(client.request("GET", "/providers")).rejects.toThrow(/CRLF/);
  });

  test("uses the documented default base URL", () => {
    expect(DEFAULT_BASE_URL).toBe("https://api.loket.nl/v2");
  });
});

describe("MCP tools", () => {
  test("runs a tool handler against the server", async () => {
    const client = new LoketClient({ baseUrl: origin() });
    const tool = MCP_TOOLS.find((t) => t.path === "/providers" && t.method === "GET");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = (await callTool(tool.name, { query: { pageNumber: 2 } }, client)) as Record<string, unknown>;
    expect(result.path).toBe("/providers");
    expect(result.search).toBe("?pageNumber=2");
  });

  test("forwards path parameters from the tool input", async () => {
    const client = new LoketClient({ baseUrl: origin() });
    const tool = MCP_TOOLS.find((t) => t.path === "/providers/employers/{employerId}/employees" && t.method === "GET");
    expect(tool).toBeDefined();
    if (!tool) return;
    const result = (await callTool(tool.name, { employerId: "abc-123" }, client)) as Record<string, unknown>;
    expect(result.path).toBe("/providers/employers/abc-123/employees");
  });

  test("rejects inputs that violate the strict schema", async () => {
    const client = new LoketClient({ baseUrl: origin() });
    const tool = MCP_TOOLS.find((t) => t.path.includes("{employerId}"));
    expect(tool).toBeDefined();
    if (!tool) return;
    await expect(callTool(tool.name, {}, client)).rejects.toThrow(/Invalid input/);
    await expect(callTool("unknown_tool", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
