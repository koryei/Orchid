import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DatalakeJobClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JobInformation,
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

const JOB_ID = "11111111-2222-3333-4444-555555555555";

const jobInfo: JobInformation = {
  name: "sample job",
  type: "USql",
  properties: { script: "SELECT 1;", type: "USql" },
  jobId: JOB_ID,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /BuildJob",
      "GET /Jobs",
      "GET /Jobs/{jobIdentity}",
      "PUT /Jobs/{jobIdentity}",
      "POST /Jobs/{jobIdentity}/CancelJob",
      "POST /Jobs/{jobIdentity}/GetDebugDataPath",
      "POST /Jobs/{jobIdentity}/GetStatistics",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DatalakeJobClient", () => {
  test("listJobs forwards OData paging options as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 1, value: [jobInfo] }));
    const client = new DatalakeJobClient({ fetch });
    const result = await client.listJobs({ top: 5, skip: 1, count: true, filter: "state eq 'Ended'" });
    expect(result.count).toBe(1);
    expect(result.value?.[0]?.name).toBe("sample job");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/Jobs");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Ended'");
    expect(url.searchParams.get("api-version")).toBe("2015-11-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getJob encodes the job identity into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(jobInfo));
    const client = createClient({ fetch });
    const job = await client.getJob({ jobIdentity: JOB_ID });
    expect(job.name).toBe("sample job");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}`);
  });

  test("createJob sends the JSON body with a PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(jobInfo));
    const client = new DatalakeJobClient({ fetch, accessToken: "token-123" });
    const created = await client.createJob({ jobIdentity: JOB_ID, body: jobInfo });
    expect(created.jobId).toBe(JOB_ID);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as { name: string; type: string };
    expect(sent.name).toBe("sample job");
    expect(sent.type).toBe("USql");
  });

  test("buildJob posts the job and statistics/debug data decode payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === "/BuildJob") return json(jobInfo);
      if (url.pathname.endsWith("/GetStatistics")) return json({ stages: [{ stageName: "s1" }] });
      return json({ jobId: JOB_ID, paths: ["/a", "/b"] });
    });
    const client = new DatalakeJobClient({ fetch });
    const built = await client.buildJob({ body: jobInfo });
    const stats = await client.getStatistics({ jobIdentity: JOB_ID });
    const debug = await client.getDebugDataPath({ jobIdentity: JOB_ID });
    expect(built.name).toBe("sample job");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /BuildJob",
      `POST /Jobs/${JOB_ID}/GetStatistics`,
      `POST /Jobs/${JOB_ID}/GetDebugDataPath`,
    ]);
    expect(stats.stages?.[0]?.stageName).toBe("s1");
    expect(debug.paths).toEqual(["/a", "/b"]);
  });

  test("cancelJob tolerates an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new DatalakeJobClient({ fetch });
    await expect(client.cancelJob({ jobIdentity: JOB_ID })).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/Jobs/${JOB_ID}/CancelJob`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(jobInfo)
    );
    const client = new DatalakeJobClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const job = await client.getJob({ jobIdentity: JOB_ID });
    expect(job.jobId).toBe(JOB_ID);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DatalakeJobClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJob({ jobIdentity: JOB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new DatalakeJobClient({ fetch, maxRetries: 3 });
    await expect(client.listJobs()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DatalakeJobClient({ fetch, maxRetries: 0 });
    await expect(client.listJobs()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DatalakeJobClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listJobs({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path params and non-HTTP base URLs", () => {
    const client = new DatalakeJobClient({ baseUrl: "https://account.azuredatalakeanalytics.net" });
    expect(() => client.getJob({ jobIdentity: "" })).toThrow("Missing required path parameter");
    expect(() => new DatalakeJobClient({ baseUrl: "ftp://example.test" }).buildUrl("/Jobs")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DatalakeJobClient({
      fetch,
      headers: { "X-Test": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listJobs()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /BuildJob",
      "GET /Jobs",
      "GET /Jobs/{jobIdentity}",
      "PUT /Jobs/{jobIdentity}",
      "POST /Jobs/{jobIdentity}/CancelJob",
      "POST /Jobs/{jobIdentity}/GetDebugDataPath",
      "POST /Jobs/{jobIdentity}/GetStatistics",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ count: 0, value: [] }));
    const tools = createMcpTools(new DatalakeJobClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_list");
    if (!tool) {
      throw new Error("job_list tool missing");
    }
    const result = await tool.handler({ top: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"count\":0,\"value\":[]}");
  });

  test("job_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new DatalakeJobClient({ fetch }));
    const invalid = await server.callTool("job_get", { jobIdentity: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("job_get", { jobIdentity: JOB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("job_cancel handler returns a cancellation receipt", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new DatalakeJobClient({ fetch }));
    const result = await server.callTool("job_cancel", { jobIdentity: JOB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"cancelled\":true}");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new DatalakeJobClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
