import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  buildEndpointUrl,
  createClient,
  encodePathSegment,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /jobs");
    expect(keys).toContain("GET /jobs/{id}/related_skills");
    expect(keys).toContain("GET /skills/{id}/related_jobs");
    expect(new Set(keys).size).toBe(13);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("URL hardening", () => {
  test("blocks protocol downgrades and base-path traversal", () => {
    expect(() => buildEndpointUrl("http://api.dataatwork.org/v1", "/skills/../../jobs")).toThrow(
      "URL path escapes base path"
    );
    expect(() => buildEndpointUrl("ftp://example.test", "/skills")).toThrow("Unsupported protocol");
    expect(() => buildEndpointUrl("http://api.dataatwork.org/v1", "/../..")).toThrow(
      "URL path escapes base path"
    );
  });

  test("protocol-relative paths never change the request host", () => {
    const url = buildEndpointUrl("http://api.dataatwork.org/v1", "//evil.test/v1/jobs");
    expect(url.host).toBe("api.dataatwork.org");
    expect(url.pathname.startsWith("/v1/")).toBe(true);
  });

  test("encodes path segments and rejects traversal tokens", () => {
    expect(encodePathSegment("a/b c")).toBe("a%2Fb%20c");
    expect(() => encodePathSegment("")).toThrow("Invalid path parameter");
    expect(() => encodePathSegment("..")).toThrow("Invalid path parameter");
  });

  test("omits empty query values and keeps the base path", () => {
    const url = buildEndpointUrl("https://example.test/api/", "/jobs", {
      offset: 0,
      limit: undefined,
      contains: "",
      fips: "12345",
    });
    expect(url.pathname).toBe("/api/jobs");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.has("limit")).toBe(false);
    expect(url.searchParams.has("contains")).toBe(false);
    expect(url.searchParams.get("fips")).toBe("12345");
  });
});

describe("OrchidClient", () => {
  test("getJobs paginates against /jobs and decodes the JSON array", async () => {
    const jobs = [{ uuid: "job-1", title: "Baker" }];
    const { fetch, calls } = mockFetch(() => json(jobs));
    const client = new OrchidClient({ fetch });
    const result = await client.getJobs({ offset: 20, limit: 5 });
    expect(result).toEqual(jobs);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://api.dataatwork.org");
    expect(url.pathname).toBe("/v1/jobs");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getJob interpolates and encodes the path id, forwarding fips", async () => {
    const { fetch, calls } = mockFetch(() => json({ uuid: "abc", title: "Chef" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const job = await client.getJob({ id: "11-1011.00", fips: "12345" });
    expect(job.title).toBe("Chef");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/jobs/11-1011.00");
    expect(url.searchParams.get("fips")).toBe("12345");
  });

  test("path identifiers are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ uuid: "x" }));
    const client = new OrchidClient({ fetch });
    await client.getSkill({ id: "a/b c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/skills/a%2Fb%20c");
    await expect(client.getJob({ id: ".." })).rejects.toThrow("Invalid path parameter");
  });

  test("autocomplete and normalize operations forward their query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.autocompleteJobs({ begins_with: "soft", ends_with: "dev" });
    await client.autocompleteSkills({ contains: "python" });
    await client.normalizeJob({ job_title: "dev", limit: 3 });
    await client.normalizeSkill({ skill_name: "js" });
    await client.getUnusualJobTitles();
    const urls = calls.map((call) => new URL(call.url));
    expect(urls[0]?.pathname).toBe("/v1/jobs/autocomplete");
    expect(urls[0]?.searchParams.get("begins_with")).toBe("soft");
    expect(urls[0]?.searchParams.get("ends_with")).toBe("dev");
    expect(urls[0]?.searchParams.has("contains")).toBe(false);
    expect(urls[1]?.pathname).toBe("/v1/skills/autocomplete");
    expect(urls[1]?.searchParams.get("contains")).toBe("python");
    expect(urls[2]?.pathname).toBe("/v1/jobs/normalize");
    expect(urls[2]?.searchParams.get("job_title")).toBe("dev");
    expect(urls[2]?.searchParams.get("limit")).toBe("3");
    expect(urls[3]?.pathname).toBe("/v1/skills/normalize");
    expect(urls[3]?.searchParams.get("skill_name")).toBe("js");
    expect(urls[4]?.pathname).toBe("/v1/jobs/unusual_titles");
  });

  test("related-resource operations target the nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ uuid: "u1" }));
    const client = new OrchidClient({ fetch });
    await client.getJobRelatedJobs({ id: "u1" });
    await client.getJobRelatedSkills({ id: "u1" });
    await client.getSkillRelatedJobs({ id: "u1" });
    await client.getSkillRelatedSkills({ id: "u1" });
    await client.getSkills({ limit: 2 });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/jobs/u1/related_jobs",
      "/v1/jobs/u1/related_skills",
      "/v1/skills/u1/related_jobs",
      "/v1/skills/u1/related_skills",
      "/v1/skills",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSkills()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJobs().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getJob({ id: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSkills()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSkills({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(client.getSkills()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_jobs handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json([{ uuid: "j1", title: "Pilot" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_jobs");
    if (!tool) {
      throw new Error("list_jobs tool missing");
    }
    const result = await tool.handler({ limit: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"uuid":"j1","title":"Pilot"}]');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("1");
  });

  test("get_job validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_job", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_job", { id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("get_skill_related_skills handler hits the nested endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ uuid: "s1", related_skill_name: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_skill_related_skills", { id: "s1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"uuid":"s1","related_skill_name":[]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/skills/s1/related_skills");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
