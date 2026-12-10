import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MediaServicesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JobCollection,
  type Transform,
  type TransformCollection,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "contosoresources";
const ACCOUNT = "contosomedia";
const TRANSFORM = "SampleTransform";
const JOB = "job1";

const BASE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaServices/${ACCOUNT}`;
const SPEC_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}";

const account = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };

const TRANSFORM_ITEM: Transform = {
  id: `${BASE_PATH}/transforms/${TRANSFORM}`,
  name: TRANSFORM,
  type: "Microsoft.Media/mediaservices/transforms",
  properties: {
    description: "A sample transform.",
    outputs: [{ onError: "StopProcessingJob", relativePriority: "Normal" }],
  },
};

const TRANSFORM_COLLECTION: TransformCollection = { value: [TRANSFORM_ITEM] };

const JOB_COLLECTION: JobCollection = {
  value: [
    {
      name: JOB,
      properties: { state: "Queued", priority: "Low" },
      type: "Microsoft.Media/mediaservices/transforms/jobs",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain(`GET ${SPEC_BASE}/transforms`);
    expect(keys).toContain(`DELETE ${SPEC_BASE}/transforms/{transformName}`);
    expect(keys).toContain(`GET ${SPEC_BASE}/transforms/{transformName}`);
    expect(keys).toContain(`PATCH ${SPEC_BASE}/transforms/{transformName}`);
    expect(keys).toContain(`PUT ${SPEC_BASE}/transforms/{transformName}`);
    expect(keys).toContain(`GET ${SPEC_BASE}/transforms/{transformName}/jobs`);
    expect(keys).toContain(`DELETE ${SPEC_BASE}/transforms/{transformName}/jobs/{jobName}`);
    expect(keys).toContain(`GET ${SPEC_BASE}/transforms/{transformName}/jobs/{jobName}`);
    expect(keys).toContain(`PUT ${SPEC_BASE}/transforms/{transformName}/jobs/{jobName}`);
    expect(keys).toContain(`POST ${SPEC_BASE}/transforms/{transformName}/jobs/{jobName}/cancelJob`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("MediaServicesClient", () => {
  test("listTransforms builds the ARM path with api-version and filters", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORM_COLLECTION));
    const client = new MediaServicesClient({ fetch, accessToken: "token-value" });
    const result = await client.listTransforms({ ...account, filter: "name eq 'a'", top: 5, skip: 2 });
    expect(result).toEqual(TRANSFORM_COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(`${BASE_PATH}/transforms`);
    expect(url.searchParams.get("api-version")).toBe("2018-03-30-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("getTransform encodes the transform name path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORM_ITEM));
    const client = createClient({ fetch });
    const result = await client.getTransform({ ...account, transformName: "name with/slash" });
    expect(result.name).toBe(TRANSFORM);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/transforms/name%20with%2Fslash")).toBe(true);
  });

  test("createOrUpdateTransform issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORM_ITEM));
    const client = new MediaServicesClient({ fetch });
    const result = await client.createOrUpdateTransform({
      ...account,
      transformName: TRANSFORM,
      body: { properties: { description: "updated" } },
    });
    expect(result).toEqual(TRANSFORM_ITEM);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { description: "updated" } });
  });

  test("updateTransform issues PATCH and deleteTransform tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(TRANSFORM_ITEM) : new Response(null, { status: 204 })
    );
    const client = new MediaServicesClient({ fetch });
    const updated = await client.updateTransform({
      ...account,
      transformName: TRANSFORM,
      body: { properties: { description: "updated" } },
    });
    expect(updated.name).toBe(TRANSFORM);
    const deleted = await client.deleteTransform({ ...account, transformName: TRANSFORM });
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("listJobs targets the nested jobs collection", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_COLLECTION));
    const client = new MediaServicesClient({ fetch });
    const result = await client.listJobs({ ...account, transformName: TRANSFORM });
    expect(result.value?.[0]?.name).toBe(JOB);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/transforms/${TRANSFORM}/jobs`)).toBe(true);
  });

  test("createJob, getJob and deleteJob hit the job path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json({ name: JOB })
    );
    const client = new MediaServicesClient({ fetch });
    const created = await client.createJob({
      ...account,
      transformName: TRANSFORM,
      jobName: JOB,
      body: { properties: { description: "job" } },
    });
    expect(created.name).toBe(JOB);
    const fetched = await client.getJob({ ...account, transformName: TRANSFORM, jobName: JOB });
    expect(fetched.name).toBe(JOB);
    const removed = await client.deleteJob({ ...account, transformName: TRANSFORM, jobName: JOB });
    expect(removed).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname.endsWith(`/transforms/${TRANSFORM}/jobs/${JOB}`)).toBe(true);
    }
  });

  test("cancelJob posts to the cancelJob action", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new MediaServicesClient({ fetch });
    await client.cancelJob({ ...account, transformName: TRANSFORM, jobName: JOB });
    expect(calls[0]?.method).toBe("POST");
    expect(
      new URL(calls[0]?.url ?? "").pathname.endsWith(`/transforms/${TRANSFORM}/jobs/${JOB}/cancelJob`)
    ).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(TRANSFORM_COLLECTION)
    );
    const client = new MediaServicesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTransforms(account)).resolves.toEqual(TRANSFORM_COLLECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const body = { error: { code: "ServiceUnavailable", message: "down" } };
    const { fetch, calls } = mockFetch(() => json(body, 503));
    const client = new MediaServicesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTransforms(account).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 404 errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new MediaServicesClient({ fetch, maxRetries: 3 });
    await expect(client.getTransform({ ...account, transformName: TRANSFORM })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MediaServicesClient({ fetch, maxRetries: 0 });
    await expect(client.listTransforms(account)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new MediaServicesClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/transforms")).toThrow("Unsupported protocol");
    expect(() => client.getTransform({ ...account, transformName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(TRANSFORM_COLLECTION));
    const client = new MediaServicesClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Test": "a\r\nX-Evil: 1" },
    });
    await expect(client.listTransforms(account)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MediaServicesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTransforms({ ...account, signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(`GET ${SPEC_BASE}/transforms`);
    expect(keys).toContain(`POST ${SPEC_BASE}/transforms/{transformName}/jobs/{jobName}/cancelJob`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("transforms_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORM_COLLECTION));
    const tools = createMcpTools(new MediaServicesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "transforms_list");
    if (!tool) {
      throw new Error("transforms_list tool missing");
    }
    const result = await tool.handler(account);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TRANSFORM_COLLECTION));
    expect(calls).toHaveLength(1);
  });

  test("transforms_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new MediaServicesClient({ fetch }));
    const invalid = await server.callTool("transforms_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("transforms_get", { ...account, transformName: TRANSFORM });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("jobs_list returns the collection and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(JOB_COLLECTION));
    const server = createMcpServer(new MediaServicesClient({ fetch }));
    const ok = await server.callTool("jobs_list", { ...account, transformName: TRANSFORM });
    expect(ok.isError).toBeUndefined();
    const parsed = JSON.parse(ok.content[0]?.text ?? "{}") as JobCollection;
    expect(parsed.value?.[0]?.name).toBe(JOB);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("jobs_cancel_job handler posts and serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new MediaServicesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "jobs_cancel_job");
    if (!tool) {
      throw new Error("jobs_cancel_job tool missing");
    }
    const result = await tool.handler({ ...account, transformName: TRANSFORM, jobName: JOB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("transforms_create_or_update rejects an unknown body field", async () => {
    const { fetch } = mockFetch(() => json(TRANSFORM_ITEM));
    const tools = createMcpTools(new MediaServicesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "transforms_create_or_update");
    if (!tool) {
      throw new Error("transforms_create_or_update tool missing");
    }
    const result = await tool.handler({
      ...account,
      transformName: TRANSFORM,
      body: { properties: { description: "x", bogus: true } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
