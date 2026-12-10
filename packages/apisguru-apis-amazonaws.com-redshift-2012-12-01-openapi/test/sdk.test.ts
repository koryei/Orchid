import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import {
  MCP_TOOLS,
  RedshiftClient,
  SDK_ENDPOINTS,
  appendParams,
  createMcpServer,
  createMcpTools,
  humanizeAction,
  listMcpToolManifest,
  sanitizeHeaderValue,
  type McpTool,
} from "../src/index.ts";

const SPEC_PATH = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-amazonaws.com-redshift-2012-12-01-openapi.json"
);

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

type FetchLike = (input: URL | RequestInfo, init?: RequestInit) => Promise<Response>;

function asFetch(impl: FetchLike): typeof globalThis.fetch {
  return impl as unknown as typeof globalThis.fetch;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function xmlResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "text/xml" },
  });
}

interface ClientHarness {
  readonly client: RedshiftClient;
  readonly captured: CapturedRequest[];
}

function makeClient(
  responses: Array<() => Response>,
  options: { baseUrl?: string; maxRetries?: number; baseDelayMs?: number; authHeader?: string } = {}
): ClientHarness {
  const captured: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    captured.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)];
    index += 1;
    if (!next) {
      throw new Error("no response configured");
    }
    return next();
  };
  const client = new RedshiftClient({
    baseUrl: options.baseUrl ?? "https://redshift.us-east-1.amazonaws.com",
    fetch: asFetch(fetchImpl),
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 1,
    getAuthHeader: options.authHeader ? () => options.authHeader : undefined,
  });
  return { client, captured };
}

function tool(tools: McpTool[], method: string, action: string): McpTool {
  const found = tools.find((entry) => entry.method === method && entry.path === `/#Action=${action}`);
  if (!found) {
    throw new Error(`missing MCP tool for ${method} ${action}`);
  }
  return found;
}

function specEndpointKeys(): string[] {
  const doc = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of methods) {
      if (ops[m] && typeof ops[m] === "object") {
        keys.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  return keys;
}

describe("SDK_ENDPOINTS parity", () => {
  test("covers 100% of the OpenAPI spec (METHOD, path) pairs", () => {
    const expected = specEndpointKeys();
    const actual = new Set(SDK_ENDPOINTS.map((e) => `${e.method.toUpperCase()} ${e.path}`));
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.filter((key) => !actual.has(key))).toEqual([]);
  });

  test("declares unique operationIds", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("MCP_TOOLS parity", () => {
  test("covers 100% of the OpenAPI spec (METHOD, path) pairs with Zod schemas and handlers", () => {
    const expected = specEndpointKeys();
    const actual = new Set(MCP_TOOLS.map((t) => `${t.method.toUpperCase()} ${t.path}`));
    expect(expected.filter((key) => !actual.has(key))).toEqual([]);
    for (const mcpTool of MCP_TOOLS) {
      expect(typeof mcpTool.inputSchema.safeParse).toBe("function");
      expect(typeof mcpTool.handler).toBe("function");
    }
  });

  test("manifest mirrors the tool list", () => {
    const manifest = listMcpToolManifest();
    expect(manifest.length).toBe(MCP_TOOLS.length);
    expect(manifest[0]?.path.startsWith("/#Action=")).toBe(true);
  });
});

describe("RedshiftClient", () => {
  test("GET sends Action and Version as query parameters", async () => {
    const { client, captured } = makeClient([() => jsonResponse({ Clusters: [] })]);
    const result = await client.actions.DescribeClusters.get({ MaxRecords: 5 });
    const url = new URL(captured[0]?.url ?? "");
    expect(captured[0]?.method).toBe("GET");
    expect(url.searchParams.get("Action")).toBe("DescribeClusters");
    expect(url.searchParams.get("Version")).toBe("2012-12-01");
    expect(url.searchParams.get("MaxRecords")).toBe("5");
    expect(result.status).toBe(200);
    expect(result.json).toEqual({ Clusters: [] });
  });

  test("POST sends a form-encoded body with Action and Version", async () => {
    const { client, captured } = makeClient([
      () => xmlResponse("<CreateClusterResponse><ClusterIdentifier>demo</ClusterIdentifier></CreateClusterResponse>"),
    ]);
    const result = await client.actions.CreateCluster.post({ ClusterIdentifier: "demo", NumberOfNodes: 2 });
    const body = new URLSearchParams(captured[0]?.body ?? "");
    expect(captured[0]?.method).toBe("POST");
    expect(captured[0]?.headers.get("content-type")).toContain("application/x-www-form-urlencoded");
    expect(body.get("Action")).toBe("CreateCluster");
    expect(body.get("Version")).toBe("2012-12-01");
    expect(body.get("ClusterIdentifier")).toBe("demo");
    expect(body.get("NumberOfNodes")).toBe("2");
    expect(result.text).toContain("<ClusterIdentifier>demo</ClusterIdentifier>");
    expect(result.json).toBeUndefined();
  });

  test("array parameters are expanded as member lists", () => {
    const params = new URLSearchParams();
    appendParams(params, { TagKeys: ["owner", "env"], Skip: undefined, Marker: "abc" });
    expect(params.getAll("TagKeys.member.1")).toEqual(["owner"]);
    expect(params.getAll("TagKeys.member.2")).toEqual(["env"]);
    expect(params.has("Skip")).toBe(false);
    expect(params.get("Marker")).toBe("abc");
  });

  test("retries 503 responses and then succeeds", async () => {
    let calls = 0;
    const { client, captured } = makeClient([
      () => {
        calls += 1;
        return calls === 1
          ? new Response("<Error><Code>ServiceUnavailable</Code></Error>", { status: 503, headers: { "Retry-After": "0" } })
          : xmlResponse("<Ok/>");
      },
    ]);
    const result = await client.call("GET", "DescribeClusters");
    expect(captured.length).toBe(2);
    expect(result.status).toBe(200);
    expect(result.text).toBe("<Ok/>");
  });

  test("honors 429 Retry-After and then succeeds", async () => {
    let calls = 0;
    const { client, captured } = makeClient([
      () => {
        calls += 1;
        return calls === 1
          ? new Response("<Error><Code>Throttling</Code></Error>", { status: 429, headers: { "Retry-After": "0" } })
          : jsonResponse({ ok: true });
      },
    ]);
    const result = await client.call("POST", "ModifyCluster", { params: { ClusterIdentifier: "c1" } });
    expect(captured.length).toBe(2);
    expect(result.json).toEqual({ ok: true });
  });

  test("throws a RedshiftApiError with parsed code and request id", async () => {
    const { client } = makeClient(
      [
        () =>
          xmlResponse(
            "<ErrorResponse><Error><Code>ClusterNotFound</Code><Message>nope</Message></Error><RequestId>req-1</RequestId></ErrorResponse>",
            404
          ),
      ],
      { maxRetries: 0 }
    );
    await expect(client.actions.DeleteCluster.get({ ClusterIdentifier: "missing" })).rejects.toMatchObject({
      name: "RedshiftApiError",
      status: 404,
      code: "ClusterNotFound",
      requestId: "req-1",
    });
  });

  test("injects the Authorization header from the auth hook", async () => {
    const { client, captured } = makeClient([() => xmlResponse("<Ok/>")], { authHeader: "AWS4-HMAC-SHA256 Credential=abc" });
    await client.call("GET", "DescribeStorage");
    expect(captured[0]?.headers.get("authorization")).toBe("AWS4-HMAC-SHA256 Credential=abc");
  });

  test("rejects header values containing CRLF", () => {
    expect(() => sanitizeHeaderValue("ok")).not.toThrow();
    expect(() => sanitizeHeaderValue("bad\r\nInjected: 1")).toThrow();
  });

  test("rejects unsupported base URL protocols", () => {
    expect(() => new RedshiftClient({ baseUrl: "ftp://redshift.example.com" })).toThrow();
  });
});

describe("MCP handlers", () => {
  test("GET tool handler executes the SDK call and returns the result envelope", async () => {
    const { client, captured } = makeClient([() => xmlResponse("<DataShares/>")]);
    const tools = createMcpTools(client);
    const mcpTool = tool(tools, "GET", "DescribeDataShares");
    const result = await mcpTool.handler({ params: { MaxRecords: 10 } });
    const url = new URL(captured[0]?.url ?? "");
    expect(url.searchParams.get("Action")).toBe("DescribeDataShares");
    expect(result.action).toBe("DescribeDataShares");
    expect(result.path).toBe("/#Action=DescribeDataShares");
    expect(result.status).toBe(200);
    expect(result.body).toBe("<DataShares/>");
    expect(client.baseUrl).toBe("https://redshift.us-east-1.amazonaws.com");
  });

  test("POST tool handler sends a form body", async () => {
    const { client, captured } = makeClient([() => jsonResponse({ ClusterIdentifier: "c1" })]);
    const tools = createMcpTools(client);
    const mcpTool = tool(tools, "POST", "PauseCluster");
    const result = await mcpTool.handler({ params: { ClusterIdentifier: "c1" } });
    const body = new URLSearchParams(captured[0]?.body ?? "");
    expect(captured[0]?.method).toBe("POST");
    expect(body.get("Action")).toBe("PauseCluster");
    expect(body.get("ClusterIdentifier")).toBe("c1");
    expect(result.json).toEqual({ ClusterIdentifier: "c1" });
    expect(client.actions.PauseCluster).toBeDefined();
  });

  test("input schema rejects invalid parameter values", () => {
    const mcpTool = tool(MCP_TOOLS, "GET", "DescribeTags");
    expect(mcpTool.inputSchema.safeParse({ params: { ResourceName: "arn:aws:redshift:x" } }).success).toBe(true);
    expect(mcpTool.inputSchema.safeParse({ params: { Handler: () => 1 } }).success).toBe(false);
    expect(mcpTool.inputSchema.safeParse({ query: { Marker: { nested: true } } }).success).toBe(false);
  });

  test("server dispatches tools by name and rejects unknown tools", async () => {
    const server = createMcpServer({
      baseUrl: "https://redshift.us-east-1.amazonaws.com",
      fetch: asFetch(async () => xmlResponse("<Ok/>")),
    });
    expect(server.listTools().length).toBe(MCP_TOOLS.length);
    const result = await server.callTool("redshift_get_DescribeClusters", {});
    expect(result.status).toBe(200);
    await expect(server.callTool("redshift_get_NotARealAction", {})).rejects.toThrow("Unknown MCP tool");
  });

  test("humanizes action names", () => {
    expect(humanizeAction("CreateCluster")).toBe("Create Cluster");
    expect(humanizeAction("DescribeDataSharesForConsumer")).toBe("Describe Data Shares For Consumer");
  });
});
