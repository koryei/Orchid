import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BigQueryApi,
  SDK_ENDPOINTS,
  buildQuery,
  createClient,
  encodePathValue,
  expandPath,
} from "../src/client.js";
import { MCP_TOOLS, callTool, getTool, listTools } from "../src/mcp.js";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
  signal: AbortSignal | null;
}

type Responder = (request: CapturedRequest) => Response | Promise<Response>;

function mockFetch(responder: Responder) {
  const calls: CapturedRequest[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers ?? {});
    const rawBody = init?.body;
    const body = typeof rawBody === "string" ? rawBody : null;
    const captured: CapturedRequest = {
      url,
      method: init?.method ?? "GET",
      headers,
      body,
      signal: init?.signal ?? null,
    };
    calls.push(captured);
    return responder(captured);
  };
  return { fetchImpl: fetchImpl as typeof fetch, calls };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("URL building", () => {
  test("expands path templates and encodes segments", () => {
    expect(
      expandPath("/projects/{projectId}/datasets/{datasetId}", {
        projectId: "my project",
        datasetId: "a b",
      })
    ).toBe("/projects/my%20project/datasets/a%20b");
  });

  test("preserves resource-name hierarchy while encoding each segment", () => {
    expect(encodePathValue("projects/p/datasets/d/tables/t")).toBe("projects/p/datasets/d/tables/t");
    expect(encodePathValue("projects/p/datasets/a b")).toBe("projects/p/datasets/a%20b");
  });

  test("rejects dot segments to block path traversal", () => {
    expect(() => encodePathValue("projects/../../admin")).toThrow(/illegal path segment "\.\."/);
  });

  test("throws when a path parameter is missing", () => {
    expect(() => expandPath("/projects/{projectId}/jobs/{jobId}", { projectId: "p" })).toThrow(
      /missing path parameter "jobId"/
    );
  });

  test("serializes query params, exploding arrays and dropping empty values", () => {
    const qs = buildQuery({
      maxResults: 10,
      all: false,
      stateFilter: ["done", "running"],
      pageToken: undefined,
      filter: null,
    });
    expect(qs).toBe("?maxResults=10&all=false&stateFilter=done&stateFilter=running");
    expect(buildQuery({})).toBe("");
  });
});

describe("SDK client", () => {
  test("GET /projects lists projects with query params", async () => {
    const { fetchImpl, calls } = mockFetch(() =>
      jsonResponse({ kind: "bigquery#projectList", projects: [{ id: "demo" }], totalItems: 1 })
    );
    const client: BigQueryApi = createClient({ fetch: fetchImpl, baseUrl: "https://example.test/bigquery/v2" });
    const res = await client.listProjects({ maxResults: 50 });

    expect(res.status).toBe(200);
    expect(res.data).toEqual({ kind: "bigquery#projectList", projects: [{ id: "demo" }], totalItems: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://example.test/bigquery/v2/projects?maxResults=50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("DELETE dataset encodes path params and query flags", async () => {
    const { fetchImpl, calls } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = createClient({ fetch: fetchImpl });
    await client.deleteDataset("proj", "set", { deleteContents: true });

    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://bigquery.googleapis.com/bigquery/v2/projects/proj/datasets/set?deleteContents=true"
    );
  });

  test("POST dataset sends a JSON body with content type", async () => {
    const { fetchImpl, calls } = mockFetch((req) =>
      jsonResponse({ kind: "bigquery#dataset", id: "proj:set", echoed: req.body })
    );
    const client = createClient({ fetch: fetchImpl });
    const payload = { datasetReference: { projectId: "proj", datasetId: "set" } };
    const res = await client.insertDataset("proj", payload);

    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
    expect(res.data).toEqual({ kind: "bigquery#dataset", id: "proj:set", echoed: JSON.stringify(payload) });
  });

  test("throws ApiError with status and parsed error body", async () => {
    const { fetchImpl } = mockFetch(() =>
      jsonResponse({ error: { code: 404, message: "Not found: Dataset" } }, 404)
    );
    const client = createClient({ fetch: fetchImpl });
    let caught: unknown;
    try {
      await client.getDataset("proj", "missing");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const error = caught as ApiError;
    expect(error.status).toBe(404);
    expect(error.method).toBe("GET");
    expect(error.path).toBe("/projects/proj/datasets/missing");
    expect(error.body).toEqual({ error: { code: 404, message: "Not found: Dataset" } });
  });

  test("uses async token provider and api key, forwards abort signal", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({ ok: true }));
    const controller = new AbortController();
    const client = createClient({
      fetch: fetchImpl,
      apiKey: "api-key",
      getAccessToken: async () => "token-123",
    });
    await client.getServiceAccount("proj", undefined, { signal: controller.signal });

    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.url).toContain("key=api-key");
    expect(calls[0]?.signal).toBe(controller.signal);
  });

  test("job query posts to /projects/{projectId}/queries and reads results", async () => {
    const { fetchImpl, calls } = mockFetch((req) => {
      if (req.url.includes("/queries/job-1")) {
        return jsonResponse({ jobComplete: true, totalRows: "2", rows: [{ f: [{ v: "1" }] }] });
      }
      return jsonResponse({ jobComplete: true, jobReference: { jobId: "job-1" } });
    });
    const client = createClient({ fetch: fetchImpl });
    const submitted = await client.query("proj", { query: "SELECT 1" });
    expect(submitted.data).toEqual({ jobComplete: true, jobReference: { jobId: "job-1" } });
    const results = await client.getQueryResults("proj", "job-1", { timeoutMs: 1000 });
    expect(results.data).toEqual({ jobComplete: true, totalRows: "2", rows: [{ f: [{ v: "1" }] }] });
    expect(calls[1]?.url).toContain("/projects/proj/queries/job-1?timeoutMs=1000");
  });

  test("raw media uploads bypass JSON serialization", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({ jobReference: { jobId: "abc" } }));
    const client = createClient({ fetch: fetchImpl });
    await client.insertJob("proj", undefined, {
      rawBody: '{"configuration":{}}',
      contentType: "application/octet-stream",
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.body).toBe('{"configuration":{}}');
  });

  test("every SDK_ENDPOINTS entry is a unique METHOD/path pair", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP server", () => {
  test("exposes exactly one tool per SDK endpoint", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect([...toolKeys].sort()).toEqual([...sdkKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("every tool has a strict schema and a resolvable descriptor", () => {
    const descriptors = listTools();
    expect(descriptors).toHaveLength(MCP_TOOLS.length);
    const tableTool = getTool("bigquery.tables.get");
    expect(tableTool).toBeDefined();
    const parsed = tableTool?.inputSchema.safeParse({ projectId: "p", datasetId: "d", tableId: "t" });
    expect(parsed?.success).toBe(true);
    const unknownKey = tableTool?.inputSchema.safeParse({
      projectId: "p",
      datasetId: "d",
      tableId: "t",
      bogus: 1,
    });
    expect(unknownKey?.success).toBe(false);
    const missingPath = tableTool?.inputSchema.safeParse({ projectId: "p" });
    expect(missingPath?.success).toBe(false);
  });

  test("handler executes the SDK call and forwards query and body", async () => {
    const { fetchImpl, calls } = mockFetch(() =>
      jsonResponse({ kind: "bigquery#tableDataInsertAllResponse", insertErrors: [] })
    );
    const client = createClient({ fetch: fetchImpl });
    const response = await callTool(
      "bigquery.tabledata.insertAll",
      {
        projectId: "p",
        datasetId: "d",
        tableId: "t",
        prettyPrint: false,
        body: { rows: [{ json: { id: 1 } }] },
      },
      client
    );

    expect(response.status).toBe(200);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://bigquery.googleapis.com/bigquery/v2/projects/p/datasets/d/tables/t/insertAll?prettyPrint=false"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ rows: [{ json: { id: 1 } }] });
  });

  test("array query params are exploded and unknown tools are rejected", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({ jobs: [] }));
    const client = createClient({ fetch: fetchImpl });
    await callTool("bigquery.jobs.list", { projectId: "p", stateFilter: ["done", "pending"] }, client);
    expect(calls[0]?.url).toBe(
      "https://bigquery.googleapis.com/bigquery/v2/projects/p/jobs?stateFilter=done&stateFilter=pending"
    );
    expect(getTool("bigquery.nope")).toBeUndefined();
    let caught: unknown;
    try {
      await callTool("bigquery.nope", {}, client);
    } catch (err) {
      caught = err;
    }
    expect(caught instanceof Error && caught.message).toBe('unknown MCP tool "bigquery.nope"');
  });

  test("IAM policy tools target the templated resource path", async () => {
    const { fetchImpl, calls } = mockFetch(() => jsonResponse({ version: 1, bindings: [] }));
    const client = createClient({ fetch: fetchImpl });
    await callTool(
      "bigquery.tables.setIamPolicy",
      { resource: "projects/p/datasets/d/tables/t", body: { policy: { version: 1 } } },
      client
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://bigquery.googleapis.com/bigquery/v2/projects/p/datasets/d/tables/t:setIamPolicy"
    );
  });
});
