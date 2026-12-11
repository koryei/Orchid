import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, paramsFor } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { ENDPOINTS } from "../src/endpoints/index";

interface Recorded {
  method: string;
  url: string;
  authorization: string | null;
  contentType: string | null;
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
      recorded.push({
        method: request.method,
        url: url.pathname + url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body: await request.text(),
      });

      if (url.pathname === "/v2/flaky/instances") {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response(JSON.stringify({ error: { message: "rate limited" } }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return Response.json({ instances: [], nextPageToken: "" });
      }
      if (url.pathname.startsWith("/v2/missing/")) {
        return new Response(JSON.stringify({ error: { code: 404, message: "not found" } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/v2/broken/volumes") {
        return new Response("{this is not json", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return Response.json({ ok: true, path: url.pathname, method: request.method });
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
    accessToken: "test-token",
    apiKey: "test-key",
    maxRetries: 2,
    baseDelayMs: 1,
  });
}

describe("endpoint table", () => {
  test("covers every operation exactly once", () => {
    const keys = ENDPOINTS.map((row) => `${row.method} ${row.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    expect(MCP_TOOLS.length).toBe(ENDPOINTS.length);
  });

  test("MCP tool names are unique and schemas are strict Zod objects", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({});
      expect(typeof parsed.success).toBe("boolean");
      const withExtra = tool.inputSchema.safeParse({ unexpectedField: 1 });
      expect(withExtra.success).toBe(false);
    }
  });
});

describe("SDK over a local mock server", () => {
  test("GET a listed collection with query parameters", async () => {
    const data = await client().call<{ ok: boolean }>("GET", "/v2/{parent}/volumes", {
      pathParams: { parent: "projects/p/locations/l" },
      query: { pageSize: 5, filter: "state=READY" },
    });
    expect(data.ok).toBe(true);
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.url).toContain("/v2/projects/p/locations/l/volumes");
    expect(last?.url).toContain("pageSize=5");
    expect(last?.url).toContain("key=test-key");
    expect(last?.authorization).toBe("Bearer test-token");
  });

  test("POST sends a JSON body and content type", async () => {
    await client().call("POST", "/v2/{parent}/nfsShares", {
      pathParams: { parent: "projects/p/locations/l" },
      body: { requestedSizeGib: "1024" },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.contentType).toBe("application/json");
    expect(last?.body).toBe(JSON.stringify({ requestedSizeGib: "1024" }));
  });

  test("path parameters keep resource slashes and encode spaces", async () => {
    await client().call("GET", "/v2/{name}", {
      pathParams: { name: "projects/p/locations/l/volumes/a b" },
    });
    const last = recorded[recorded.length - 1];
    expect(last?.url).toContain("/v2/projects/p/locations/l/volumes/a%20b");
  });

  test("retries a 429 response and then succeeds", async () => {
    flakyHits = 0;
    const data = await client().call<{ instances: unknown[] }>("GET", "/v2/{parent}/instances", {
      pathParams: { parent: "flaky" },
    });
    expect(data.instances).toEqual([]);
    expect(flakyHits).toBe(2);
  });

  test("throws ApiError with the status for a 404", async () => {
    let error: unknown = null;
    try {
      await client().call("GET", "/v2/{name}", { pathParams: { name: "missing/thing" } });
    } catch (caught) {
      error = caught;
    }
    expect(error instanceof Error).toBe(true);
    expect((error as { status?: number }).status).toBe(404);
  });

  test("throws on malformed JSON of a successful response", async () => {
    let failed = false;
    try {
      await client().call("GET", "/v2/{parent}/volumes", { pathParams: { parent: "broken" } });
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
  });

  test("rejects an unknown operationId and a missing path parameter", async () => {
    await expect(client().callOperation("does.not.exist")).rejects.toThrow("Unknown operationId");
    await expect(client().call("GET", "/v2/{name}")).rejects.toThrow("Missing path parameter");
  });

  test("blocks credentials in the base URL (userinfo injection)", () => {
    const c = new OrchidClient({ baseUrl: "http://user:secret@127.0.0.1:1" });
    expect(() => c.buildUrl("/v2/{name}")).toThrow("credentials");
  });

  test("rejects an unsupported protocol", () => {
    const c = new OrchidClient({ baseUrl: "ftp://127.0.0.1:1" });
    expect(() => c.buildUrl("/v2/x")).toThrow("Unsupported protocol");
  });

  test("paramsFor maps positional values onto placeholders", () => {
    expect(paramsFor("/v2/{parent}/snapshots", ["projects/p/locations/l/volumes/v"])).toEqual({
      parent: "projects/p/locations/l/volumes/v",
    });
  });
});

describe("MCP tools", () => {
  test("calls the SDK through a generated tool handler", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("instances_list", {
      parent: "projects/p/locations/l",
      pageSize: 2,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"ok\":true");
    const last = recorded[recorded.length - 1];
    expect(last?.url).toContain("/v2/projects/p/locations/l/instances");
    expect(last?.url).toContain("pageSize=2");
  });

  test("every generated handler executes against the mock server", async () => {
    const tools = createMcpTools(client());
    for (const tool of tools) {
      const input: Record<string, unknown> = {};
      for (const name of tool.path.match(/\{([^}]+)\}/g) ?? []) {
        input[name.slice(1, -1)] = "projects/p/locations/l";
      }
      const result = await tool.handler(input);
      expect(result.content.length).toBe(1);
      expect(result.content[0]?.type).toBe("text");
      expect(typeof result.content[0]?.text).toBe("string");
    }
  });

  test("returns an error result for invalid input", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("volumes_list", { parent: 42 });
    expect(result.isError).toBe(true);
  });

  test("returns an error result for an unknown tool", async () => {
    const server = createMcpServer(client());
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
