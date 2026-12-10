import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const INDUSTRIES = [
  {
    ID: 1,
    Caption: "Agriculture",
    SubIndustries: [{ ID: 11, Caption: "Farming" }],
  },
];

const JOB_FEED = {
  Jobs: [
    {
      JobID: 42,
      EmployerName: "Example Co",
      JobTitle: "Developer",
      JobDescription: "Build things",
      ExpiryDate: "2018-09-30T00:00:00.000Z",
      PostedDate: "2018-08-30T00:00:00.000Z",
      JobTypes: [{ ID: 1, Caption: "Full-Time" }],
      Locations: [{ City: "Victoria", Province: "BC", RegionName: "Vancouver Island/Coast" }],
      MajorProject: { ID: 3, Caption: "Site C" },
      RecordType: 1,
      SalaryMax: 100000,
      SalaryMin: 80000,
      SalaryMultiplier: 1,
      SalaryType: "Annual",
      Url: "https://www.workbc.ca/jobs/42",
    },
  ],
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /Industries",
      "GET /jobTypes",
      "POST /jobs",
      "GET /majorProjects",
      "GET /regions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getIndustries decodes industries with sub industries", async () => {
    const { fetch, calls } = mockFetch(() => json(INDUSTRIES));
    const client = new OrchidClient({ fetch });
    const industries = await client.getIndustries();
    expect(industries).toEqual(INDUSTRIES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://workbcjobs.api.gov.bc.ca/v1/Industries");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("getJobTypes and getRegions hit their documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/jobTypes")
        ? json([{ ID: 1, Caption: "Full-Time" }])
        : json([{ ID: 2, Caption: "Mainland/Southwest" }])
    );
    const client = createClient({ fetch });
    const jobTypes = await client.getJobTypes();
    const regions = await client.getRegions();
    expect(jobTypes).toEqual([{ ID: 1, Caption: "Full-Time" }]);
    expect(regions).toEqual([{ ID: 2, Caption: "Mainland/Southwest" }]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/v1/jobTypes", "/v1/regions"]);
  });

  test("postJobs sends a JSON body with the feed criteria", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_FEED));
    const client = new OrchidClient({ fetch });
    const result = await client.postJobs({
      city: "Victoria",
      jobTypes: [1, 2],
      lastRequestDate: "2018-08-29T00:00:00.000Z",
      majorProjects: true,
      region: 1,
    });
    expect(result).toEqual(JOB_FEED);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent).toEqual({
      city: "Victoria",
      jobTypes: [1, 2],
      lastRequestDate: "2018-08-29T00:00:00.000Z",
      majorProjects: true,
      region: 1,
    });
  });

  test("postJobs with no criteria sends an empty JSON object", async () => {
    const { fetch, calls } = mockFetch(() => json({ Jobs: [] }));
    const client = new OrchidClient({ fetch });
    await client.postJobs();
    expect(calls[0]?.body).toBe("{}");
  });

  test("getMajorProjects honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json([{ ID: 7, Caption: "Coastal GasLink" }]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const projects = await client.getMajorProjects();
    expect(projects).toEqual([{ ID: 7, Caption: "Coastal GasLink" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/majorProjects");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Message: "slow down" }, 429, { "Retry-After": "0" }) : json(INDUSTRIES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIndustries()).resolves.toEqual(INDUSTRIES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRegions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.postJobs({ region: 1 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getJobTypes()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getIndustries({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Industries")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getRegions()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /Industries",
      "GET /jobTypes",
      "POST /jobs",
      "GET /majorProjects",
      "GET /regions",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_industries handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(INDUSTRIES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_industries");
    if (!tool) {
      throw new Error("list_industries tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(INDUSTRIES));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/Industries");
  });

  test("fetch_job_feed validates input and forwards criteria", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_FEED));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalidCity = await server.callTool("fetch_job_feed", { city: "Calgary" });
    expect(invalidCity.isError).toBe(true);
    const invalidRegion = await server.callTool("fetch_job_feed", { region: 99 });
    expect(invalidRegion.isError).toBe(true);
    const ok = await server.callTool("fetch_job_feed", { city: "Vancouver", jobTypes: [1], region: 2 });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      city: "Vancouver",
      jobTypes: [1],
      region: 2,
    });
  });

  test("fetch_job_feed reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ Message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("fetch_job_feed", { region: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
