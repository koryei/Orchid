import { afterEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  DataMigrationClient,
  SDK_ENDPOINTS,
  createClient,
  pathParameterNames,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, inputSchemaFor, toolNameFor } from "../src/mcp";

interface Recorded {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string | null;
}

interface MockServer {
  baseUrl: string;
  calls: Recorded[];
  stop(): void;
}

type Responder = (call: Recorded, index: number) => Response;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function startServer(responder: Responder): MockServer {
  const calls: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const call: Recorded = {
        method: request.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body: request.method === "GET" || request.method === "HEAD" ? null : await request.text(),
      };
      calls.push(call);
      return responder(call, calls.length);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

const servers: MockServer[] = [];

function serve(responder: Responder): MockServer {
  const server = startServer(responder);
  servers.push(server);
  return server;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

describe("endpoint manifest", () => {
  test("every row is unique and path parameters are discoverable", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(38);
    expect(pathParameterNames("/v1/{parent}/mappingRules:import")).toEqual(["parent"]);
    expect(pathParameterNames("/v1/{resource}:getIamPolicy")).toEqual(["resource"]);
    expect(
      SDK_ENDPOINTS.find((entry) => entry.operationId === "datamigration.projects.locations.migrationJobs.patch")
    ).toEqual({
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "datamigration.projects.locations.migrationJobs.patch",
    });
  });
});

describe("DataMigrationClient", () => {
  test("call() performs a GET against the mock server with query parameters", async () => {
    const server = serve(() => json({ locations: [{ name: "projects/demo/locations/us" }] }));
    const client = new DataMigrationClient({ baseUrl: server.baseUrl });
    const result = await client.call<{ locations: { name: string }[] }>(
      "datamigration.projects.locations.list",
      { path: { name: "projects/demo" }, query: { filter: "displayName=tokyo", pageSize: 5 } }
    );
    expect(result.locations[0]?.name).toBe("projects/demo/locations/us");
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.method).toBe("GET");
    expect(server.calls[0]?.pathname).toBe("/v1/projects/demo/locations");
    expect(server.calls[0]?.search.get("filter")).toBe("displayName=tokyo");
    expect(server.calls[0]?.search.get("pageSize")).toBe("5");
    expect(server.calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() sends JSON bodies, bearer auth and skips empty query values", async () => {
    const server = serve(() => json({ name: "operations/1", done: false }));
    const client = createClient({ baseUrl: server.baseUrl, accessToken: "test-token" });
    await client.call("datamigration.projects.locations.operations.cancel", {
      path: { name: "projects/demo/locations/us/operations/1" },
      query: { requestId: undefined, pageToken: "", alt: "json" },
      body: { reason: "user" },
    });
    const call = server.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.pathname).toBe("/v1/projects/demo/locations/us/operations/1:cancel");
    expect(call?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ reason: "user" });
    expect(call?.search.has("requestId")).toBe(false);
    expect(call?.search.has("pageToken")).toBe(false);
    expect(call?.search.get("alt")).toBe("json");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const server = serve((_call, index) =>
      index === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new DataMigrationClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("datamigration.projects.locations.privateConnections.get", { path: { name: "projects/p/x" } })
    ).resolves.toEqual({ ok: true });
    expect(server.calls).toHaveLength(2);
  });

  test("does not retry 4xx responses and surfaces ApiError with the parsed body", async () => {
    const server = serve(() => json({ error: { code: 404, message: "missing" } }, 404));
    const client = new DataMigrationClient({ baseUrl: server.baseUrl, maxRetries: 3 });
    const error = await client
      .call("datamigration.projects.locations.privateConnections.delete", { path: { name: "projects/p/x" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: 404, message: "missing" } });
    }
    expect(server.calls).toHaveLength(1);
  });

  test("retries 503 until retries are exhausted", async () => {
    const server = serve(() => json({ error: "down" }, 503));
    const client = new DataMigrationClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(
      client.call("datamigration.projects.locations.fetchStaticIps", { path: { name: "projects/p" } })
    ).rejects.toThrow("HTTP 503");
    expect(server.calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const server = serve(() => new Response("{not-json", { status: 200 }));
    const client = new DataMigrationClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(
      client.call("datamigration.projects.locations.list", { path: { name: "projects/p" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects traversal, unknown operations, missing path parameters and CRLF headers", async () => {
    const server = serve(() => json({}));
    const client = new DataMigrationClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(
      client.call("datamigration.projects.locations.list", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("datamigration.projects.locations.list", { path: { name: "a\\b" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(() => client.endpoint("datamigration.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}/locations", {})).toThrow("Missing required path parameter");
    await expect(
      new DataMigrationClient({
        baseUrl: server.baseUrl,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).call("datamigration.projects.locations.list", { path: { name: "projects/p" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(server.calls).toHaveLength(0);
  });

  test("buildUrl enforces protocol and origin", () => {
    expect(() => new DataMigrationClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new DataMigrationClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/x").toString()).toBe(
      "https://example.test/api/v1/x"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per endpoint with generated strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      const names = pathParameterNames(tool.path);
      const path: Record<string, string> = {};
      for (const name of names) {
        path[name] = "projects/demo";
      }
      expect(tool.inputSchema.safeParse({ path }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ path, unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(names.length === 0);
    }
    expect(toolNameFor("datamigration.projects.locations.conversionWorkspaces.mappingRules.import")).toBe(
      "projects_locations_conversion_workspaces_mapping_rules_import"
    );
    const schema = inputSchemaFor("/v1/{parent}/mappingRules");
    expect(schema.safeParse({ path: { parent: "projects/p" }, query: { pageSize: 1 } }).success).toBe(true);
    expect(schema.safeParse({ path: { parent: "projects/p" }, query: { pageSize: { nested: 1 } } }).success).toBe(
      false
    );
  });

  test("tool handler executes the SDK call against the mock server", async () => {
    const server = serve(() => json({ mappingRules: [{ name: "rule-1" }] }));
    const tools = createMcpTools(new DataMigrationClient({ baseUrl: server.baseUrl }));
    const tool = tools.find(
      (entry) => entry.operationId === "datamigration.projects.locations.conversionWorkspaces.mappingRules.list"
    );
    if (!tool) {
      throw new Error("mappingRules.list tool missing");
    }
    const result = await tool.handler({ path: { parent: "projects/demo" }, query: { pageSize: 2 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"mappingRules\":[{\"name\":\"rule-1\"}]}");
    expect(server.calls[0]?.pathname).toBe("/v1/projects/demo/mappingRules");
    expect(server.calls[0]?.search.get("pageSize")).toBe("2");
  });

  test("server validates input, reports HTTP failures and rejects unknown tools", async () => {
    const server = serve(() => json({ error: "unauthorized" }, 401));
    const mcp = createMcpServer(new DataMigrationClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
    const name = toolNameFor("datamigration.projects.locations.list");

    const invalid = await mcp.callTool(name, { path: { name: "../etc/passwd" } });
    expect(invalid.isError).toBe(true);
    expect(server.calls).toHaveLength(0);

    const missing = await mcp.callTool(name, { path: {} });
    expect(missing.isError).toBe(true);

    const extra = await mcp.callTool(name, { path: { name: "projects/p" }, extra: 1 });
    expect(extra.isError).toBe(true);

    const failure = await mcp.callTool(name, { path: { name: "projects/p" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");

    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(mcp.name).toBe("apisguru-apis-googleapis.com-datamigration-v1-openapi");
    expect(mcp.version).toBe("v1");
  });
});
