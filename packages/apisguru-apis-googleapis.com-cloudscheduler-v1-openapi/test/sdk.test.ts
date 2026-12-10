import { describe, expect, test } from "bun:test";
import { CloudSchedulerClient, CloudSchedulerError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): CloudSchedulerClient {
  return new CloudSchedulerClient({
    baseUrl: "https://cloudscheduler.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const JOB_NAME = "projects/p1/locations/us-central1/jobs/j1";

describe("CloudSchedulerClient", () => {
  test("getJob issues a bearer-authenticated GET on the job resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: JOB_NAME, state: "ENABLED" }));
    const client = makeClient(fetch);
    const job = await client.getJob(JOB_NAME);
    expect(job.name).toBe(JOB_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://cloudscheduler.googleapis.com/v1/${JOB_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("deleteJob forwards standard query parameters and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const result = await client.deleteJob(JOB_NAME, { prettyPrint: true, quotaUser: "worker-1" });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      `https://cloudscheduler.googleapis.com/v1/${JOB_NAME}?prettyPrint=true&quotaUser=worker-1`
    );
  });

  test("patchJob sends the JSON body and the update mask", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: JOB_NAME, schedule: "*/5 * * * *" }));
    const client = makeClient(fetch);
    const job = await client.patchJob(JOB_NAME, { schedule: "*/5 * * * *" }, { updateMask: "schedule" });
    expect(job.schedule).toBe("*/5 * * * *");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ schedule: "*/5 * * * *" });
    expect(calls[0]?.url).toBe(`https://cloudscheduler.googleapis.com/v1/${JOB_NAME}?updateMask=schedule`);
  });

  test("pauseJob, resumeJob and runJob hit their custom verb paths", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: JOB_NAME, state: "PAUSED" }));
    const client = makeClient(fetch);
    await client.pauseJob(JOB_NAME);
    await client.resumeJob(JOB_NAME);
    await client.runJob(JOB_NAME);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => call.url)).toEqual([
      `https://cloudscheduler.googleapis.com/v1/${JOB_NAME}:pause`,
      `https://cloudscheduler.googleapis.com/v1/${JOB_NAME}:resume`,
      `https://cloudscheduler.googleapis.com/v1/${JOB_NAME}:run`,
    ]);
  });

  test("listJobs interpolates the parent and paginates", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { jobs: [{ name: JOB_NAME }], nextPageToken: "n1" }));
    const client = makeClient(fetch);
    const page = await client.listJobs("projects/p1/locations/us-central1", { pageSize: 50, pageToken: "t0" });
    expect(page.nextPageToken).toBe("n1");
    expect(calls[0]?.url).toBe(
      "https://cloudscheduler.googleapis.com/v1/projects/p1/locations/us-central1/jobs?pageSize=50&pageToken=t0"
    );
  });

  test("createJob posts the job payload to the parent collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: JOB_NAME }));
    const client = makeClient(fetch);
    const created = await client.createJob("projects/p1/locations/us-central1", {
      name: JOB_NAME,
      schedule: "0 * * * *",
      timeZone: "UTC",
    });
    expect(created.name).toBe(JOB_NAME);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: JOB_NAME, schedule: "0 * * * *", timeZone: "UTC" });
  });

  test("listLocations returns the location page", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { locations: [{ name: "projects/p1/locations/us-central1", locationId: "us-central1" }] })
    );
    const client = makeClient(fetch);
    const page = await client.listLocations("projects/p1", { filter: "displayName=tokyo" });
    expect(page.locations?.[0]?.locationId).toBe("us-central1");
    expect(calls[0]?.url).toBe(
      "https://cloudscheduler.googleapis.com/v1/projects/p1/locations?filter=displayName%3Dtokyo"
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, { name: JOB_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const job = await client.getJob(JOB_NAME);
    expect(job.name).toBe(JOB_NAME);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: "quota" }, { "Retry-After": "1" })
        : jsonResponse(200, { name: JOB_NAME })
    );
    const started = Date.now();
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.getJob(JOB_NAME);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces a CloudSchedulerError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Requested entity was not found.", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getJob(JOB_NAME).catch((caught: unknown) => caught);
    expect(err instanceof CloudSchedulerError).toBe(true);
    const apiError = err as CloudSchedulerError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Requested entity was not found.");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: JOB_NAME }));
    let counter = 0;
    const client = new CloudSchedulerClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getJob(JOB_NAME);
    await client.getJob(JOB_NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new CloudSchedulerClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 10 });
    await expect(client.getJob(JOB_NAME)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("keeps resource-name separators and appends query strings", () => {
    const url = buildUrl(
      "https://cloudscheduler.googleapis.com",
      "/v1/{name}",
      { name: JOB_NAME },
      { pageSize: 10, cursor: undefined }
    );
    expect(url).toBe(`https://cloudscheduler.googleapis.com/v1/${JOB_NAME}?pageSize=10`);
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://cloudscheduler.googleapis.com", "/v1/{name}", { name: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: JOB_NAME })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://cloudscheduler.googleapis.com", "/v1/{name}")).toThrow();
  });

  test("never emits CR or LF into the URL", () => {
    const url = buildUrl("https://cloudscheduler.googleapis.com", "/v1/{name}", { name: JOB_NAME }, {
      fields: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_job handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: JOB_NAME }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_job", { name: JOB_NAME }, client);
    expect(result).toEqual({ name: JOB_NAME });
    expect(calls[0]?.url).toBe(`https://cloudscheduler.googleapis.com/v1/${JOB_NAME}`);
  });

  test("create_job handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: JOB_NAME }));
    const client = makeClient(fetch);
    const parent = "projects/p1/locations/us-central1";
    const result = await callMcpTool(
      "create_job",
      { parent, body: { name: JOB_NAME, schedule: "*/10 * * * *", timeZone: "Europe/Paris" } },
      client
    );
    expect(result).toEqual({ name: JOB_NAME });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://cloudscheduler.googleapis.com/v1/${parent}/jobs`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      name: JOB_NAME,
      schedule: "*/10 * * * *",
      timeZone: "Europe/Paris",
    });
  });

  test("run_job handler posts an empty request body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: JOB_NAME }));
    const client = makeClient(fetch);
    await callMcpTool("run_job", { name: JOB_NAME }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://cloudscheduler.googleapis.com/v1/${JOB_NAME}:run`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_job");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: JOB_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "../escape" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: JOB_NAME }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(9);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });
});
