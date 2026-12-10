import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TranscoderClient,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  CreateJobInput,
  CreateJobTemplateInput,
  DeleteJobTemplateInput,
  GetJobTemplateInput,
  ListJobTemplatesInput,
  ListJobsInput,
  createCreateJobTool,
  createDeleteJobTemplateTool,
  createGetJobTemplateTool,
  createListJobsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | null;
  headers: Record<string, string>;
}

const PARENT = "projects/demo-project/locations/europe-west1";
const TEMPLATE_NAME = `${PARENT}/jobTemplates/hls-template`;

const SAMPLE_TEMPLATE = {
  name: TEMPLATE_NAME,
  labels: { env: "test" },
  config: {
    inputs: [{ key: "input0", uri: "gs://bucket/inputs/file.mp4" }],
    output: { uri: "gs://bucket/outputs/" },
  },
};

const SAMPLE_JOB = {
  name: `${PARENT}/jobs/job-1`,
  state: "RUNNING",
  mode: "PROCESSING_MODE_INTERACTIVE",
  createTime: "2024-01-01T00:00:00Z",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headerRecord: Record<string, string> = {};
    new Headers(init?.headers ?? {}).forEach((value, key) => {
      headerRecord[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
      headers: headerRecord,
    });
    return queue.shift() ?? jsonResponse({ error: { message: "unexpected call" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS lists every Transcoder v1 operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "GET /v1/{parent}/jobTemplates",
      "POST /v1/{parent}/jobTemplates",
      "GET /v1/{parent}/jobs",
      "POST /v1/{parent}/jobs",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("transcoder_list_jobs")?.path).toBe("/v1/{parent}/jobs");
  });
});

describe("TranscoderClient", () => {
  test("getJobTemplate issues GET /v1/{name} with an encoded resource name", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TEMPLATE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getJobTemplate(TEMPLATE_NAME);

    expect(result.name).toBe(TEMPLATE_NAME);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://transcoder.googleapis.com");
    expect(url.pathname).toBe(`/v1/${TEMPLATE_NAME}`);
  });

  test("deleteJobTemplate sends allowMissing and shared query params", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new TranscoderClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.deleteJobTemplate(TEMPLATE_NAME, {
      allowMissing: true,
      params: { prettyPrint: true, quotaUser: "worker" },
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("allowMissing")).toBe("true");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("worker");
  });

  test("listJobTemplates forwards filter, orderBy, pageSize and pageToken", async () => {
    const mock = makeFetch([
      jsonResponse({ jobTemplates: [SAMPLE_TEMPLATE], nextPageToken: "next-token", unreachable: ["asia-east1"] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listJobTemplates(PARENT, {
      filter: "labels.env=test",
      orderBy: "name",
      pageSize: 25,
      pageToken: "token-1",
    });

    expect(result.jobTemplates?.length).toBe(1);
    expect(result.nextPageToken).toBe("next-token");
    expect(result.unreachable).toEqual(["asia-east1"]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${PARENT}/jobTemplates`);
    expect(url.searchParams.get("filter")).toBe("labels.env=test");
    expect(url.searchParams.get("orderBy")).toBe("name");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
  });

  test("createJobTemplate posts a JSON body with jobTemplateId", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TEMPLATE)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "ya29.token" });
    const result = await client.createJobTemplate(PARENT, { config: { output: { uri: "gs://out/" } } }, {
      jobTemplateId: "hls-template",
    });

    expect(result.name).toBe(TEMPLATE_NAME);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(call?.headers["authorization"]).toBe("Bearer ya29.token");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ config: { output: { uri: "gs://out/" } } });
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("jobTemplateId")).toBe("hls-template");
  });

  test("listJobs returns the job collection", async () => {
    const mock = makeFetch([jsonResponse({ jobs: [SAMPLE_JOB], nextPageToken: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listJobs(PARENT, { pageSize: 5 });

    expect(result.jobs?.[0]?.state).toBe("RUNNING");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/v1/${PARENT}/jobs`);
  });

  test("createJob posts the job definition", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_JOB)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createJob(PARENT, {
      inputUri: "gs://bucket/inputs/file.mp4",
      outputUri: "gs://bucket/outputs/",
      templateId: "preset/web-hd",
    });

    expect(result.name).toBe(`${PARENT}/jobs/job-1`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      inputUri: "gs://bucket/inputs/file.mp4",
      outputUri: "gs://bucket/outputs/",
      templateId: "preset/web-hd",
    });
  });

  test("retries a 429 response honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_TEMPLATE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getJobTemplate(TEMPLATE_NAME);

    expect(result.name).toBe(TEMPLATE_NAME);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { message: "unavailable" } }, 503),
      jsonResponse({ error: { message: "unavailable" } }, 503),
      jsonResponse({ error: { message: "unavailable" } }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getJobTemplate(TEMPLATE_NAME)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError without retrying on 404", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 404, message: "not found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getJobTemplate(TEMPLATE_NAME)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response body is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getJobTemplate(TEMPLATE_NAME)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects path traversal segments in resource names", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TEMPLATE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getJobTemplate("projects/p/locations/l/jobTemplates/../../secrets")).rejects.toThrow(
      "Path traversal segment rejected",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TEMPLATE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });

    await expect(client.getJobTemplate(TEMPLATE_NAME)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects non-http base URL protocols", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TEMPLATE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getJobTemplate(TEMPLATE_NAME)).rejects.toThrow("Unsupported protocol: file:");
  });
});

describe("MCP tool handlers", () => {
  test("transcoder_get_job_template handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TEMPLATE)]);
    const tool = createGetJobTemplateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: TEMPLATE_NAME });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as { name?: string };
    expect(result.name).toBe(TEMPLATE_NAME);
    expect(mock.calls.length).toBe(1);
  });

  test("transcoder_delete_job_template handler forwards allowMissing", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createDeleteJobTemplateTool({ fetch: mock.fetch });
    await tool.handler({ name: TEMPLATE_NAME, allowMissing: true });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("allowMissing")).toBe("true");
  });

  test("transcoder_list_jobs handler forwards pagination query", async () => {
    const mock = makeFetch([jsonResponse({ jobs: [SAMPLE_JOB] })]);
    const tool = createListJobsTool({ fetch: mock.fetch });
    const result = (await tool.handler({ parent: PARENT, query: { pageSize: 10, orderBy: "createTime" } })) as {
      jobs?: Array<{ name?: string }>;
    };

    expect(result.jobs?.[0]?.name).toBe(`${PARENT}/jobs/job-1`);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("orderBy")).toBe("createTime");
  });

  test("transcoder_create_job handler posts the validated body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_JOB)]);
    const tool = createCreateJobTool({ fetch: mock.fetch });
    await tool.handler({
      parent: PARENT,
      body: { inputUri: "gs://bucket/in.mp4", mode: "PROCESSING_MODE_BATCH", ttlAfterCompletionDays: 7 },
    });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      inputUri: "gs://bucket/in.mp4",
      mode: "PROCESSING_MODE_BATCH",
      ttlAfterCompletionDays: 7,
    });
  });

  test("schemas reject unknown properties and malformed resource names", () => {
    expect(GetJobTemplateInput.safeParse({ name: TEMPLATE_NAME, extra: 1 }).success).toBe(false);
    expect(GetJobTemplateInput.safeParse({ name: "not-a-resource" }).success).toBe(false);
    expect(DeleteJobTemplateInput.safeParse({ name: TEMPLATE_NAME }).success).toBe(true);
    expect(ListJobTemplatesInput.safeParse({ parent: "projects/p" }).success).toBe(false);
    expect(ListJobsInput.safeParse({ parent: PARENT, query: { pageSize: -1 } }).success).toBe(false);
    expect(
      CreateJobTemplateInput.safeParse({ parent: PARENT, jobTemplateId: "ab", body: {} }).success,
    ).toBe(false);
    expect(CreateJobInput.safeParse({ parent: PARENT, body: { ttlAfterCompletionDays: 120 } }).success).toBe(false);
    expect(CreateJobInput.safeParse({ parent: PARENT, body: { inputUri: "gs://a/b.mp4" } }).success).toBe(true);
  });
});
