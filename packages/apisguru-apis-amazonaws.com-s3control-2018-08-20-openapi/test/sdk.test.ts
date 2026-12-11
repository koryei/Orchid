import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ApiError,
  SDK_ENDPOINTS,
  buildPath,
  buildUrl,
  createClient,
  members,
  pathParamNames,
  splitPath,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, listTools } from "../src/mcp";

const SPEC = path.join(process.cwd(), "specs", "valid", "apisguru-apis-amazonaws.com-s3control-2018-08-20-openapi.json");
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface Captured {
  method: string;
  pathname: string;
  search: string;
  headers: Record<string, string>;
  body: string;
}

const calls: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      calls.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        headers: Object.fromEntries(request.headers),
        body,
      });
      if (url.pathname.includes("missing")) {
        return new Response("<Error><Code>NoSuchBucket</Code></Error>", { status: 404 });
      }
      return new Response("<Ok/>", { status: 200, headers: { "content-type": "text/xml", etag: "etag-1" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function reset(): void {
  calls.length = 0;
}

function specEndpoints(): Array<{ method: string; path: string; operationId: string }> {
  const doc = JSON.parse(readFileSync(SPEC, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string } | undefined>>;
  };
  const out: Array<{ method: string; path: string; operationId: string }> = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of METHODS) {
      const op = ops[m];
      if (op) out.push({ method: m.toUpperCase(), path: p, operationId: op.operationId ?? `${m}_${p}` });
    }
  }
  return out;
}

describe("SDK_ENDPOINTS manifest", () => {
  test("covers 100% of the OpenAPI operations with no duplicates", () => {
    const spec = specEndpoints();
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(spec.filter((e) => !sdkKeys.has(`${e.method} ${e.path}`))).toEqual([]);
    expect(SDK_ENDPOINTS.length).toBe(spec.length);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
    const specIds = new Set(spec.map((e) => e.operationId));
    for (const endpoint of SDK_ENDPOINTS) expect(specIds.has(endpoint.operationId)).toBe(true);
  });

  test("splits path templates from subresource fragments", () => {
    expect(splitPath("/v20180820/accesspoint/{name}#x-amz-account-id")).toEqual({
      template: "/v20180820/accesspoint/{name}",
      fragment: "x-amz-account-id",
    });
    expect(splitPath("/v20180820/bucket/{name}")).toEqual({ template: "/v20180820/bucket/{name}", fragment: "" });
    expect(pathParamNames("/v20180820/jobs/{id}/tagging#x-amz-account-id")).toEqual(["id"]);
  });

  test("classifies members as header or query", () => {
    const parsed = members("/v20180820/jobs/{id}/priority#x-amz-account-id&priority");
    expect(parsed.map((m) => m.name)).toEqual(["x-amz-account-id", "priority"]);
    expect(parsed.map((m) => m.header)).toEqual([true, false]);
    expect(members("/v20180820/bucket/{name}")).toEqual([]);
  });

  test("builds URLs with encoded path params and query members", () => {
    const endpoint = SDK_ENDPOINTS.find((e) => e.operationId === "GetJobTagging");
    if (!endpoint) throw new Error("GetJobTagging endpoint missing");
    const url = buildUrl("https://s3-control.us-east-1.amazonaws.com", endpoint, {
      pathParams: { id: "job 1/2" },
      query: { maxResults: 10, skipped: undefined },
    });
    expect(url.toString()).toBe("https://s3-control.us-east-1.amazonaws.com/v20180820/jobs/job%201/2/tagging?maxResults=10");
    expect(buildPath("/v20180820/bucket/{name}", { name: "outpost-bucket" })).toBe("/v20180820/bucket/outpost-bucket");
    expect(() => buildPath("/v20180820/bucket/{name}", {})).toThrow("Missing path parameter: name");
  });

  test("createClient defaults to the regional S3 Control endpoint", () => {
    const client = createClient();
    expect(client.baseUrl).toBe("https://s3-control.us-east-1.amazonaws.com");
    expect(client.url("ListAccessPoints").toString()).toBe("https://s3-control.us-east-1.amazonaws.com/v20180820/accesspoint");
  });
});

describe("S3ControlClient against a local mock HTTP server", () => {
  test("runs every request scenario and reports all mismatches", async () => {
    const problems: string[] = [];
    const check = (label: string, actual: unknown, expected: unknown): void => {
      const a = JSON.stringify(actual);
      const e = JSON.stringify(expected);
      if (a !== e) problems.push(`${label} got ${a} want ${e}`);
    };
    const scenario = async (label: string, run: () => Promise<void>): Promise<void> => {
      try {
        reset();
        await run();
      } catch (err) {
        problems.push(`${label} threw ${err instanceof Error ? err.message : String(err)}`);
      }
    };

    await scenario("createAccessPoint", async () => {
      const client = createClient({ baseUrl });
      const result = await client.put("CreateAccessPoint", {
        pathParams: { name: "my-ap" },
        query: { "x-amz-account-id": "123456789012" },
        headers: { "content-type": "text/xml" },
        body: "<CreateAccessPointConfiguration/>",
      });
      check("createAccessPoint.status", result.status, 200);
      check("createAccessPoint.operationId", result.operationId, "CreateAccessPoint");
      check("createAccessPoint.count", calls.length, 1);
      check("createAccessPoint.method", calls[0]?.method, "PUT");
      check("createAccessPoint.pathname", calls[0]?.pathname, "/v20180820/accesspoint/my-ap");
      check("createAccessPoint.accountHeader", calls[0]?.headers["x-amz-account-id"], "123456789012");
      check("createAccessPoint.body", calls[0]?.body, "<CreateAccessPointConfiguration/>");
    });

    await scenario("listRegionalBuckets", async () => {
      const client = createClient({ baseUrl });
      const result = await client.get("ListRegionalBuckets", {
        query: { "x-amz-account-id": "123456789012", maxResults: 5 },
        headers: { "x-amz-outpost-id": "op-123" },
      });
      check("listRegionalBuckets.method", calls[0]?.method, "GET");
      check("listRegionalBuckets.pathname", calls[0]?.pathname, "/v20180820/bucket");
      check("listRegionalBuckets.search", calls[0]?.search, "?maxResults=5");
      check("listRegionalBuckets.accountHeader", calls[0]?.headers["x-amz-account-id"], "123456789012");
      check("listRegionalBuckets.outpostHeader", calls[0]?.headers["x-amz-outpost-id"], "op-123");
      check("listRegionalBuckets.body", result.body, "<Ok/>");
      check("listRegionalBuckets.etag", result.headers.etag, "etag-1");
    });

    await scenario("deletePublicAccessBlock", async () => {
      const client = createClient({ baseUrl });
      const result = await client.del("DeletePublicAccessBlock", {
        query: { "x-amz-account-id": "123456789012" },
      });
      check("deletePublicAccessBlock.method", calls[0]?.method, "DELETE");
      check("deletePublicAccessBlock.pathname", calls[0]?.pathname, "/v20180820/configuration/publicAccessBlock");
      check("deletePublicAccessBlock.accountHeader", calls[0]?.headers["x-amz-account-id"], "123456789012");
      check("deletePublicAccessBlock.status", result.status, 200);
    });

    await scenario("submitRoutes", async () => {
      const client = createClient({ baseUrl });
      await client.patch("SubmitMultiRegionAccessPointRoutes", {
        pathParams: { mrap: "arn:aws:s3::123456789012:accesspoint/mrap" },
        query: { "x-amz-account-id": "123456789012" },
        body: "<SubmitMultiRegionAccessPointRoutesRequest/>",
      });
      check("submitRoutes.method", calls[0]?.method, "PATCH");
      check(
        "submitRoutes.pathname",
        calls[0]?.pathname,
        "/v20180820/mrap/instances/arn%3Aaws%3As3%3A%3A123456789012%3Aaccesspoint/mrap/routes"
      );
      check("submitRoutes.body", calls[0]?.body, "<SubmitMultiRegionAccessPointRoutesRequest/>");
    });

    await scenario("updateJobPriority", async () => {
      const client = createClient({ baseUrl });
      await client.post("UpdateJobPriority", {
        pathParams: { id: "job-123" },
        query: { "x-amz-account-id": "123456789012", priority: 10 },
      });
      check("updateJobPriority.method", calls[0]?.method, "POST");
      check("updateJobPriority.pathname", calls[0]?.pathname, "/v20180820/jobs/job-123/priority");
      check("updateJobPriority.search", calls[0]?.search, "?priority=10");
      check("updateJobPriority.accountHeader", calls[0]?.headers["x-amz-account-id"], "123456789012");
    });

    if (problems.length > 0) throw new Error(problems.join(" | "));
    expect(problems).toEqual([]);
  });

  test("callOrThrow raises ApiError for an error response", async () => {
    reset();
    const client = createClient({ baseUrl });
    const error = await client.callOrThrow("GetBucket", { pathParams: { name: "missing" } }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.operationId).toBe("GetBucket");
      expect(error.body).toContain("NoSuchBucket");
    }
  });

  test("aborts requests through AbortSignal", async () => {
    reset();
    const client = createClient({ baseUrl });
    const controller = new AbortController();
    controller.abort();
    const outcome = await client
      .get("ListAccessPoints", { signal: controller.signal })
      .then(() => "resolved")
      .catch(() => "aborted");
    expect(outcome).toBe("aborted");
  });
});

describe("MCP tool surface", () => {
  test("exposes one strict Zod tool per endpoint with an executable handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.method).toBe("string");
      expect(typeof tool.path).toBe("string");
    }
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    for (const endpoint of specEndpoints()) expect(toolKeys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
  });

  test("rejects invalid input through the generated Zod schema", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "GetAccessPoint");
    if (!tool) throw new Error("GetAccessPoint tool missing");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ name: "my-ap" }).success).toBe(true);
  });

  test("handler performs a real request through the mock server", async () => {
    reset();
    const mcp = createMcpServer({ client: createClient({ baseUrl }) });
    const result = await mcp.callTool("GetAccessPoint", {
      name: "my-ap",
      xAmzAccountId: "123456789012",
      query: { extra: "value" },
    });
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.pathname).toBe("/v20180820/accesspoint/my-ap");
    expect(calls[0]?.headers["x-amz-account-id"]).toBe("123456789012");
    expect(calls[0]?.search).toBe("?extra=value");
    expect(result.body).toBe("<Ok/>");
  });

  test("handler maps path params and body for a PUT tool", async () => {
    reset();
    const mcp = createMcpServer({ client: createClient({ baseUrl }) });
    await mcp.callTool("PutBucketPolicy", {
      name: "outpost-bucket",
      xAmzAccountId: "123456789012",
      body: "<Policy/>",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.pathname).toBe("/v20180820/bucket/outpost-bucket/policy");
    expect(calls[0]?.headers["x-amz-account-id"]).toBe("123456789012");
    expect(calls[0]?.body).toBe("<Policy/>");
  });

  test("unknown tools fail loudly", async () => {
    const mcp = createMcpServer({ client: createClient({ baseUrl }) });
    await expect(mcp.callTool("Nope", {})).rejects.toThrow("Unknown MCP tool: Nope");
  });

  test("listTools describes every tool", () => {
    const described = listTools();
    expect(described.length).toBe(MCP_TOOLS.length);
    for (const descriptor of described) expect(descriptor.description.length).toBeGreaterThan(0);
  });
});
