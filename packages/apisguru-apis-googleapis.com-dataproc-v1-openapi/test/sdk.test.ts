import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { DataprocClient, DataprocApiError, SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findMcpTool } from "../src/mcp.js";

interface Recorded {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "POST" || request.method === "PATCH" || request.method === "PUT"
        ? await request.text()
        : "";
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (url.pathname.startsWith("/fail")) {
        return new Response(JSON.stringify({ error: { code: 404, message: "cluster not found" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/empty")) {
        return new Response("", { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, method: request.method, path: url.pathname }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): DataprocClient {
  return new DataprocClient({ baseUrl, accessToken: "test-token", apiKey: "test-key" });
}

describe("SDK endpoint manifest", () => {
  test("covers every operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(41);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(41);
    expect(keys.has("GET /v1/projects/{projectId}/regions/{region}/clusters")).toBe(true);
    expect(keys.has("POST /v1/{resource}:testIamPermissions")).toBe(true);
    expect(keys.has("PUT /v1/{name}")).toBe(true);
  });

  test("generated MCP tool table matches the manifest", () => {
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(mcpKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(MCP_TOOLS.length).toBe(41);
  });
});

describe("DataprocClient requests", () => {
  test("GET fills path parameters and query parameters", async () => {
    recorded.length = 0;
    const client = makeClient();
    const result = await client.call<{ ok: boolean }>("dataproc.projects.regions.clusters.list", {
      pathParams: { projectId: "my-project", region: "us-central1" },
      query: { pageSize: 10, filter: "status.state = ACTIVE", pageToken: undefined },
    });
    expect(result.ok).toBe(true);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe("/v1/projects/my-project/regions/us-central1/clusters");
    expect(call?.search).toContain("pageSize=10");
    expect(call?.search).toContain("key=test-key");
    expect(call?.search).not.toContain("pageToken");
    expect(call?.authorization).toBe("Bearer test-token");
  });

  test("POST sends a JSON body with the right content type", async () => {
    recorded.length = 0;
    const client = makeClient();
    await client.call("dataproc.projects.regions.jobs.submit", {
      pathParams: { projectId: "p", region: "us-east1" },
      body: { job: { placement: { clusterName: "c1" } } },
    });
    const call = recorded[0];
    expect(call?.method).toBe("POST");
    expect(call?.path).toBe("/v1/projects/p/regions/us-east1/jobs:submit");
    expect(call?.contentType).toContain("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ job: { placement: { clusterName: "c1" } } });
  });

  test("DELETE and PATCH generated methods reach the right endpoints", async () => {
    recorded.length = 0;
    const client = makeClient() as unknown as Record<string, (options?: unknown) => Promise<unknown>>;
    await client.projectsRegionsClustersDelete?.({ pathParams: { projectId: "p", region: "r", clusterName: "c" } });
    await client.projectsRegionsWorkflowTemplatesUpdate?.({
      pathParams: { name: "projects/p/regions/r/workflowTemplates/t" },
      body: { version: 1 },
    });
    expect(recorded[0]?.method).toBe("DELETE");
    expect(recorded[0]?.path).toBe("/v1/projects/p/regions/r/clusters/c");
    expect(recorded[1]?.method).toBe("PUT");
    expect(recorded[1]?.path).toBe("/v1/projects/p/regions/r/workflowTemplates/t");
  });

  test("path parameters are percent-encoded", async () => {
    recorded.length = 0;
    const client = makeClient();
    await client.call("dataproc.projects.regions.workflowTemplates.get", {
      pathParams: { name: "projects/p/regions/r/workflowTemplates/a b" },
    });
    expect(recorded[0]?.path).toBe("/v1/projects/p/regions/r/workflowTemplates/a%20b");
  });

  test("non-2xx responses raise DataprocApiError", async () => {
    const client = new DataprocClient({ baseUrl: `${baseUrl}/fail` });
    await expect(
      client.call("dataproc.projects.regions.clusters.get", {
        pathParams: { projectId: "p", region: "r", clusterName: "c" },
      }),
    ).rejects.toBeInstanceOf(DataprocApiError);
  });

  test("unknown operationId is rejected", async () => {
    const client = makeClient();
    await expect(client.call("dataproc.nope.nothing")).rejects.toThrow("unknown operationId");
  });
});

describe("MCP tool handlers", () => {
  test("inputSchema validates required path parameters", () => {
    const tool = findMcpTool("projectsRegionsClustersGet");
    expect(tool).toBeDefined();
    const ok = tool?.inputSchema.safeParse({ projectId: "p", region: "r", clusterName: "c" });
    expect(ok?.success).toBe(true);
    const bad = tool?.inputSchema.safeParse({ projectId: "p" });
    expect(bad?.success).toBe(false);
  });

  test("handler forwards path, query and body to the SDK", async () => {
    recorded.length = 0;
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.name === "projectsRegionsJobsPatch");
    expect(tool).toBeDefined();
    const result = await tool?.handler({
      projectId: "proj",
      region: "europe-west1",
      jobId: "job-1",
      query: { updateMask: "labels" },
      body: { labels: { env: "test" } },
    });
    expect((result as { ok: boolean }).ok).toBe(true);
    const call = recorded[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.path).toBe("/v1/projects/proj/regions/europe-west1/jobs/job-1");
    expect(call?.search).toContain("updateMask=labels");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ labels: { env: "test" } });
  });

  test("handler rejects invalid input instead of calling the API", async () => {
    recorded.length = 0;
    const tool = findMcpTool("projectsLocationsSessionsTerminate");
    expect(tool).toBeDefined();
    await expect(tool?.handler({})).rejects.toThrow();
    expect(recorded.length).toBe(0);
  });

  test("every MCP tool exposes a schema with safeParse and a handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
    }
  });
});
