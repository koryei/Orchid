import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeResourceName,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const JOB_NAME = "projects/p1/locations/us-central1/jobs/nightly";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{name}/locations",
      "POST /v1beta1/{name}:pause",
      "POST /v1beta1/{name}:resume",
      "POST /v1beta1/{name}:run",
      "GET /v1beta1/{parent}/jobs",
      "POST /v1beta1/{parent}/jobs",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getJob performs a GET on the encoded resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME, state: "ENABLED" }));
    const client = new OrchidClient({ fetch });
    const job = await client.getJob(JOB_NAME);
    expect(job.state).toBe("ENABLED");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://cloudscheduler.googleapis.com/v1beta1/${JOB_NAME}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createJob posts the JSON body to the parent jobs collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME }));
    const client = createClient({ fetch });
    const parent = "projects/p1/locations/us-central1";
    const job = await client.createJob(parent, { schedule: "*/5 * * * *", timeZone: "UTC" });
    expect(job.name).toBe(JOB_NAME);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${parent}/jobs`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ schedule: "*/5 * * * *", timeZone: "UTC" });
  });

  test("listJobs forwards pagination and filter query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobs: [{ name: JOB_NAME }], nextPageToken: "next" }));
    const client = new OrchidClient({ fetch });
    const page = await client.listJobs("projects/p1/locations/us-central1", {
      filter: 'target_config="HttpConfig"',
      pageSize: 10,
      pageToken: "cursor",
      legacyAppEngineCron: false,
    });
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe('target_config="HttpConfig"');
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("legacyAppEngineCron")).toBe("false");
  });

  test("listLocations hits the /locations sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-central1" }] }));
    const client = new OrchidClient({ fetch });
    const response = await client.listLocations("projects/p1", { pageSize: 5 });
    expect(response.locations?.[0]?.locationId).toBe("us-central1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p1/locations");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("pauseJob, resumeJob and runJob post to their custom verbs", async () => {
    const { fetch, calls } = mockFetch((url) => json({ name: JOB_NAME, state: url.pathname.endsWith(":pause") ? "PAUSED" : "ENABLED" }));
    const client = new OrchidClient({ fetch });
    const paused = await client.pauseJob(JOB_NAME);
    const resumed = await client.resumeJob(JOB_NAME);
    const ran = await client.runJob(JOB_NAME, { legacyAppEngineCron: true });
    expect(paused.state).toBe("PAUSED");
    expect(resumed.state).toBe("ENABLED");
    expect(ran.state).toBe("ENABLED");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `/v1beta1/${JOB_NAME}:pause`,
      `/v1beta1/${JOB_NAME}:resume`,
      `/v1beta1/${JOB_NAME}:run`,
    ]);
    expect(calls.every((c) => c.method === "POST")).toBe(true);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ legacyAppEngineCron: true });
  });

  test("updateJob sends PATCH with updateMask and the job body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME, description: "nightly" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateJob(JOB_NAME, { description: "nightly" }, { updateMask: "description" });
    expect(updated.description).toBe("nightly");
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("description");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "nightly" });
  });

  test("deleteJob issues DELETE and returns the empty payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteJob(JOB_NAME, { legacyAppEngineCron: true });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("legacyAppEngineCron")).toBe("true");
  });

  test("sends the bearer token header and the API key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME }));
    const client = new OrchidClient({ fetch, accessToken: "token-value", apiKey: "key-value" });
    await client.getJob(JOB_NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("key-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: JOB_NAME })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJob(JOB_NAME)).resolves.toEqual({ name: JOB_NAME });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getJob(JOB_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getJob(JOB_NAME)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getJob(JOB_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getJob(JOB_NAME, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    const url = client.buildUrl("/v1beta1/{name}".replace("{name}", encodeResourceName(JOB_NAME)));
    expect(url.origin).toBe("https://cloudscheduler.googleapis.com");
  });

  test("encodeResourceName blocks path traversal and empty segments", () => {
    expect(encodeResourceName(JOB_NAME)).toBe(JOB_NAME);
    expect(() => encodeResourceName("")).toThrow("Empty path parameter");
    expect(() => encodeResourceName("projects/../secrets")).toThrow("Path traversal segment rejected");
    expect(() => encodeResourceName("projects//jobs")).toThrow("Empty path segment rejected");
    expect(encodeResourceName("projects/p 1")).toBe("projects/p%201");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getJob(JOB_NAME)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{name}/locations",
      "POST /v1beta1/{name}:pause",
      "POST /v1beta1/{name}:resume",
      "POST /v1beta1/{name}:run",
      "GET /v1beta1/{parent}/jobs",
      "POST /v1beta1/{parent}/jobs",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call through the tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cloudscheduler_projects_locations_jobs_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({ name: JOB_NAME, prettyPrint: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: JOB_NAME }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("prettyPrint")).toBe("true");
  });

  test("list jobs handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cloudscheduler_projects_locations_jobs_list", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cloudscheduler_projects_locations_jobs_list", {
      parent: "projects/p1/locations/us-central1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create job handler forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: JOB_NAME }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("cloudscheduler_projects_locations_jobs_create", {
      parent: "projects/p1/locations/us-central1",
      job: { schedule: "0 9 * * *", timeZone: "Europe/Paris" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ schedule: "0 9 * * *", timeZone: "Europe/Paris" });
  });

  test("run job handler rejects an unknown body field", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("cloudscheduler_projects_locations_jobs_run", {
      name: JOB_NAME,
      body: { unexpected: true },
    });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
