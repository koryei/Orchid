import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  QuickSightClient,
  QuickSightError,
  SDK_ENDPOINTS,
  buildPath,
  buildUrl,
  createClient,
  pathParamNames,
  splitPath,
  subresources,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, listTools } from "../src/mcp";

const SPEC = path.join(
  process.cwd(),
  "specs",
  "valid",
  "apisguru-apis-amazonaws.com-quicksight-2018-04-01-openapi.json"
);
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface Captured {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

function mockClient(status = 200, responseBody = '{"ok":true}'): { client: QuickSightClient; calls: Captured[] } {
  const calls: Captured[] = [];
  const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const request = input instanceof Request ? input : new Request(input, init);
    calls.push({
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers),
      body: init?.body ? String(init.body) : undefined,
    });
    return new Response(responseBody, {
      status,
      headers: { "content-type": "application/json", "x-amzn-requestid": "req-1" },
    });
  }) as typeof fetch;
  return { client: new QuickSightClient({ baseUrl: "https://quicksight.us-east-1.amazonaws.com", fetch: fakeFetch }), calls };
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
    const missing = spec.filter((e) => !sdkKeys.has(`${e.method} ${e.path}`));
    expect(missing).toEqual([]);
    expect(SDK_ENDPOINTS.length).toBe(spec.length);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
    const specIds = new Set(spec.map((e) => e.operationId));
    for (const endpoint of SDK_ENDPOINTS) expect(specIds.has(endpoint.operationId)).toBe(true);
  });

  test("splits path templates from subresource fragments", () => {
    expect(splitPath("/accounts/{AwsAccountId}/analyses/{AnalysisId}")).toEqual({
      template: "/accounts/{AwsAccountId}/analyses/{AnalysisId}",
      fragment: "",
    });
    expect(splitPath("/resources/{ResourceArn}/tags#keys")).toEqual({
      template: "/resources/{ResourceArn}/tags",
      fragment: "keys",
    });
    expect(pathParamNames("/accounts/{AwsAccountId}/namespaces/{Namespace}/groups/{GroupName}")).toEqual([
      "AwsAccountId",
      "Namespace",
      "GroupName",
    ]);
  });

  test("classifies subresources as query members", () => {
    expect(subresources("/resources/{ResourceArn}/tags#keys")).toEqual([{ name: "keys", value: "" }]);
    expect(subresources("/accounts/{AwsAccountId}/dashboards/{DashboardId}/embed-url#creds-type")).toEqual([
      { name: "creds-type", value: "" },
    ]);
    expect(subresources("/accounts/{AwsAccountId}/settings")).toEqual([]);
  });

  test("builds URLs with encoded path params and query strings", () => {
    const endpoint = SDK_ENDPOINTS.find((e) => e.operationId === "DescribeAnalysis");
    if (!endpoint) throw new Error("DescribeAnalysis endpoint missing");
    const url = buildUrl("https://quicksight.us-east-1.amazonaws.com", endpoint, {
      pathParams: { AwsAccountId: "123456789012", AnalysisId: "my analysis" },
      query: { "max-results": 10, "next-token": undefined },
    });
    expect(url.toString()).toBe(
      "https://quicksight.us-east-1.amazonaws.com/accounts/123456789012/analyses/my%20analysis?max-results=10"
    );
    expect(buildPath("/accounts/{AwsAccountId}", { AwsAccountId: "1" })).toBe("/accounts/1");
    expect(() => buildPath("/accounts/{AwsAccountId}", {})).toThrow("Missing path parameter: AwsAccountId");
  });
});

describe("QuickSightClient mock HTTP behaviour", () => {
  test("PUT CreateIngestion sends a JSON body and path params", async () => {
    const { client, calls } = mockClient(201, '{"IngestionId":"ing-1"}');
    const result = await client.put("CreateIngestion", {
      pathParams: { AwsAccountId: "123456789012", DataSetId: "ds-1", IngestionId: "ing-1" },
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ IngestionType: "FULL_REFRESH" }),
    });
    expect(result.status).toBe(201);
    expect(result.operationId).toBe("CreateIngestion");
    expect(calls.length).toBe(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(
      "https://quicksight.us-east-1.amazonaws.com/accounts/123456789012/data-sets/ds-1/ingestions/ing-1"
    );
    expect(calls[0]?.body).toBe('{"IngestionType":"FULL_REFRESH"}');
    expect(calls[0]?.headers["content-type"]).toBe("application/json");
  });

  test("GET ListDashboards surfaces response headers and body", async () => {
    const { client, calls } = mockClient(200, '{"DashboardSummaryList":[]}');
    const result = await client.get("ListDashboards", {
      pathParams: { AwsAccountId: "123456789012" },
      query: { "max-results": 5 },
    });
    expect(calls[0]?.method).toBe("GET");
    expect(result.headers["x-amzn-requestid"]).toBe("req-1");
    expect(result.body).toBe('{"DashboardSummaryList":[]}');
    expect(result.ok).toBe(true);
    expect(calls[0]?.url.endsWith("?max-results=5")).toBe(true);
  });

  test("DELETE DeleteNamespace handles an empty 204 response", async () => {
    const { client, calls } = mockClient(204, "");
    const result = await client.del("DeleteNamespace", {
      pathParams: { AwsAccountId: "123456789012", Namespace: "default" },
    });
    expect(calls[0]?.url).toBe("https://quicksight.us-east-1.amazonaws.com/accounts/123456789012/namespaces/default");
    expect(result.status).toBe(204);
    expect(result.body).toBe("");
  });

  test("POST SearchDashboards serialises the search body", async () => {
    const { client, calls } = mockClient(200, '{"DashboardSummaryList":[]}');
    await client.post("SearchDashboards", {
      pathParams: { AwsAccountId: "123456789012" },
      body: JSON.stringify({ Filters: [], MaxResults: 3 }),
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"Filters":[],"MaxResults":3}');
  });

  test("callOrThrow raises QuickSightError for 4xx responses", async () => {
    const { client } = mockClient(404, '{"Message":"Resource not found"}');
    const error = await client
      .callOrThrow("DescribeDashboard", { pathParams: { AwsAccountId: "123456789012", DashboardId: "d-1" } })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(QuickSightError);
    if (error instanceof QuickSightError) {
      expect(error.status).toBe(404);
      expect(error.operationId).toBe("DescribeDashboard");
      expect(error.body).toContain("Resource not found");
    }
  });

  test("createClient defaults to the QuickSight regional base URL", () => {
    const client = createClient();
    expect(client.baseUrl).toBe("https://quicksight.us-east-1.amazonaws.com");
    expect(client.url("ListNamespaces", { pathParams: { AwsAccountId: "1" } }).toString()).toBe(
      "https://quicksight.us-east-1.amazonaws.com/accounts/1/namespaces"
    );
  });

  test("aborts requests through AbortSignal", async () => {
    const controller = new AbortController();
    const { client } = mockClient();
    controller.abort();
    const outcome = await client
      .get("ListNamespaces", { pathParams: { AwsAccountId: "1" }, signal: controller.signal })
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

  test("rejects invalid input through the Zod schema", () => {
    const tool = MCP_TOOLS.find((t) => t.name === "DescribeAnalysis");
    if (!tool) throw new Error("DescribeAnalysis tool missing");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ awsAccountId: "123456789012", analysisId: "a-1" }).success).toBe(true);
  });

  test("handler performs a real request through the injected client", async () => {
    const { client, calls } = mockClient(200, '{"AnalysisId":"a-1"}');
    const server = createMcpServer({ client });
    const result = await server.callTool("DescribeAnalysis", {
      awsAccountId: "123456789012",
      analysisId: "a-1",
    });
    expect(calls.length).toBe(1);
    expect(calls[0]?.url).toBe("https://quicksight.us-east-1.amazonaws.com/accounts/123456789012/analyses/a-1");
    expect(result.body).toBe('{"AnalysisId":"a-1"}');
  });

  test("handler serialises object bodies and defaults the content type", async () => {
    const { client, calls } = mockClient(200, '{"IngestionId":"ing-1"}');
    const server = createMcpServer({ client });
    await server.callTool("CreateIngestion", {
      awsAccountId: "123456789012",
      dataSetId: "ds-1",
      ingestionId: "ing-1",
      body: { IngestionType: "INCREMENTAL_REFRESH" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe('{"IngestionType":"INCREMENTAL_REFRESH"}');
    expect(calls[0]?.headers["content-type"]).toBe("application/json");
  });

  test("handler maps subresource fragments into the query string", async () => {
    const { client, calls } = mockClient(200, "{}");
    const server = createMcpServer({ client });
    await server.callTool("UntagResource", { resourceArn: "arn:aws:quicksight:x", keys: "k1" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://quicksight.us-east-1.amazonaws.com/resources/arn%3Aaws%3Aquicksight%3Ax/tags?keys=k1"
    );
  });

  test("unknown tools fail loudly", async () => {
    const { client } = mockClient();
    const server = createMcpServer({ client });
    await expect(server.callTool("Nope", {})).rejects.toThrow("Unknown MCP tool: Nope");
  });

  test("listTools describes every tool", () => {
    const described = listTools();
    expect(described.length).toBe(MCP_TOOLS.length);
    for (const descriptor of described) expect(descriptor.description.length).toBeGreaterThan(0);
  });
});
