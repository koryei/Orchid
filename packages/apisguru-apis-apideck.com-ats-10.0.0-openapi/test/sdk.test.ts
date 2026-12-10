import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApideckAtsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ApplicantsAllInput,
  ApplicantsAddInput,
  createMcpTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const APPLICANT = {
  id: "12345",
  name: "Elon Musk",
  first_name: "Elon",
  last_name: "Musk",
  emails: [{ id: "123", email: "elon@musk.com", type: "primary" }],
  phone_numbers: [{ id: "12345", number: "111-111-1111", type: "primary" }],
  stage_id: "12345",
  tags: ["New"],
  archived: false,
};

const APPLICATION = {
  id: "app-1",
  applicant_id: "12345",
  job_id: "6789",
  status: "open",
  stage: { id: "12345", name: "Screening" },
};

const JOB = {
  id: "6789",
  title: "CEO",
  code: "123-OC",
  status: "published",
  description: "Lead the company",
  sequence: 3,
  visibility: "public",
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 12 ATS operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(12);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /ats/applicants");
    expect(keys).toContain("POST /ats/applicants");
    expect(keys).toContain("DELETE /ats/applicants/{id}");
    expect(keys).toContain("GET /ats/applicants/{id}");
    expect(keys).toContain("PATCH /ats/applicants/{id}");
    expect(keys).toContain("GET /ats/applications");
    expect(keys).toContain("POST /ats/applications");
    expect(keys).toContain("DELETE /ats/applications/{id}");
    expect(keys).toContain("GET /ats/applications/{id}");
    expect(keys).toContain("PATCH /ats/applications/{id}");
    expect(keys).toContain("GET /ats/jobs");
    expect(keys).toContain("GET /ats/jobs/{id}");
  });

  test("MCP_TOOLS covers all 12 ATS operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(12);
    const keys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("ats_jobs_one")?.path).toBe("/ats/jobs/{id}");
  });
});

describe("ApideckAtsClient", () => {
  test("lists applicants with cursor, limit, fields and job filter", async () => {
    const mock = makeFetch([
      jsonResponse({ status_code: 200, data: [APPLICANT], meta: { items_on_page: 1 } }),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", appId: "app", consumerId: "user" });
    const result = await client.applicantsAll({
      cursor: "abc",
      limit: 50,
      fields: "id,name",
      filter: { job_id: "1234" },
    });

    expect(result.data?.[0]?.name).toBe("Elon Musk");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/ats/applicants");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("fields")).toBe("id,name");
    expect(url.searchParams.get("filter[job_id]")).toBe("1234");
    expect(call?.headers.get("authorization")).toBe("Bearer k");
    expect(call?.headers.get("x-apideck-app-id")).toBe("app");
    expect(call?.headers.get("x-apideck-consumer-id")).toBe("user");
  });

  test("creates an applicant with a JSON body", async () => {
    const mock = makeFetch([jsonResponse({ status_code: 201, data: { id: "12345" } }, 201)]);
    const client = new ApideckAtsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.applicantsAdd({ body: { name: "Elon Musk", position_id: "123" } });

    expect(result.data?.id).toBe("12345");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://example.test/ats/applicants");
    expect(call?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "Elon Musk", position_id: "123" });
  });

  test("gets, updates and deletes an applicant by id", async () => {
    const mock = makeFetch([
      jsonResponse({ status_code: 200, data: APPLICANT }),
      jsonResponse({ status_code: 200, data: { id: "12345" } }),
      jsonResponse({ status_code: 200, data: { id: "12345" } }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const one = await client.applicantsOne({ id: "12345" });
    expect(one.data?.id).toBe("12345");
    await client.applicantsUpdate({ id: "12345", body: { name: "Elon M." } });
    await client.applicantsDelete({ id: "12345" });

    expect(mock.calls[0]?.url).toBe("https://unify.apideck.com/ats/applicants/12345");
    expect(mock.calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toEqual({ name: "Elon M." });
    expect(mock.calls[2]?.method).toBe("DELETE");
    expect(mock.calls[2]?.url).toBe("https://unify.apideck.com/ats/applicants/12345");
  });

  test("handles the full applications lifecycle", async () => {
    const mock = makeFetch([
      jsonResponse({ status_code: 200, data: [APPLICATION] }),
      jsonResponse({ status_code: 201, data: { id: "app-1" } }, 201),
      jsonResponse({ status_code: 200, data: APPLICATION }),
      jsonResponse({ status_code: 200, data: { id: "app-1" } }),
      jsonResponse({ status_code: 200, data: { id: "app-1" } }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    expect((await client.applicationsAll({ limit: 20 })).data?.[0]?.job_id).toBe("6789");
    await client.applicationsAdd({ body: { applicant_id: "12345", job_id: "6789" } });
    expect((await client.applicationsOne({ id: "app-1" })).data?.stage?.name).toBe("Screening");
    await client.applicationsUpdate({ id: "app-1", body: { status: "hired" } });
    await client.applicationsDelete({ id: "app-1" });

    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "POST", "GET", "PATCH", "DELETE"]);
  });

  test("lists jobs and fetches a single job", async () => {
    const mock = makeFetch([
      jsonResponse({ status_code: 200, data: [JOB], links: { next: "https://x.test?cursor=1" } }),
      jsonResponse({ status_code: 200, data: JOB }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const list = await client.jobsAll({ passThrough: { search: "ceo" } });
    expect(list.data?.[0]?.code).toBe("123-OC");
    expect(list.links?.next).toBe("https://x.test?cursor=1");
    const one = await client.jobsOne({ id: "6789", fields: "id,title" });
    expect(one.data?.title).toBe("CEO");

    const listUrl = new URL(mock.calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("pass_through[search]")).toBe("ceo");
    const oneUrl = new URL(mock.calls[1]?.url ?? "");
    expect(oneUrl.pathname).toBe("/ats/jobs/6789");
    expect(oneUrl.searchParams.get("fields")).toBe("id,title");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ status_code: 200, data: [JOB] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.jobsAll();

    expect(result.data?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ status_code: 200, data: JOB }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.jobsOne({ id: "6789" });

    expect(result.data?.id).toBe("6789");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.jobsOne({ id: "missing" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.jobsAll()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.jobsAll()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("ats_applicants_all handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ status_code: 200, data: [APPLICANT] })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "ats_applicants_all");
    expect(entry).toBeDefined();
    const parsed = entry?.inputSchema.safeParse({ limit: 5, jobId: "1234" });
    expect(parsed?.success).toBe(true);
    if (!entry || !parsed || !parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect((result.data as unknown[]).length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("filter[job_id]")).toBe("1234");
  });

  test("ats_applicants_add handler posts the applicant body", async () => {
    const mock = makeFetch([jsonResponse({ status_code: 201, data: { id: "12345" } }, 201)]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "ats_applicants_add");
    const parsed = ApplicantsAddInput.safeParse({ applicant: { name: "Elon Musk" } });
    expect(parsed.success).toBe(true);
    if (!entry || !parsed.success) return;

    await entry.handler(parsed.data);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ name: "Elon Musk" });
  });

  test("ats_jobs_one handler resolves path parameters", async () => {
    const mock = makeFetch([jsonResponse({ status_code: 200, data: JOB })]);
    const tools = createMcpTools({ fetch: mock.fetch, appId: "app" });
    const entry = tools.find((candidate) => candidate.name === "ats_jobs_one");
    const parsed = entry?.inputSchema.safeParse({ id: "6789" });
    expect(parsed?.success).toBe(true);
    if (!entry || !parsed || !parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect((result.data as { id?: string }).id).toBe("6789");
    expect(mock.calls[0]?.url).toBe("https://unify.apideck.com/ats/jobs/6789");
    expect(mock.calls[0]?.headers.get("x-apideck-app-id")).toBe("app");
  });

  test("ats_applications_delete handler issues a DELETE request", async () => {
    const mock = makeFetch([jsonResponse({ status_code: 200, data: { id: "app-1" } })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "ats_applications_delete");
    const parsed = entry?.inputSchema.safeParse({ id: "app-1" });
    if (!entry || !parsed || !parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.url).toBe("https://unify.apideck.com/ats/applications/app-1");
  });

  test("schemas reject empty ids, empty names and unknown properties", () => {
    expect(ApplicantsAllInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(ApplicantsAllInput.safeParse({ limit: 500 }).success).toBe(false);
    expect(ApplicantsAddInput.safeParse({ applicant: { name: "" } }).success).toBe(false);
    const jobsOne = MCP_TOOLS.find((entry) => entry.name === "ats_jobs_one");
    expect(jobsOne?.inputSchema.safeParse({ id: "" }).success).toBe(false);
  });
});
