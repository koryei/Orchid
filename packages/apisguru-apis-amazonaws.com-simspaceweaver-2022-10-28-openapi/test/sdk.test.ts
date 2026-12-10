import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { ApiError, SimSpaceWeaverClient, SDK_ENDPOINTS, baseUrlForRegion } from "../src/client";
import { MCP_TOOLS, callTool, createMcpServer } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: unknown;
  authorization: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const ARN = "arn:aws:simspaceweaver:us-east-1:123456789012:simulation/MySim";
const FORBIDDEN_ARN = "arn:aws:simspaceweaver:us-east-1:123456789012:simulation/Forbidden";

function routeResponse(method: string, path: string): { status: number; payload: unknown } {
  if (path === `/tags/${encodeURIComponent(FORBIDDEN_ARN)}`) {
    return { status: 403, payload: { message: "denied" } };
  }
  if (path === "/describesimulation") {
    return { status: 200, payload: { Name: "MySim", Status: "STARTED", TargetStatus: "STARTED" } };
  }
  if (path === "/listsimulations") {
    return { status: 200, payload: { Simulations: [{ Name: "MySim", Status: "STARTED" }] } };
  }
  if (path === "/createsnapshot") {
    return { status: 200, payload: { Snapshot: "created" } };
  }
  if (path === `/tags/${encodeURIComponent(ARN)}`) {
    if (method === "GET") return { status: 200, payload: { Tags: { env: "test" } } };
    if (method === "POST") return { status: 200, payload: { tagged: true } };
    return { status: 200, payload: { untagged: true } };
  }
  return { status: 200, payload: { ok: true, method, path } };
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const text = await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        body: text.length > 0 ? JSON.parse(text) : undefined,
        authorization: req.headers.get("authorization"),
      });
      const { status, payload } = routeResponse(req.method, url.pathname);
      return new Response(JSON.stringify(payload), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): SimSpaceWeaverClient {
  return new SimSpaceWeaverClient({
    baseUrl,
    getAuthHeader: () => "AWS4-HMAC-SHA256 Credential=test",
  });
}

function sampleInput(tool: { path: string; method: string }): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  const [pathPart = "", queryKeys = ""] = tool.path.split("#");
  for (const match of pathPart.matchAll(/\{([^}]+)\}/g)) {
    input[match[1] ?? ""] = ARN;
  }
  for (const key of queryKeys.split("&").filter(Boolean)) {
    if (key === "tagKeys") {
      input.tagKeys = ["env"];
    } else if (key === "app") {
      input.app = "MyApp";
    } else if (key === "domain") {
      input.domain = "MyDomain";
    } else {
      input[key] = "MySim";
    }
  }
  if (tool.method === "POST" && pathPart.startsWith("/tags/")) {
    input.body = { Tags: { env: "test" } };
  } else if (tool.method === "POST") {
    input.body = { Simulation: "MySim" };
  }
  return input;
}

describe("SDK endpoint manifest", () => {
  it("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(16);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("POST /createsnapshot");
    expect(keys).toContain("DELETE /tags/{ResourceArn}#tagKeys");
  });

  it("builds region-scoped base URLs", () => {
    expect(baseUrlForRegion()).toBe("https://simspaceweaver.us-east-1.amazonaws.com");
    expect(baseUrlForRegion("eu-west-1")).toBe("https://simspaceweaver.eu-west-1.amazonaws.com");
  });
});

describe("SDK client", () => {
  it("posts a JSON body and sends the authorization header", async () => {
    const res = await client().createSnapshot({
      Simulation: "MySim",
      Destination: { BucketName: "bucket", ObjectKeyPrefix: "prefix" },
    });
    expect(res).toEqual({ Snapshot: "created" });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.path).toBe("/createsnapshot");
    expect(last?.authorization).toBe("AWS4-HMAC-SHA256 Credential=test");
    expect(last?.body).toEqual({
      Simulation: "MySim",
      Destination: { BucketName: "bucket", ObjectKeyPrefix: "prefix" },
    });
  });

  it("sends query parameters for a parameterized GET", async () => {
    const res = await client().describeSimulation({ simulation: "MySim" });
    expect(res).toEqual({ Name: "MySim", Status: "STARTED", TargetStatus: "STARTED" });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.query).toBe("?simulation=MySim");
  });

  it("forwards pagination parameters on list operations", async () => {
    const res = await client().listSimulations({ maxResults: 5, nextToken: "abc" });
    expect(res).toEqual({ Simulations: [{ Name: "MySim", Status: "STARTED" }] });
    const last = recorded[recorded.length - 1];
    expect(last?.query).toBe("?maxResults=5&nextToken=abc");
  });

  it("encodes path parameters and repeats array query values", async () => {
    const tags = await client().listTagsForResource(ARN);
    expect(tags).toEqual({ Tags: { env: "test" } });
    expect(recorded[recorded.length - 1]?.path).toBe(`/tags/${encodeURIComponent(ARN)}`);

    const untagged = await client().untagResource(ARN, ["env", "team"]);
    expect(untagged).toEqual({ untagged: true });
    const last = recorded[recorded.length - 1];
    expect(last?.method).toBe("DELETE");
    expect(last?.query).toBe("?tagKeys=env&tagKeys=team");
  });

  it("rejects empty path parameters before issuing a request", async () => {
    await expect(client().listTagsForResource("")).rejects.toThrow("Empty path parameter");
  });

  it("surfaces HTTP errors as ApiError", async () => {
    const error = await client()
      .listTagsForResource(FORBIDDEN_ARN)
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
  });
});

describe("MCP server", () => {
  it("exposes one tool per SDK endpoint with strict schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse(sampleInput(entry)).success).toBe(true);
    }
  });

  it("rejects unknown parameters and missing path parameters", () => {
    const listTags = MCP_TOOLS.find((entry) => entry.name === "listTagsForResource");
    expect(listTags?.inputSchema.safeParse({}).success).toBe(false);
    expect(listTags?.inputSchema.safeParse({ ResourceArn: ARN, extra: 1 }).success).toBe(false);
    const untag = MCP_TOOLS.find((entry) => entry.name === "untagResource");
    expect(untag?.inputSchema.safeParse({ ResourceArn: ARN, tagKeys: [] }).success).toBe(false);
  });

  it("executes a tool handler through the SDK client", async () => {
    const res = await callTool("describeSimulation", { simulation: "MySim" }, client());
    expect(res).toEqual({ Name: "MySim", Status: "STARTED", TargetStatus: "STARTED" });
  });

  it("runs tools through the server facade", async () => {
    const mcp = createMcpServer({ baseUrl });
    const res = await mcp.call("listSimulations", { maxResults: 1 });
    expect(res).toEqual({ Simulations: [{ Name: "MySim", Status: "STARTED" }] });
    expect(recorded[recorded.length - 1]?.query).toBe("?maxResults=1");
  });

  it("throws for unknown tools", async () => {
    const mcp = createMcpServer({ baseUrl });
    await expect(mcp.call("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
  });
});
