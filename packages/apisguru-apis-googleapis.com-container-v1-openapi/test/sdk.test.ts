/**
 * Stateful mock HTTP tests for the Kubernetes Engine SDK and MCP surface.
 * Every test starts a real {@link Bun.serve} instance on port 0.
 */
import { afterEach, describe, expect, test } from "bun:test";
import {
  ContainerApiError,
  ContainerClient,
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  SDK_ENDPOINTS,
  buildUrl,
  callMcpTool,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  contentType: string | null;
  body: string;
}

const servers: Array<{ stop: () => void }> = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function startMock(handler: (req: Request, recorded: Recorded[]) => Response | Promise<Response>) {
  const recorded: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const entry: Recorded = {
        method: req.method,
        path: url.pathname,
        search: url.search,
        authorization: req.headers.get("authorization"),
        contentType: req.headers.get("content-type"),
        body: await req.text(),
      };
      recorded.push(entry);
      return handler(req, recorded);
    },
  });
  servers.push(server);
  return { baseUrl: `http://127.0.0.1:${server.port}`, recorded };
}

async function captureError(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (err) {
    return err;
  }
  return undefined;
}

describe("SDK parity and transport", () => {
  test("SDK_ENDPOINTS covers every operation exactly once", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /v1/projects/{projectId}/zones/{zone}/clusters")).toBe(true);
    expect(keys.has("GET /v1/{parent}/aggregated/usableSubnetworks")).toBe(true);
    expect(keys.has("GET /v1/{parent}/.well-known/openid-configuration")).toBe(true);
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(60);
  });

  test("GET request sends bearer token and query parameters", async () => {
    const mock = startMock(() => Response.json({ clusters: [{ name: "primary" }] }));
    const client = new ContainerClient({ baseUrl: mock.baseUrl, token: "test-token" });
    const result = await client.invoke<{ clusters: Array<{ name: string }> }>("container.projects.zones.clusters.list", {
      pathParams: { projectId: "demo-project", zone: "us-central1-a" },
      query: { parent: "projects/demo-project/locations/us-central1-a", prettyPrint: true },
    });
    expect(result.clusters[0]?.name).toBe("primary");
    const first = mock.recorded[0];
    expect(first?.method).toBe("GET");
    expect(first?.path).toBe("/v1/projects/demo-project/zones/us-central1-a/clusters");
    expect(first?.search).toContain("prettyPrint=true");
    expect(first?.authorization).toBe("Bearer test-token");
  });

  test("POST request serialises the JSON body", async () => {
    const mock = startMock(() => Response.json({ name: "operation-1" }));
    const client = new ContainerClient({ baseUrl: mock.baseUrl });
    const result = await client.invoke<{ name: string }>("container.projects.zones.clusters.create", {
      pathParams: { projectId: "p1", zone: "z1" },
      body: { cluster: { name: "new-cluster" } },
    });
    expect(result.name).toBe("operation-1");
    const first = mock.recorded[0];
    expect(first?.method).toBe("POST");
    expect(first?.contentType).toBe("application/json");
    expect(JSON.parse(first?.body ?? "{}")).toEqual({ cluster: { name: "new-cluster" } });
  });

  test("resource names keep their slashes in the path", async () => {
    const mock = startMock(() => Response.json({ nodePools: [] }));
    const client = new ContainerClient({ baseUrl: mock.baseUrl });
    await client.invoke("container.projects.locations.clusters.nodePools.list", {
      pathParams: { parent: "projects/p/locations/l/clusters/c" },
    });
    expect(mock.recorded[0]?.path).toBe("/v1/projects/p/locations/l/clusters/c/nodePools");
  });

  test("retries a 503 response and then succeeds", async () => {
    const mock = startMock((_req, recorded) =>
      recorded.length === 1
        ? new Response("{}", { status: 503, headers: { "Retry-After": "0" } })
        : Response.json({ status: "RUNNING" })
    );
    const client = new ContainerClient({ baseUrl: mock.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.invoke<{ status: string }>("container.projects.zones.operations.get", {
      pathParams: { projectId: "p", zone: "z", operationId: "op" },
    });
    expect(result.status).toBe("RUNNING");
    expect(mock.recorded.length).toBe(2);
  });

  test("raises ContainerApiError on a non-retryable failure", async () => {
    const mock = startMock(() => Response.json({ error: { message: "denied" } }, { status: 403 }));
    const client = new ContainerClient({ baseUrl: mock.baseUrl });
    const caught = await captureError(() =>
      client.invoke("container.projects.zones.getServerconfig", { pathParams: { projectId: "p", zone: "z" } })
    );
    expect(caught instanceof ContainerApiError).toBe(true);
    expect((caught as ContainerApiError).status).toBe(403);
    expect(mock.recorded.length).toBe(1);
  });

  test("rejects missing path parameters and unsafe values", async () => {
    const mock = startMock(() => Response.json({}));
    const client = new ContainerClient({ baseUrl: mock.baseUrl });
    const missing = await captureError(() =>
      client.invoke("container.projects.zones.clusters.get", { pathParams: { projectId: "p" } })
    );
    expect(missing instanceof Error).toBe(true);
    expect((missing as Error).message).toContain("Missing required path parameter");

    const traversal = await captureError(() =>
      client.invoke("container.projects.zones.clusters.get", {
        pathParams: { projectId: "..", zone: "z", clusterId: "c" },
      })
    );
    expect((traversal as Error).message).toContain("Unsafe path parameter");
    expect(mock.recorded.length).toBe(0);
  });

  test("buildUrl encodes resource names and rejects CR or LF", () => {
    expect(() => buildUrl("https://container.googleapis.com", "/v1/{name}", { name: "a\nb" })).toThrow();
    expect(buildUrl("https://container.googleapis.com", "/v1/{name}", { name: "projects/p" })).toBe(
      "https://container.googleapis.com/v1/projects/p"
    );
  });
});

describe("MCP tools", () => {
  test("every MCP tool has a strict schema and an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("path parameters are required by the generated schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("container_projects_zones_clusters_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ projectId: "p", zone: "z", clusterId: "c" }).success).toBe(true);
  });

  test("handler executes the request through the SDK", async () => {
    const mock = startMock(() => Response.json({ name: "cluster-a" }));
    const client = new ContainerClient({ baseUrl: mock.baseUrl, token: "abc" });
    const result = await callMcpTool(
      "container_projects_zones_clusters_get",
      { projectId: "p1", zone: "z1", clusterId: "c1", query: { prettyPrint: true } },
      client
    );
    expect((result as { name: string }).name).toBe("cluster-a");
    const first = mock.recorded[0];
    expect(first?.path).toBe("/v1/projects/p1/zones/z1/clusters/c1");
    expect(first?.search).toContain("prettyPrint=true");
  });

  test("unknown tool names are rejected", async () => {
    const mock = startMock(() => Response.json({}));
    const client = new ContainerClient({ baseUrl: mock.baseUrl });
    const caught = await captureError(() => callMcpTool("does_not_exist", {}, client));
    expect((caught as Error).message).toContain("Unknown MCP tool");
  });
});
