import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
  type Job,
  type JobTemplate,
  type ListJobsResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const PARENT = "projects/demo/locations/us-central1";
const TEMPLATE_NAME = `${PARENT}/jobTemplates/tpl-1`;
const JOB_NAME = `${PARENT}/jobs/job-1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "GET /v1beta1/{parent}/jobTemplates",
      "POST /v1beta1/{parent}/jobTemplates",
      "GET /v1beta1/{parent}/jobs",
      "POST /v1beta1/{parent}/jobs",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("transcoder."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getJobTemplate encodes the resource name into the path", async () => {
    const template: JobTemplate = { name: TEMPLATE_NAME, config: { inputs: [] } };
    const { fetch, calls } = mockFetch(() => json(template));
    const client = new OrchidClient({ fetch });
    const result = await client.getJobTemplate(TEMPLATE_NAME);
    expect(result).toEqual(template);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://transcoder.googleapis.com");
    expect(url.pathname).toBe(`/v1beta1/${TEMPLATE_NAME}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listJobTemplates forwards pageSize and pageToken as query params", async () => {
    const payload = { jobTemplates: [{ name: TEMPLATE_NAME }], nextPageToken: "tok-2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    const result = await client.listJobTemplates(PARENT, { pageSize: 25, pageToken: "tok-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/jobTemplates`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok-1");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
  });

  test("createJobTemplate sends the JSON body and jobTemplateId", async () => {
    const body: JobTemplate = { config: { muxStreams: [{ key: "sd", container: "ts" }] } };
    const { fetch, calls } = mockFetch(() => json({ name: TEMPLATE_NAME }));
    const client = new OrchidClient({ fetch });
    const created = await client.createJobTemplate(PARENT, body, { jobTemplateId: "tpl-1" });
    expect(created.name).toBe(TEMPLATE_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("jobTemplateId")).toBe("tpl-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createJob posts the job body and returns the created job", async () => {
    const job: Job = { name: JOB_NAME, state: "PENDING", priority: 5 };
    const { fetch, calls } = mockFetch(() => json(job));
    const client = new OrchidClient({ fetch });
    const result = await client.createJob(PARENT, { templateId: "preset/web-hd" });
    expect(result).toEqual(job);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${PARENT}/jobs`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ templateId: "preset/web-hd" });
  });

  test("listJobs decodes the paginated response", async () => {
    const payload: ListJobsResponse = {
      jobs: [{ name: JOB_NAME, state: "SUCCEEDED" }],
      nextPageToken: "next",
    };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listJobs(PARENT)).resolves.toEqual(payload);
  });

  test("deleteJobTemplate returns an empty object", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteJobTemplate(TEMPLATE_NAME)).resolves.toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ jobs: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listJobs(PARENT)).resolves.toEqual({ jobs: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listJobs(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getJobTemplate(TEMPLATE_NAME)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listJobs(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listJobs(PARENT, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/x")).toThrow("Unsupported protocol");
    expect(() => expandPath("/v1beta1/{name}", { name: "projects/../secrets" })).toThrow(
      "Path traversal"
    );
    expect(() => expandPath("/v1beta1/{name}", {})).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "GET /v1beta1/{parent}/jobTemplates",
      "POST /v1beta1/{parent}/jobTemplates",
      "GET /v1beta1/{parent}/jobs",
      "POST /v1beta1/{parent}/jobs",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("jobs_list handler executes the SDK call", async () => {
    const payload = { jobs: [{ name: JOB_NAME }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "transcoder_jobs_list");
    if (!tool) {
      throw new Error("transcoder_jobs_list tool missing");
    }
    const result = await tool.handler({ parent: PARENT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
  });

  test("job_templates_create validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("transcoder_job_templates_create", {
      parent: PARENT,
      body: {},
      unexpected: true,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("transcoder_job_templates_create", {
      parent: PARENT,
      body: {},
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
