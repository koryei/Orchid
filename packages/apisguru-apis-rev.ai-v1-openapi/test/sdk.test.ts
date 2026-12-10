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

const JOB = {
  id: "Umx5c6F7pH7r",
  status: "transcribed",
  created_on: "2018-05-05T23:23:22.29Z",
  duration_seconds: 356.24,
  language: "en",
  type: "async",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /account",
      "GET /jobs",
      "POST /jobs",
      "GET /jobs/{id}",
      "DELETE /jobs/{id}",
      "GET /jobs/{id}/captions",
      "GET /jobs/{id}/transcript",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAccount sends the bearer token and decodes the account", async () => {
    const account = { email: "jay@rev.ai", balance_seconds: 150 };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    await expect(client.getAccount()).resolves.toEqual(account);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.rev.ai/speechtotext/v1/account");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getListOfJobs forwards pagination query params", async () => {
    const { fetch, calls } = mockFetch(() => json([JOB]));
    const client = createClient({ fetch });
    const jobs = await client.getListOfJobs({ limit: 10, starting_after: "Umx5c6F7pH7r" });
    expect(jobs).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/speechtotext/v1/jobs");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("starting_after")).toBe("Umx5c6F7pH7r");
  });

  test("submitTranscriptionJob posts JSON and returns the created job", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const client = new OrchidClient({ fetch });
    const job = await client.submitTranscriptionJob({
      media_url: "https://www.rev.ai/FTC_Sample_1.mp3",
      metadata: "sample",
    });
    expect(job.id).toBe("Umx5c6F7pH7r");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      media_url: "https://www.rev.ai/FTC_Sample_1.mp3",
      metadata: "sample",
    });
  });

  test("getJobById and deleteJobById address the job path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(JOB) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getJobById("Umx5c6F7pH7r")).resolves.toEqual(JOB as never);
    await expect(client.deleteJobById("Umx5c6F7pH7r")).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.rev.ai/speechtotext/v1/jobs/Umx5c6F7pH7r");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("getCaptions returns raw text and honours the Accept header", async () => {
    const srt = "1\n00:00:01,210 --> 00:00:04,840\nHello there\n";
    const { fetch, calls } = mockFetch(
      () => new Response(srt, { status: 200, headers: { "Content-Type": "application/x-subrip" } })
    );
    const client = new OrchidClient({ fetch });
    const captions = await client.getCaptions("Umx5c6F7pH7r", { accept: "application/x-subrip", speaker_channel: 1 });
    expect(captions).toBe(srt);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/speechtotext/v1/jobs/Umx5c6F7pH7r/captions");
    expect(url.searchParams.get("speaker_channel")).toBe("1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/x-subrip");
  });

  test("getTranscriptById decodes Rev JSON transcripts", async () => {
    const transcript = { monologues: [{ speaker: 1, elements: [{ type: "text", value: "Hello" }] }] };
    const { fetch, calls } = mockFetch(() => json(transcript));
    const client = new OrchidClient({ fetch });
    await expect(client.getTranscriptById("Umx5c6F7pH7r")).resolves.toEqual(transcript);
    expect(calls[0]?.url).toBe("https://api.rev.ai/speechtotext/v1/jobs/Umx5c6F7pH7r/transcript");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "too many" }, 429, { "Retry-After": "0" }) : json(JOB)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJobById("Umx5c6F7pH7r")).resolves.toEqual(JOB as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAccount().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Authorization has been denied" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getListOfJobs()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects path traversal and CRLF injection attempts", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(JOB)).fetch });
    await expect(client.getJobById("../account")).rejects.toThrow("path traversal");
    expect(() => client.buildUrl("/account", { limit: "a\r\nX-Evil: 1" })).not.toThrow();
    const injected = new OrchidClient({ headers: { "X-Test": "a\nb" }, fetch: mockFetch(() => json(JOB)).fetch });
    await expect(injected.getAccount()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccount({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/account")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /account",
      "GET /jobs",
      "POST /jobs",
      "GET /jobs/{id}",
      "DELETE /jobs/{id}",
      "GET /jobs/{id}/captions",
      "GET /jobs/{id}/transcript",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("submit_transcription_job handler validates and posts the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "submit_transcription_job");
    if (!tool) {
      throw new Error("submit_transcription_job tool missing");
    }
    const invalid = await tool.handler({ language: "klingon" });
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({ media_url: "https://www.rev.ai/FTC_Sample_1.mp3" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(JOB as never);
    expect(calls[0]?.method).toBe("POST");
  });

  test("get_captions handler returns text and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/captions")
        ? new Response("1\n00:00:01,210 --> 00:00:04,840\nHi\n", { status: 200 })
        : json({ title: "could not find job" }, 404)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const captions = await server.callTool("get_captions", { id: "Umx5c6F7pH7r" });
    expect(captions.content[0]?.text).toContain("00:00:01,210");
    const missing = await server.callTool("get_transcript_by_id", { id: "Umx5c6F7pH7r" });
    expect(missing.isError).toBe(true);
    expect(missing.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete_job_by_id handler reports the deleted id", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_job_by_id", { id: "Umx5c6F7pH7r" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: "Umx5c6F7pH7r" });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
