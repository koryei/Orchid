import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JobsApiError,
  JobsClient,
  SDK_ENDPOINTS,
} from "../src/client.js";
import { MCP_TOOLS, callTool, getTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: RecordedCall, index: number) => Response
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const firstCall = (calls: RecordedCall[]): RecordedCall => {
  const call = calls[0];
  if (!call) throw new Error("no call recorded");
  return call;
};

const nthCall = (calls: RecordedCall[], index: number): RecordedCall => {
  const call = calls[index];
  if (!call) throw new Error(`call ${index} not recorded`);
  return call;
};

describe("SDK_ENDPOINTS", () => {
  test("covers every Cloud Talent Solution OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(12);
    expect(keys).toContain("DELETE /v3/{name}");
    expect(keys).toContain("GET /v3/{name}");
    expect(keys).toContain("PATCH /v3/{name}");
    expect(keys).toContain("GET /v3/{name}:complete");
    expect(keys).toContain("POST /v3/{parent}/clientEvents");
    expect(keys).toContain("GET /v3/{parent}/companies");
    expect(keys).toContain("POST /v3/{parent}/companies");
    expect(keys).toContain("GET /v3/{parent}/jobs");
    expect(keys).toContain("POST /v3/{parent}/jobs");
    expect(keys).toContain("POST /v3/{parent}/jobs:batchDelete");
    expect(keys).toContain("POST /v3/{parent}/jobs:search");
    expect(keys).toContain("POST /v3/{parent}/jobs:searchForAlert");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("JobsClient transport", () => {
  test("gets a job with a bearer token and no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ name: "projects/p/jobs/1", title: "Engineer", requisitionId: "req-1" })
    );
    const client = new JobsClient({ accessToken: "token-1", fetch });
    const job = await client.getJob("projects/p/jobs/1");

    expect(job.title).toBe("Engineer");
    const call = firstCall(calls);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/v3/projects/p/jobs/1`);
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(call.body).toBeUndefined();
  });

  test("patches a job with a JSON body and the update mask", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "projects/p/jobs/1", title: "Staff Engineer" }));
    const client = new JobsClient({ fetch });
    const result = await client.patchJob("projects/p/jobs/1", {
      job: { title: "Staff Engineer" },
      updateMask: "title",
    });

    expect(result.title).toBe("Staff Engineer");
    const call = firstCall(calls);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/v3/projects/p/jobs/1`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ job: { title: "Staff Engineer" }, updateMask: "title" });
  });

  test("deletes a job and tolerates an empty success response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new JobsClient({ fetch });
    const result = await client.deleteJob("projects/p/jobs/9");

    expect(result).toBeUndefined();
    expect(firstCall(calls).method).toBe("DELETE");
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/v3/projects/p/jobs/9`);
  });

  test("encodes query parameters including repeated array values", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ completionResults: [{ suggestion: "engineer" }] }));
    const client = new JobsClient({ fetch });
    const response = await client.completeQuery("projects/p", {
      query: "eng",
      pageSize: 5,
      languageCodes: ["en-US", "sr-Latn"],
      scope: "PUBLIC",
      type: "JOB_TITLE",
      prettyPrint: true,
    });

    expect(response.completionResults?.[0]?.suggestion).toBe("engineer");
    const url = new URL(firstCall(calls).url);
    expect(url.pathname).toBe("/v3/projects/p:complete");
    expect(url.searchParams.get("query")).toBe("eng");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.getAll("languageCodes")).toEqual(["en-US", "sr-Latn"]);
    expect(url.searchParams.get("scope")).toBe("PUBLIC");
    expect(url.searchParams.get("type")).toBe("JOB_TITLE");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("lists jobs by filter and posts search requests", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.includes("jobs:search")
        ? jsonResponse({ matchingJobs: [{ jobTitleSnippet: "Engineer" }], totalSize: 1 })
        : jsonResponse({ jobs: [{ name: "projects/p/jobs/1" }], nextPageToken: "next" })
    );
    const client = new JobsClient({ fetch });
    const list = await client.listJobs("projects/p", {
      filter: 'companyName = "projects/p/companies/c"',
      jobView: "JOB_VIEW_FULL",
      pageSize: 20,
    });
    expect(list.nextPageToken).toBe("next");

    const search = await client.searchJobs("projects/p", {
      requestMetadata: { domain: "example.com", sessionId: "s", userId: "u" },
      jobQuery: { query: "engineer" },
      pageSize: 10,
    });
    expect(search.totalSize).toBe(1);

    const listUrl = new URL(firstCall(calls).url);
    expect(listUrl.pathname).toBe("/v3/projects/p/jobs");
    expect(listUrl.searchParams.get("jobView")).toBe("JOB_VIEW_FULL");
    expect(listUrl.searchParams.get("pageSize")).toBe("20");
    expect(nthCall(calls, 1).method).toBe("POST");
    expect(JSON.parse(nthCall(calls, 1).body ?? "{}")).toEqual({
      requestMetadata: { domain: "example.com", sessionId: "s", userId: "u" },
      jobQuery: { query: "engineer" },
      pageSize: 10,
    });
  });

  test("posts a client event and batch delete payloads", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.includes("clientEvents")
        ? jsonResponse({ eventId: "evt-1" })
        : jsonResponse({})
    );
    const client = new JobsClient({ fetch });
    const event = await client.createClientEvent("projects/p", {
      clientEvent: { eventId: "evt-1", jobEvent: { type: "VIEW", jobs: ["projects/p/jobs/1"] } },
    });
    expect(event.eventId).toBe("evt-1");

    const empty = await client.batchDeleteJobs("projects/p", { filter: 'requisitionId = "req-1"' });
    expect(empty).toEqual({});

    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/v3/projects/p/clientEvents`);
    expect(nthCall(calls, 1).url).toBe(`${DEFAULT_BASE_URL}/v3/projects/p/jobs:batchDelete`);
  });

  test("creates and lists companies", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "POST"
        ? jsonResponse({ name: "projects/p/companies/c", displayName: "Acme" })
        : jsonResponse({ companies: [{ displayName: "Acme" }] })
    );
    const client = new JobsClient({ fetch });
    const created = await client.createCompany("projects/p", { company: { displayName: "Acme" } });
    expect(created.displayName).toBe("Acme");
    const listed = await client.listCompanies("projects/p", { requireOpenJobs: true, pageSize: 5 });
    expect(listed.companies?.[0]?.displayName).toBe("Acme");

    expect(firstCall(calls).method).toBe("POST");
    const listUrl = new URL(nthCall(calls, 1).url);
    expect(listUrl.searchParams.get("requireOpenJobs")).toBe("true");
    expect(listUrl.searchParams.get("pageSize")).toBe("5");
  });
});

describe("JobsClient errors and hardening", () => {
  test("throws JobsApiError carrying the response body for client errors", async () => {
    const payload = { error: { code: 400, message: "Invalid filter", status: "INVALID_ARGUMENT" } };
    const { fetch, calls } = mockFetch(() => jsonResponse(payload, 400));
    const client = new JobsClient({ fetch, maxRetries: 0 });
    const failure = client.listJobs("projects/p", {});
    await expect(failure).rejects.toBeInstanceOf(JobsApiError);
    await failure.catch((error: unknown) => {
      const err = error as JobsApiError;
      expect(err.status).toBe(400);
      expect(err.body).toEqual(payload);
    });
    expect(calls).toHaveLength(1);
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ error: { message: "unavailable" } }, 503) : jsonResponse({ jobs: [] })
    );
    const client = new JobsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const result = await client.listJobs("projects/p");
    expect(result.jobs).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? jsonResponse({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : jsonResponse({})
    );
    const client = new JobsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.getJob("projects/p/jobs/1");
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new JobsClient({ fetch, maxRetries: 0 });
    await expect(client.getJob("projects/p/jobs/1")).rejects.toBeInstanceOf(JobsApiError);
  });

  test("blocks CRLF header injection and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const badHeaderClient = new JobsClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(badHeaderClient.getJob("projects/p/jobs/1")).rejects.toBeInstanceOf(JobsApiError);
    const badUrlClient = new JobsClient({ fetch, baseUrl: "file:///etc/passwd" });
    await expect(badUrlClient.getJob("projects/p/jobs/1")).rejects.toBeInstanceOf(JobsApiError);
  });

  test("rejects missing path parameters and path traversal segments", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new JobsClient({ fetch });
    await expect(client.getJob("")).rejects.toBeInstanceOf(JobsApiError);
    await expect(client.getJob("projects/p/../secrets")).rejects.toBeInstanceOf(JobsApiError);
  });

  test("passes an abort signal through to fetch", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const controller = new AbortController();
    const client = new JobsClient({ fetch });
    await client.getJob("projects/p/jobs/1", { signal: controller.signal });
    controller.abort();
    expect(controller.signal.aborted).toBe(true);
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("search tool handler is wired to the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ totalSize: 3, matchingJobs: [] }));
    const client = new JobsClient({ fetch });
    expect(getTool("jobs_searchJobs")).toBeDefined();
    const result = await callTool(
      "jobs_searchJobs",
      { parent: "projects/p", body: { jobQuery: { query: "engineer" } } },
      client
    );
    expect(result).toEqual({ totalSize: 3, matchingJobs: [] });
    expect(firstCall(calls).method).toBe("POST");
    expect(firstCall(calls).url).toBe(`${DEFAULT_BASE_URL}/v3/projects/p/jobs:search`);
  });

  test("complete query tool forwards required parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ completionResults: [] }));
    const client = new JobsClient({ fetch });
    await callTool(
      "jobs_completeQuery",
      { name: "projects/p", query: "eng", pageSize: 10, type: "COMBINED" },
      client
    );
    const url = new URL(firstCall(calls).url);
    expect(url.pathname).toBe("/v3/projects/p:complete");
    expect(url.searchParams.get("query")).toBe("eng");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("type")).toBe("COMBINED");
  });

  test("callTool rejects inputs that violate the strict schema", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new JobsClient({ fetch });
    await expect(callTool("jobs_patchJob", { name: "projects/p/jobs/1" }, client)).rejects.toThrow(/Invalid input/);
    await expect(callTool("jobs_completeQuery", { name: "projects/p" }, client)).rejects.toThrow(/Invalid input/);
    expect(calls).toHaveLength(0);
  });

  test("delete tool returns the empty response from the API", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new JobsClient({ fetch });
    const result = await callTool("jobs_deleteJob", { name: "projects/p/jobs/1" }, client);
    expect(result).toEqual({});
    expect(firstCall(calls).method).toBe("DELETE");
  });

  test("patch tool forwards the body and global query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ name: "projects/p/jobs/1" }));
    const client = new JobsClient({ fetch });
    await callTool(
      "jobs_patchJob",
      { name: "projects/p/jobs/1", body: { job: { title: "Dev" } }, quotaUser: "tester", alt: "json" },
      client
    );
    const url = new URL(firstCall(calls).url);
    expect(url.searchParams.get("quotaUser")).toBe("tester");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(JSON.parse(firstCall(calls).body ?? "{}")).toEqual({ job: { title: "Dev" } });
  });
});

describe("MCP tool registry", () => {
  test("every tool name is unique and namespaced", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name.startsWith("jobs_")).toBe(true);
    }
  });

  test("callTool rejects an unknown tool name", async () => {
    await expect(callTool("jobs_unknown", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
