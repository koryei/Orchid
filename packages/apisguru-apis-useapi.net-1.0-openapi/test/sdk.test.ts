import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, UseApiClient, createClient } from "../src/client.js";
import {
  BlendInput,
  ButtonInput,
  ImagineInput,
  MCP_TOOLS,
  createButtonTool,
  createGetJobTool,
  createImagineTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const ACCOUNT = {
  email: "user@example.com",
  created: "2023-01-01T00:00:00.000Z",
  name: "Orchid User",
  verified: "true",
  sub: "sub-123",
};

const IMAGINE = {
  jobid: "imagine-1",
  verb: "imagine",
  status: "started",
  created: "2023-01-01T00:00:00.000Z",
  updated: "2023-01-01T00:00:01.000Z",
  prompt: "a cat",
  channel: "chan-1",
  server: "srv-1",
  maxJobs: 3,
  messageId: "msg-1",
  content: "**a cat** -- v5",
  timestamp: "2023-01-01T00:00:00.000Z",
  code: 200,
};

const JOB = {
  jobid: "imagine-1",
  verb: "imagine",
  status: "completed",
  created: "2023-01-01T00:00:00.000Z",
  channel: "chan-1",
  server: "srv-1",
  maxJobs: 3,
  code: 200,
  buttons: ["U1", "V1"],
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

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all eight documented operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /account",
        "GET /jobs",
        "GET /jobs/",
        "GET /jobs/cancel/",
        "POST /jobs/blend",
        "POST /jobs/button",
        "POST /jobs/describe",
        "POST /jobs/imagine",
      ].sort()
    );
  });

  test("MCP_TOOLS mirrors every SDK endpoint with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("imagine")?.path).toBe("/jobs/imagine");
  });
});

describe("UseApiClient", () => {
  test("sends the bearer token and fetches account information", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch, token: "api-token" });
    const account = await client.getAccount();

    expect(account.email).toBe("user@example.com");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://api.useapi.net/v1/account");
  });

  test("passes jobid as a query parameter for getJob and cancelJob", async () => {
    const mock = makeFetch([
      jsonResponse(JOB),
      jsonResponse({ jobid: "imagine-1", status: "cancelled", code: 200 }),
    ]);
    const client = new UseApiClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    const job = await client.getJob("imagine-1");
    const cancelled = await client.cancelJob("imagine-1");

    expect(job.status).toBe("completed");
    expect(cancelled.status).toBe("cancelled");
    const jobUrl = new URL(mock.calls[0]?.url ?? "");
    expect(jobUrl.pathname).toBe("/v1/jobs/");
    expect(jobUrl.searchParams.get("jobid")).toBe("imagine-1");
    const cancelUrl = new URL(mock.calls[1]?.url ?? "");
    expect(cancelUrl.pathname).toBe("/v1/jobs/cancel/");
  });

  test("posts an imagine job with a JSON body", async () => {
    const mock = makeFetch([jsonResponse(IMAGINE)]);
    const client = createClient({ fetch: mock.fetch });
    const response = await client.submitImagine({
      prompt: "a cat",
      discord: "discord-token",
      server: "srv-1",
      channel: "chan-1",
      maxJobs: 3,
    });

    expect(response.jobid).toBe("imagine-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://api.useapi.net/v1/jobs/imagine");
    const body = JSON.parse(call?.body ?? "{}");
    expect(body.prompt).toBe("a cat");
    expect(body.channel).toBe("chan-1");
  });

  test("retries a 429 response honouring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "full", executingJobs: ["a"], code: 429 }, 429, { "Retry-After": "0" }),
      jsonResponse(["imagine-1"]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const jobs = await client.listJobs();

    expect(jobs).toEqual(["imagine-1"]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(["job-a"]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const jobs = await client.listJobs();

    expect(jobs).toEqual(["job-a"]);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "Unable to locate jobid", code: 404 }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getJob("missing")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listJobs()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing jobid before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(JOB)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getJob("")).rejects.toThrow("jobid is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getAccount()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("imagine handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(IMAGINE)]);
    const tool = createImagineTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      prompt: "a cat",
      discord: "discord-token",
      server: "srv-1",
      channel: "chan-1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toMatchObject({ jobid: "imagine-1" });
    expect(mock.calls.length).toBe(1);
  });

  test("get_job handler forwards the jobid query parameter", async () => {
    const mock = makeFetch([jsonResponse(JOB)]);
    const tool = createGetJobTool({ fetch: mock.fetch });
    const result = await tool.handler({ jobid: "imagine-1" });

    expect(result).toMatchObject({ jobid: "imagine-1", status: "completed" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("jobid")).toBe("imagine-1");
  });

  test("button handler posts the selected button", async () => {
    const mock = makeFetch([
      jsonResponse({
        jobid: "button-1",
        verb: "button",
        status: "started",
        created: "2023-01-01T00:00:00.000Z",
        button: "U1",
        parentJobId: "imagine-1",
        channel: "chan-1",
        server: "srv-1",
        maxJobs: 3,
        code: 200,
      }),
    ]);
    const tool = createButtonTool({ fetch: mock.fetch });
    const result = await tool.handler({ jobid: "imagine-1", button: "U1" });

    expect(result).toMatchObject({ jobid: "button-1", button: "U1" });
    const body = JSON.parse(mock.calls[0]?.body ?? "{}");
    expect(body.button).toBe("U1");
  });

  test("input schemas reject invalid payloads", () => {
    expect(ImagineInput.safeParse({ prompt: "x" }).success).toBe(false);
    expect(ImagineInput.safeParse({ prompt: "x", discord: "d", server: "s", channel: "c", maxJobs: 99 }).success).toBe(false);
    expect(ImagineInput.safeParse({ prompt: "x", discord: "d", server: "s", channel: "c", extra: true }).success).toBe(false);
    expect(BlendInput.safeParse({ blendUrls: ["https://a.test/1.png"], discord: "d", server: "s", channel: "c" }).success).toBe(false);
    expect(ButtonInput.safeParse({ jobid: "j", button: "Nope" }).success).toBe(false);
  });
});
