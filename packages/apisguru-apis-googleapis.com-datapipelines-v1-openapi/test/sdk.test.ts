import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const PIPELINE = "projects/demo/locations/us-central1/pipelines/pipe-1";
const LOCATION = "projects/demo/locations/us-central1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:run",
      "POST /v1/{name}:stop",
      "GET /v1/{parent}/jobs",
      "GET /v1/{parent}/pipelines",
      "POST /v1/{parent}/pipelines",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("datapipelines."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getPipeline issues GET on the resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PIPELINE, displayName: "demo" }));
    const client = new OrchidClient({ fetch });
    const pipeline = await client.getPipeline({ name: PIPELINE });
    expect(pipeline.displayName).toBe("demo");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1/${PIPELINE}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deletePipeline resolves an empty body to an empty object", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    const result = await client.deletePipeline({ name: PIPELINE });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("updatePipeline sends PATCH with updateMask and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PIPELINE, displayName: "renamed" }));
    const client = new OrchidClient({ fetch });
    await client.updatePipeline({ name: PIPELINE, updateMask: "displayName", body: { displayName: "renamed" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "renamed" });
  });

  test("runPipeline and stopPipeline POST to the custom verbs", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":run") ? json({ job: { id: "job-1" } }) : json({ name: PIPELINE, state: "STATE_ARCHIVED" })
    );
    const client = new OrchidClient({ fetch });
    const ran = await client.runPipeline({ name: PIPELINE });
    const stopped = await client.stopPipeline({ name: PIPELINE });
    expect(ran.job?.id).toBe("job-1");
    expect(stopped.state).toBe("STATE_ARCHIVED");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST /v1/${PIPELINE}:run`,
      `POST /v1/${PIPELINE}:stop`,
    ]);
  });

  test("listJobs and listPipelines forward paging and filter query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextPageToken: "next" }));
    const client = new OrchidClient({ fetch });
    await client.listJobs({ parent: PIPELINE, pageSize: 7 });
    await client.listPipelines({ parent: LOCATION, filter: "type:BATCH,status:ACTIVE", pageToken: "tok" });
    const jobsUrl = new URL(calls[0]?.url ?? "");
    const pipelinesUrl = new URL(calls[1]?.url ?? "");
    expect(jobsUrl.pathname).toBe(`/v1/${PIPELINE}/jobs`);
    expect(jobsUrl.searchParams.get("pageSize")).toBe("7");
    expect(pipelinesUrl.pathname).toBe(`/v1/${LOCATION}/pipelines`);
    expect(pipelinesUrl.searchParams.get("filter")).toBe("type:BATCH,status:ACTIVE");
    expect(pipelinesUrl.searchParams.get("pageToken")).toBe("tok");
  });

  test("createPipeline posts the pipeline body to the location collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PIPELINE, displayName: "new" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createPipeline({
      parent: LOCATION,
      body: { displayName: "new", type: "PIPELINE_TYPE_BATCH" },
    });
    expect(created.displayName).toBe("new");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "new", type: "PIPELINE_TYPE_BATCH" });
  });

  test("system query params and bearer token are applied to every request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "api-key", bearerToken: "oauth-token", quotaUser: "uq" });
    await client.getPipeline({ name: PIPELINE }, { query: { prettyPrint: true } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("quotaUser")).toBe("uq");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: PIPELINE })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPipeline({ name: PIPELINE })).resolves.toEqual({ name: PIPELINE });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPipeline({ name: PIPELINE }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deletePipeline({ name: PIPELINE })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listJobs({ parent: PIPELINE })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPipeline({ name: PIPELINE }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and unresolved path templates", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "a" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().buildUrl("/v1/{name}", {})).toThrow("Unresolved path parameter");
  });

  test("rejects CRLF injection in path parameters and headers", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1/{name}", { name: "a\r\nX-Injected: 1" })).toThrow("Invalid CRLF sequence");
    const hostile = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nX-Injected: 1" },
    });
    await expect(hostile.getPipeline({ name: PIPELINE })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects traversal segments instead of letting the URL normalise them", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/demo/../../admin" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => client.buildUrl("/v1/{name}", { name: "projects/./demo" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(client.buildUrl("/v1/{name}", { name: `${LOCATION}/pipelines/a b` }).pathname).toBe(
      `/v1/${LOCATION}/pipelines/a%20b`
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:run",
      "POST /v1/{name}:stop",
      "GET /v1/{parent}/jobs",
      "GET /v1/{parent}/pipelines",
      "POST /v1/{parent}/pipelines",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ name: PIPELINE, displayName: "demo" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "datapipelines_pipelines_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({ name: PIPELINE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: PIPELINE, displayName: "demo" });
  });

  test("list handler forwards filter params through the server", async () => {
    const { fetch, calls } = mockFetch(() => json({ pipelines: [{ name: PIPELINE }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("datapipelines_pipelines_list", {
      parent: LOCATION,
      filter: "status:ACTIVE",
      pageSize: 5,
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("status:ACTIVE");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("datapipelines_pipelines_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("datapipelines_pipelines_create", { parent: LOCATION });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
