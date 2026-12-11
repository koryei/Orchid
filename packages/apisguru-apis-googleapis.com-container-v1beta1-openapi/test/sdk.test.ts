import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";
import { ENDPOINTS, pathParameterNames } from "../src/endpoints";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  authorization: string | null;
  body: string;
}

const recorded: Recorded[] = [];
const retryCounters = new Map<string, number>();
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        body,
      });

      if (url.pathname.startsWith("/retry/")) {
        const seen = (retryCounters.get(url.pathname) ?? 0) + 1;
        retryCounters.set(url.pathname, seen);
        if (seen < 3) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "0" },
          });
        }
        return Response.json({ ok: true, attempt: seen });
      }
      if (url.pathname.endsWith("/broken")) {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname.includes("forbidden")) {
        return new Response(JSON.stringify({ error: "denied" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/empty")) {
        return new Response("", { status: 200 });
      }
      return Response.json({ path: url.pathname, query: Object.fromEntries(url.searchParams) });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

describe("endpoint table", () => {
  test("SDK_ENDPOINTS mirrors the endpoint table with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(60);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
      expect(endpoint.path.startsWith("/v1beta1/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });

  test("path parameter extraction handles templates", () => {
    expect(pathParameterNames("/v1beta1/{name}:cancel")).toEqual(["name"]);
    expect(
      pathParameterNames("/v1beta1/projects/{projectId}/zones/{zone}/clusters/{clusterId}")
    ).toEqual(["projectId", "zone", "clusterId"]);
    expect(pathParameterNames("/v1beta1/{parent}/locations")).toEqual(["parent"]);
  });
});

describe("OrchidClient", () => {
  test("call() expands path parameters, sends query params and the API key", async () => {
    const client = createClient({ baseUrl, apiKey: "test-key" });
    const result = await client.call<{ path: string; query: Record<string, string> }>(
      "container.projects.zones.clusters.get",
      {
        pathParams: { projectId: "demo project", zone: "us-central1-a", clusterId: "cluster-1" },
        query: { name: "projects/demo/clusters/cluster-1", prettyPrint: true, missing: undefined },
      }
    );
    expect(result.path).toBe(
      "/v1beta1/projects/demo%20project/zones/us-central1-a/clusters/cluster-1"
    );
    expect(result.query["name"]).toBe("projects/demo/clusters/cluster-1");
    expect(result.query["prettyPrint"]).toBe("true");
    expect(result.query["key"]).toBe("test-key");
    expect(recorded.at(-1)?.method).toBe("GET");
  });

  test("POST operations send a JSON body and bearer token", async () => {
    const client = new OrchidClient({ baseUrl, accessToken: "token-abc" });
    await client.call("container.projects.locations.clusters.create", {
      pathParams: { parent: "projects/demo/locations/us-central1" },
      body: { cluster: { name: "c1" } },
    });
    const last = recorded.at(-1);
    expect(last?.method).toBe("POST");
    expect(last?.pathname).toBe("/v1beta1/projects/demo/locations/us-central1/clusters");
    expect(last?.authorization).toBe("Bearer token-abc");
    expect(last?.body).toBe('{"cluster":{"name":"c1"}}');
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.request<{ ok: boolean; attempt: number }>("GET", "/retry/1");
    expect(result).toEqual({ ok: true, attempt: 3 });
  });

  test("surfaces ApiError for non-retryable failures", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.request("GET", "/forbidden").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ error: "denied" });
    }
  });

  test("rejects malformed JSON on success and empty bodies decode to undefined", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.request("GET", "/broken")).rejects.toThrow("Malformed JSON response");
    await expect(client.request("GET", "/empty")).resolves.toBeUndefined();
  });

  test("requires path parameters and rejects unknown operations", async () => {
    const client = new OrchidClient({ baseUrl });
    await expect(client.call("container.projects.zones.clusters.get")).rejects.toThrow(
      "Missing path parameter: projectId"
    );
    await expect(client.call("does.not.exist")).rejects.toThrow("Unknown operationId");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl });
    expect(client.buildUrl("/v1beta1/x/locations").origin).toBe(baseUrl);
    expect(OrchidClient.pathFor("container.projects.locations.list")).toBe("/v1beta1/{parent}/locations");
    expect(OrchidClient.pathParamsFor("container.projects.locations.list")).toEqual(["parent"]);
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name).toBe(toolName(tool.operationId));
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("generated schemas require exactly the path parameters of the template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "container.projects.zones.clusters.get");
    if (tool === undefined) {
      throw new Error("cluster get tool missing");
    }
    const missing = tool.inputSchema.safeParse({ pathParams: { projectId: "p" } });
    expect(missing.success).toBe(false);
    const ok = tool.inputSchema.safeParse({
      pathParams: { projectId: "p", zone: "z", clusterId: "c" },
    });
    expect(ok.success).toBe(true);
  });

  test("handler executes the SDK call against the mock server", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.operationId === "container.projects.locations.list");
    if (tool === undefined) {
      throw new Error("locations list tool missing");
    }
    const result = await tool.handler({ pathParams: { parent: "projects/demo" }, query: { pageSize: "5" } });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as {
      path: string;
      query: Record<string, string>;
    };
    expect(payload.path).toBe("/v1beta1/projects/demo/locations");
    expect(payload.query["pageSize"]).toBe("5");
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await server.callTool(toolName("container.projects.zones.clusters.get"), {
      pathParams: { projectId: "p" },
    });
    expect(invalid.isError).toBe(true);

    const failing = await server.callTool(toolName("container.projects.locations.list"), {
      pathParams: { parent: "forbidden" },
    });
    expect(failing.isError).toBe(true);

    const unknown = await server.callTool("nope", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(ENDPOINTS.length);
  });
});
