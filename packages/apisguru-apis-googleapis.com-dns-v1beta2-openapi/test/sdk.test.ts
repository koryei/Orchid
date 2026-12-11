import { afterAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ApiError,
  DnsClient,
  SDK_ENDPOINTS,
  createMcpTools,
  toolInputSchema,
  type McpTool,
} from "../src/index";

interface Recorded {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: string;
}

interface MockServer {
  readonly baseUrl: string;
  readonly requests: Recorded[];
  stop(): void;
}

function startServer(
  respond: (request: Request, recorded: Recorded, index: number) => Response | Promise<Response>
): MockServer {
  const requests: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const recorded: Recorded = {
        method: request.method,
        pathname: url.pathname,
        query: url.searchParams,
        body: await request.text(),
      };
      requests.push(recorded);
      return respond(request, recorded, requests.length - 1);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
}

const servers: MockServer[] = [];

function serve(
  respond: (request: Request, recorded: Recorded, index: number) => Response | Promise<Response>
): MockServer {
  const server = startServer(respond);
  servers.push(server);
  return server;
}

afterAll(() => {
  for (const server of servers) {
    server.stop();
  }
});

const json = (data: unknown, init: ResponseInit = {}): Response =>
  new Response(JSON.stringify(data), {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });

function specEndpoints(): string[] {
  const specPath = path.join(import.meta.dir, "../../../specs/valid/apisguru-apis-googleapis.com-dns-v1beta2-openapi.json");
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (ops[method]) {
        keys.push(`${method.toUpperCase()} ${p}`);
      }
    }
  }
  return keys;
}

function findTool(tools: readonly McpTool[], operationId: string): McpTool {
  const tool = tools.find((entry) => entry.operationId === operationId);
  if (!tool) {
    throw new Error(`missing tool for ${operationId}`);
  }
  return tool;
}

describe("endpoint parity", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation exactly once", () => {
    const expected = specEndpoints();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected.length).toBe(40);
    expect(new Set(actual).size).toBe(actual.length);
    expect([...actual].sort()).toEqual([...expected].sort());
  });

  test("MCP_TOOLS exposes a Zod schema and handler for every endpoint", () => {
    const tools = createMcpTools(new DnsClient());
    expect(tools.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = findTool(tools, endpoint.operationId);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe(endpoint.method);
      expect(tool.path).toBe(endpoint.path);
    }
    const schema = toolInputSchema("/dns/v1beta2/projects/{project}/managedZones/{managedZone}");
    expect(schema.safeParse({ path: { project: "p", managedZone: "z" } }).success).toBe(true);
    expect(schema.safeParse({ path: { project: "p" } }).success).toBe(false);
  });
});

describe("SDK client", () => {
  test("getProject issues GET on the templated path", async () => {
    const server = serve(() => json({ id: "demo", kind: "dns#project" }));
    const client = new DnsClient({ baseUrl: server.baseUrl, accessToken: "token-123" });
    const project = await client.getProject("demo");
    expect(project.kind).toBe("dns#project");
    expect(server.requests[0]?.method).toBe("GET");
    expect(server.requests[0]?.pathname).toBe("/dns/v1beta2/projects/demo");
  });

  test("listManagedZones forwards query parameters", async () => {
    const server = serve(() => json({ managedZones: [] }));
    const client = new DnsClient({ baseUrl: server.baseUrl });
    await client.listManagedZones("demo", { query: { maxResults: 5, dnsName: "example.com." } });
    const recorded = server.requests[0];
    expect(recorded?.query.get("maxResults")).toBe("5");
    expect(recorded?.query.get("dnsName")).toBe("example.com.");
  });

  test("call sends a JSON body for mutating operations", async () => {
    const server = serve(() => json({ name: "zone-1" }));
    const client = new DnsClient({ baseUrl: server.baseUrl });
    const created = await client.call("dns.managedZones.create", {
      path: { project: "demo" },
      body: { name: "zone-1", dnsName: "example.com." },
    });
    expect(created.name).toBe("zone-1");
    expect(server.requests[0]?.method).toBe("POST");
    expect(server.requests[0]?.pathname).toBe("/dns/v1beta2/projects/demo/managedZones");
    expect(JSON.parse(server.requests[0]?.body ?? "{}")).toEqual({ name: "zone-1", dnsName: "example.com." });
  });

  test("retries 429 responses honoring Retry-After", async () => {
    const server = serve((_request, _recorded, index) =>
      index === 0
        ? new Response("rate limited", { status: 429, headers: { "Retry-After": "0" } })
        : json({ changes: [] })
    );
    const client = new DnsClient({ baseUrl: server.baseUrl, baseDelayMs: 1 });
    const result = await client.call("dns.changes.list", { path: { project: "demo", managedZone: "zone" } });
    expect(result).toEqual({ changes: [] });
    expect(server.requests.length).toBe(2);
  });

  test("surfaces ApiError for non-retryable failures", async () => {
    const server = serve(() => json({ error: "forbidden" }, { status: 403 }));
    const client = new DnsClient({ baseUrl: server.baseUrl });
    let caught: unknown = null;
    try {
      await client.getProject("demo");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(403);
  });

  test("rejects path traversal and missing path parameters", () => {
    const client = new DnsClient({ baseUrl: "https://dns.googleapis.com" });
    expect(() => client.buildUrl("/dns/v1beta2/projects/{project}", { project: "../other" })).toThrow();
    expect(() => client.buildUrl("/dns/v1beta2/projects/{project}", {})).toThrow();
    const url = client.buildUrl("/dns/v1beta2/projects/{project}", { project: "demo" });
    expect(url.toString()).toBe("https://dns.googleapis.com/dns/v1beta2/projects/demo");
  });
});

describe("MCP tools", () => {
  test("handler executes the bound endpoint and returns text content", async () => {
    const server = serve(() => json({ responsePolicyName: "rp-1" }));
    const tools = createMcpTools(new DnsClient({ baseUrl: server.baseUrl }));
    const tool = findTool(tools, "dns.responsePolicies.get");
    const result = await tool.handler({ path: { project: "demo", responsePolicy: "rp-1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ responsePolicyName: "rp-1" }));
    expect(server.requests[0]?.pathname).toBe("/dns/v1beta2/projects/demo/responsePolicies/rp-1");
  });

  test("handler rejects invalid input without calling the API", async () => {
    const server = serve(() => json({}));
    const tools = createMcpTools(new DnsClient({ baseUrl: server.baseUrl }));
    const tool = findTool(tools, "dns.changes.get");
    const result = await tool.handler({ path: { project: "demo" } });
    expect(result.isError).toBe(true);
    expect(server.requests.length).toBe(0);
  });

  test("handler reports API failures as error content", async () => {
    const server = serve(() => json({ error: "not found" }, { status: 404 }));
    const tools = createMcpTools(new DnsClient({ baseUrl: server.baseUrl }));
    const tool = findTool(tools, "dns.policies.list");
    const result = await tool.handler({ path: { project: "demo" } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("404");
  });
});
