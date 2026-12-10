import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const PROJECT = "projects/api-test-project";
const JOB_NAME = `${PROJECT}/jobs/1234`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v3p1beta1/{name}",
      "GET /v3p1beta1/{name}",
      "PATCH /v3p1beta1/{name}",
      "GET /v3p1beta1/{name}:complete",
      "POST /v3p1beta1/{parent}/clientEvents",
      "GET /v3p1beta1/{parent}/companies",
      "POST /v3p1beta1/{parent}/companies",
      "GET /v3p1beta1/{parent}/jobs",
      "POST /v3p1beta1/{parent}/jobs",
      "POST /v3p1beta1/{parent}/jobs:batchDelete",
      "POST /v3p1beta1/{parent}/jobs:search",
      "POST /v3p1beta1/{parent}/jobs:searchForAlert",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listJobs expands the path template and forwards query parameters", async () => {
    const payload = { jobs: [{ name: JOB_NAME }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.listJobs({ parent: PROJECT, filter: 'companyName = "x"', pageSize: 25 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://jobs.googleapis.com");
    expect(url.pathname).toBe(`/v3p1beta1/${PROJECT}/jobs`);
    expect(url.searchParams.get("filter")).toBe('companyName = "x"');
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("createJob sends the JSON body and uses POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME, title: "Engineer" }));
    const client = createClient({ fetch });
    const created = await client.createJob({ parent: PROJECT, job: { title: "Engineer" } });
    expect(created).toEqual({ name: JOB_NAME, title: "Engineer" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ job: { title: "Engineer" } });
  });

  test("completeQuery repeats array query parameters and encodes the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ completionResults: [] }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.completeQuery({
      name: PROJECT,
      query: "soft",
      languageCodes: ["en-US", "fr-FR"],
      pageSize: 5,
      type: "JOB_TITLE",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v3p1beta1/${PROJECT}:complete`);
    expect(url.searchParams.getAll("languageCodes")).toEqual(["en-US", "fr-FR"]);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("type")).toBe("JOB_TITLE");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("deleteJob issues DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteJob({ name: JOB_NAME });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v3p1beta1/${JOB_NAME}`);
  });

  test("patchJob serialises job and updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME }));
    const client = new OrchidClient({ fetch });
    await client.patchJob({ name: JOB_NAME, job: { title: "Lead" }, updateMask: "title" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ job: { title: "Lead" }, updateMask: "title" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ companies: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCompanies({ parent: PROJECT })).resolves.toEqual({ companies: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchJobs({ parent: PROJECT }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation({ name: JOB_NAME })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listJobs({ parent: PROJECT })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listJobs({ parent: PROJECT }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "https://jobs.googleapis.com" });
    expect(() => client.buildUrl("/v3p1beta1/{name}", { name: "../../secret" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v3p1beta1/{name}", {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://jobs.googleapis.com" }).buildUrl("/v3p1beta1/{name}", { name: "a" })).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_jobs handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobs: [{ name: JOB_NAME }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_jobs");
    if (!tool) {
      throw new Error("list_jobs tool missing");
    }
    const result = await tool.handler({ parent: PROJECT, pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"jobs":[{"name":"projects/api-test-project/jobs/1234"}]}');
    expect(calls[0]?.method).toBe("GET");
  });

  test("complete_query handler forwards validated input", async () => {
    const { fetch, calls } = mockFetch(() => json({ completionResults: [{ suggestion: "engineer" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("complete_query", { name: PROJECT, query: "eng", pageSize: 3 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("query")).toBe("eng");
    expect(url.searchParams.get("pageSize")).toBe("3");
  });

  test("handlers reject invalid input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_jobs", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_jobs", { parent: PROJECT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
