import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, ServiceFabricClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, getTool } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  apiVersion: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let client: ServiceFabricClient;
let hits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      hits++;
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        body,
        apiVersion: url.searchParams.get("api-version"),
      });
      if (url.pathname === "/Nodes/retry-me") {
        if (hits < 3) return new Response("busy", { status: 503, headers: { "retry-after": "0" } });
        return Response.json({ NodeName: "retry-me", Status: "Up" });
      }
      if (url.pathname === "/Nodes/missing") {
        return new Response("", { status: 204 });
      }
      if (url.pathname === "/error") {
        return Response.json({ Error: { Code: "FABRIC_E_INVALID", Message: "bad" } }, { status: 400 });
      }
      if (req.method === "GET") {
        return Response.json({ ok: true, path: url.pathname, items: [] });
      }
      return Response.json({ accepted: true, path: url.pathname }, { status: 202 });
    },
  });
  client = new ServiceFabricClient({ baseUrl: `http://127.0.0.1:${server.port}`, maxRetries: 2 });
});

afterAll(() => {
  server.stop(true);
});

function reset(): void {
  recorded.length = 0;
  hits = 0;
}

describe("ServiceFabricClient", () => {
  test("exposes a manifest with unique operations covering the table", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(150);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((endpoint) => endpoint.operationId === "GetNodeInfo")).toBe(true);
  });

  test("performs a GET with query parameters", async () => {
    reset();
    const res = await client.operations["GetNodeInfo"]?.({
      pathParams: { nodeName: "node1" },
      query: { "api-version": "6.0", timeout: 10 },
    });
    expect(res?.status).toBe(200);
    expect(res?.json()).toEqual({ ok: true, path: "/Nodes/node1", items: [] });
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.path).toBe("/Nodes/node1");
    expect(recorded[0]?.apiVersion).toBe("6.0");
    expect(recorded[0]?.query).toContain("timeout=10");
  });

  test("sends a JSON body on POST and encodes path segments", async () => {
    reset();
    const res = await client.call("CreateApplication", {
      pathParams: {},
      query: { "api-version": "6.0" },
      body: { Name: "fabric:/app one" },
    });
    expect(res.status).toBe(202);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.path).toBe("/Applications/$/Create");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ Name: "fabric:/app one" });

    const encoded = await client.call("GetApplicationInfo", {
      pathParams: { applicationId: "fabric:/app one" },
      query: { "api-version": "6.0" },
    });
    expect(encoded.status).toBe(200);
    expect(recorded[1]?.path).toBe("/Applications/fabric%3A%2Fapp%20one");
  });

  test("retries 503 responses honouring Retry-After", async () => {
    reset();
    const res = await client.call("GetNodeInfo", {
      pathParams: { nodeName: "retry-me" },
      query: { "api-version": "6.0" },
    });
    expect(res.status).toBe(200);
    expect(hits).toBe(3);
  });

  test("returns empty bodies and error payloads without throwing", async () => {
    reset();
    const empty = await client.call("GetNodeInfo", { pathParams: { nodeName: "missing" } });
    expect(empty.status).toBe(204);
    expect(empty.text).toBe("");
    expect(empty.json()).toBeUndefined();
    const failed = await client.request(
      { method: "GET", path: "/error", operationId: "errorProbe" },
      { maxRetries: 0 },
    );
    expect(failed.ok).toBe(false);
    expect((failed.json() as { Error: { Code: string } }).Error.Code).toBe("FABRIC_E_INVALID");
  });

  test("throws for unknown operations and missing path parameters", async () => {
    await expect(client.call("NoSuchOperation")).rejects.toThrow('unknown operationId "NoSuchOperation"');
    await expect(
      client.request({ method: "GET", path: "/Nodes/{nodeName}", operationId: "probe" }),
    ).rejects.toThrow('missing path parameter "nodeName"');
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const tool = getTool("GetDeployedServicePackageHealth");
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth");
  });

  test("derives required path parameters from the path template", () => {
    const tool = getTool("GetPartitionReplicaEventList");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({}).success).toBe(false);
    expect(schema?.safeParse({ partitionId: "p1" }).success).toBe(false);
    expect(schema?.safeParse({ partitionId: "p1", replicaId: "r1" }).success).toBe(true);
  });

  test("executes a tool handler against the mock server", async () => {
    reset();
    const mcp = createMcpServer(client);
    const res = await mcp.callTool("GetNodeInfo", { nodeName: "node1", query: { "api-version": "6.0" } });
    expect(res.status).toBe(200);
    expect(recorded[0]?.path).toBe("/Nodes/node1");
    const listed = mcp.listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    expect(listed[0]?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("rejects invalid input and unknown tool names", async () => {
    const mcp = createMcpServer(client);
    await expect(mcp.callTool("GetNodeInfo", {})).rejects.toThrow('invalid input for tool "GetNodeInfo"');
    await expect(mcp.callTool("Nope", {})).rejects.toThrow('unknown tool "Nope"');
  });
});
