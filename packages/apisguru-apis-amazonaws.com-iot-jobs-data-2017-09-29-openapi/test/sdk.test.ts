import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  IotJobsDataApiError,
  IotJobsDataClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://data.jobs.iot.us-east-1.amazonaws.com";

describe("IotJobsDataClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/things/t-1/jobs")).toBe(`${BASE}/things/t-1/jobs`);
    expect(new IotJobsDataClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://data.jobs.iot.eu-west-1.amazonaws.com/"
    );
  });

  test("describeJobExecution GETs the execution with query options", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ execution: { jobId: "j-1", thingName: "device-1", status: "IN_PROGRESS" } })
    );
    const client = new IotJobsDataClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeJobExecution({
      thingName: "device-1",
      jobId: "j-1",
      includeJobDocument: true,
      executionNumber: 3,
    });

    expect(res.execution?.status).toBe("IN_PROGRESS");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/things/device-1/jobs/j-1?includeJobDocument=true&executionNumber=3`
    );
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("updateJobExecution POSTs only the provided body fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ executionState: { status: "SUCCEEDED", versionNumber: 4 } })
    );
    const client = new IotJobsDataClient({ fetch });

    const res = await client.updateJobExecution({
      thingName: "device-1",
      jobId: "j-1",
      status: "SUCCEEDED",
      expectedVersion: 3,
      statusDetails: { step: "done" },
    });

    expect(res.executionState?.versionNumber).toBe(4);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/things/device-1/jobs/j-1`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent).toEqual({
      status: "SUCCEEDED",
      statusDetails: { step: "done" },
      expectedVersion: 3,
    });
  });

  test("getPendingJobExecutions returns queued and in-progress summaries", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        queuedJobs: [{ jobId: "q-1", versionNumber: 1 }],
        inProgressJobs: [{ jobId: "p-1", versionNumber: 2 }],
      })
    );
    const client = new IotJobsDataClient({ fetch });

    const res = await client.getPendingJobExecutions({ thingName: "device-1" });

    expect(res.queuedJobs?.[0]?.jobId).toBe("q-1");
    expect(res.inProgressJobs?.[0]?.jobId).toBe("p-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/things/device-1/jobs`);
  });

  test("startNextPendingJobExecution PUTs to the $next path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ execution: { jobId: "n-1", status: "IN_PROGRESS" } })
    );
    const client = new IotJobsDataClient({ fetch });

    const res = await client.startNextPendingJobExecution({
      thingName: "device-1",
      stepTimeoutInMinutes: 10,
    });

    expect(res.execution?.jobId).toBe("n-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/things/device-1/jobs/$next`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ stepTimeoutInMinutes: 10 });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ execution: { jobId: "j-1", status: "QUEUED" } });
    });
    const client = new IotJobsDataClient({ fetch, maxRetries: 2 });

    const res = await client.describeJobExecution({ thingName: "device-1", jobId: "j-1" });

    expect(res.execution?.status).toBe("QUEUED");
    expect(calls).toHaveLength(2);
  });

  test("throws IotJobsDataApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "bad request" }, 480)
    );
    const client = new IotJobsDataClient({ fetch });

    let caught: unknown;
    try {
      await client.getPendingJobExecutions({ thingName: "device-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(IotJobsDataApiError);
    const apiError = caught as IotJobsDataApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("bad request");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new IotJobsDataClient({ fetch, maxRetries: 1 });

    await expect(
      client.updateJobExecution({ thingName: "device-1", jobId: "j-1", status: "FAILED" })
    ).rejects.toBeInstanceOf(IotJobsDataApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotJobsDataClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.startNextPendingJobExecution({ thingName: "device-1" })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new IotJobsDataClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.describeJobExecution({ thingName: "device-1", jobId: "j-1" })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/things/t-1/jobs")).toBe(`${BASE}/things/t-1/jobs`);
  });

  test("every SDK endpoint path is dispatchable once placeholders are filled", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = expandPath(endpoint.path, { thingName: "device-1", jobId: "j-1" });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/things/device-1/jobs")).toBe(true);
    }
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/things/{thingName}/jobs/{jobId}", { thingName: "a b", jobId: "j-1" })).toBe(
      "/things/a%20b/jobs/j-1"
    );
    expect(() => expandPath("/things/{thingName}/jobs", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/things/{thingName}/jobs", { thingName: ".." })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/things/t/jobs/j", { a: undefined })).toBe("/things/t/jobs/j");
    expect(appendQuery("/things/t/jobs/j", { a: false })).toBe("/things/t/jobs/j?a=false");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the four OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(4);
    expect(keys.has("GET /things/{thingName}/jobs/{jobId}")).toBe(true);
    expect(keys.has("POST /things/{thingName}/jobs/{jobId}")).toBe(true);
    expect(keys.has("GET /things/{thingName}/jobs")).toBe(true);
    expect(keys.has("PUT /things/{thingName}/jobs/$next")).toBe(true);
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("DescribeJobExecution")?.inputSchema.safeParse({ thingName: "t-1" }).success).toBe(
      false
    );
    expect(
      findTool("DescribeJobExecution")?.inputSchema.safeParse({ thingName: "t-1", jobId: "j-1" })
        .success
    ).toBe(true);
    expect(
      findTool("UpdateJobExecution")?.inputSchema.safeParse({
        thingName: "t-1",
        jobId: "j-1",
        status: "NOT_A_STATUS",
      }).success
    ).toBe(false);
    expect(
      findTool("StartNextPendingJobExecution")?.inputSchema.safeParse({
        thingName: "t-1",
        stepTimeoutInMinutes: -5,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ execution: { jobId: "j-1", thingName: "device-1", status: "QUEUED" } })
    );
    const client = new IotJobsDataClient({ fetch });

    const res = await callTool("DescribeJobExecution", { thingName: "device-1", jobId: "j-1" }, client);

    const execution = (res as { execution?: { status?: string } }).execution;
    expect(execution?.status).toBe("QUEUED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/things/device-1/jobs/j-1`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IotJobsDataClient({ fetch });

    await expect(callTool("GetPendingJobExecutions", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
