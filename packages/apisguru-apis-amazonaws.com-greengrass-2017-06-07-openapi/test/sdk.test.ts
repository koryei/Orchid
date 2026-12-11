import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createClient, SDK_ENDPOINTS } from "../src/client.js";
import { ENDPOINTS } from "../src/endpoints/index.js";
import { callTool, createMcpServer, MCP_TOOLS } from "../src/mcp.js";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    idleTimeout: 30,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({ method: request.method, path: url.pathname, query: url.search, body });
      if (url.pathname.endsWith("/boom")) {
        return new Response(JSON.stringify({ message: "boom" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === "/tags/empty") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.endsWith("/badjson")) {
        return new Response("{not json", { status: 200, headers: { "content-type": "application/json" } });
      }
      if (url.pathname.endsWith("/slow")) {
        await new Promise((resolve) => setTimeout(resolve, 150));
        return new Response(JSON.stringify({ slow: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ path: url.pathname, method: request.method, query: url.search }), {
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

describe("SDK endpoints table", () => {
  test("covers the full Greengrass surface with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(92);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /greengrass/groups/{GroupId}")).toBe(true);
    expect(keys.has("DELETE /tags/{resource-arn}#tagKeys")).toBe(true);
  });

  test("parses path and query parameters from the table", () => {
    const untag = ENDPOINTS.find((endpoint) => endpoint.operationId === "UntagResource");
    expect(untag?.pathParams).toEqual(["resource-arn"]);
    expect(untag?.queryParams).toEqual(["tagKeys"]);
  });
});

describe("SDK client against a local mock server", () => {
  test("GET request renders path parameters", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl, headers: { "x-test": "1" } });
    const data = await client.request<{ path: string; method: string }>("GetGroup", {
      pathParams: { GroupId: "group 1" },
    });
    expect(data.method).toBe("GET");
    expect(decodeURIComponent(data.path)).toBe("/greengrass/groups/group 1");
    expect(recorded[0]?.method).toBe("GET");
  });

  test("POST request sends a JSON body and query parameters", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl });
    const result = await client.requestWithStatus("StartBulkDeployment", {
      query: { MaxResults: 5 },
      body: { ExecutionRoleArn: "arn:role", InputFileUri: "s3://bucket/input" },
    });
    expect(result.status).toBe(200);
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.query).toBe("?MaxResults=5");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({
      ExecutionRoleArn: "arn:role",
      InputFileUri: "s3://bucket/input",
    });
  });

  test("DELETE renders fragment query parameters", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl });
    await client.request("UntagResource", {
      pathParams: { "resource-arn": "arn:aws:greengrass:us-east-1:1:group/abc" },
      query: { tagKeys: "one,two" },
    });
    expect(recorded[0]?.method).toBe("DELETE");
    expect(decodeURIComponent(recorded[0]?.path ?? "")).toBe("/tags/arn:aws:greengrass:us-east-1:1:group/abc");
    expect(recorded[0]?.query).toBe("?tagKeys=one%2Ctwo");
  });

  test("missing path parameter is rejected before any request", async () => {
    recorded.length = 0;
    const client = createClient({ baseUrl });
    await expect(client.request("GetGroup")).rejects.toThrow('Missing path parameter "GroupId"');
    expect(recorded.length).toBe(0);
  });

  test("HTTP failures raise OrchidHttpError with the status", async () => {
    const client = createClient({ baseUrl });
    const error = await client.request("GetGroup", { pathParams: { GroupId: "boom" } }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as { status?: number }).status).toBe(500);
  });

  test("204 responses resolve with undefined data", async () => {
    const client = createClient({ baseUrl });
    const data = await client.request("TagResource", {
      pathParams: { "resource-arn": "empty" },
      body: { tags: { a: "b" } },
    });
    expect(data).toBeUndefined();
  });

  test("malformed JSON falls back to the raw text", async () => {
    const client = createClient({ baseUrl });
    const data = await client.request("GetGroup", { pathParams: { GroupId: "badjson" } });
    expect(data).toBe("{not json");
  });

  test("timeout aborts a slow request", async () => {
    const client = createClient({ baseUrl, timeoutMs: 10 });
    const error = await client.request("GetGroup", { pathParams: { GroupId: "slow" } }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
  });
});

describe("MCP tools", () => {
  test("every tool has a Zod schema with safeParse and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe(tool.method.toUpperCase());
    }
  });

  test("generated schema requires path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "getGroup");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ GroupId: "abc" }).success).toBe(true);
  });

  test("handler performs the request through the client", async () => {
    recorded.length = 0;
    const server2 = createMcpServer(baseUrl);
    const result = await server2.call("getGroup", { GroupId: "mcp-group" });
    expect(result.operationId).toBe("GetGroup");
    expect(result.status).toBe(200);
    expect(recorded[0]?.path).toBe("/greengrass/groups/mcp-group");
  });

  test("callTool rejects unknown tools", async () => {
    const client = createClient({ baseUrl });
    await expect(callTool("nope", {}, { client })).rejects.toThrow("Unknown MCP tool: nope");
  });

  test("handler rejects invalid input via the Zod schema", async () => {
    const client = createClient({ baseUrl });
    await expect(callTool("getGroup", { GroupId: 1n }, { client })).rejects.toThrow();
  });
});
