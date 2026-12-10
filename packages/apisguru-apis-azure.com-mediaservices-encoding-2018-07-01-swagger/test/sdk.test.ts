import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Job,
  type JobCollection,
  type Transform,
  type TransformCollection,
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "contosoresources";
const ACCOUNT = "contosomedia";
const TRANSFORM = "sampleTransform";
const JOB = "job1";
const PREFIX = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Media/mediaServices/${ACCOUNT}`;
const SPEC_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Media/mediaServices/{accountName}";

const TRANSFORM_BODY: Transform = {
  properties: {
    description: "A sample Transform using the Standard Encoder with a built-in preset.",
    outputs: [
      {
        onError: "StopProcessingJob",
        preset: {
          "@odata.type": "#Microsoft.Media.BuiltInStandardEncoderPreset",
          presetName: "AdaptiveStreaming",
        },
        relativePriority: "Normal",
      },
    ],
  },
};

const TRANSFORM_COLLECTION: TransformCollection = { value: [{ name: TRANSFORM, ...TRANSFORM_BODY }] };

const JOB_INPUT = { "@odata.type": "#Microsoft.Media.JobInputAsset", assetName: "job1-InputAsset" };
const JOB_OUTPUTS = [{ "@odata.type": "#Microsoft.Media.JobOutputAsset", assetName: "job1-OutputAsset" }];

const JOB_BODY: Job = {
  properties: {
    input: JOB_INPUT,
    outputs: JOB_OUTPUTS,
    priority: "Normal",
  },
};

const JOB_UPDATE_BODY: Job = {
  properties: {
    input: JOB_INPUT,
    outputs: JOB_OUTPUTS,
    priority: "High",
  },
};

const JOB_COLLECTION: JobCollection = { value: [{ name: JOB, ...JOB_BODY }] };

const account = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };
const transformParams = { ...account, transformName: TRANSFORM };
const jobParams = { ...transformParams, jobName: JOB };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(`GET ${SPEC_PREFIX}/transforms`);
    expect(keys).toContain(`DELETE ${SPEC_PREFIX}/transforms/{transformName}`);
    expect(keys).toContain(`GET ${SPEC_PREFIX}/transforms/{transformName}`);
    expect(keys).toContain(`PATCH ${SPEC_PREFIX}/transforms/{transformName}`);
    expect(keys).toContain(`PUT ${SPEC_PREFIX}/transforms/{transformName}`);
    expect(keys).toContain(`GET ${SPEC_PREFIX}/transforms/{transformName}/jobs`);
    expect(keys).toContain(`DELETE ${SPEC_PREFIX}/transforms/{transformName}/jobs/{jobName}`);
    expect(keys).toContain(`GET ${SPEC_PREFIX}/transforms/{transformName}/jobs/{jobName}`);
    expect(keys).toContain(`PATCH ${SPEC_PREFIX}/transforms/{transformName}/jobs/{jobName}`);
    expect(keys).toContain(`PUT ${SPEC_PREFIX}/transforms/{transformName}/jobs/{jobName}`);
    expect(keys).toContain(`POST ${SPEC_PREFIX}/transforms/{transformName}/jobs/{jobName}/cancelJob`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("transformsList sends api-version plus OData filter and orderby", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORM_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.transformsList({
      ...account,
      filter: "properties/created gt 2018-09-27",
      orderby: "name desc",
    });
    expect(result).toEqual(TRANSFORM_COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${PREFIX}/transforms`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(url.searchParams.get("$filter")).toBe("properties/created gt 2018-09-27");
    expect(url.searchParams.get("$orderby")).toBe("name desc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("transformsGet encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORM_BODY));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.transformsGet({ ...transformParams, transformName: "sample Encode" });
    expect(result).toEqual(TRANSFORM_BODY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PREFIX}/transforms/sample%20Encode`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("transformsCreateOrUpdate issues PUT with the JSON body and honours 201", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORM_BODY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.transformsCreateOrUpdate({ ...transformParams, body: TRANSFORM_BODY });
    expect(result.properties?.outputs).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("transformsUpdate issues PATCH and transformsDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(TRANSFORM_BODY) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.transformsUpdate({
      ...transformParams,
      body: { ...TRANSFORM_BODY, properties: { ...TRANSFORM_BODY.properties, outputs: [] } },
    });
    const deleted = await client.transformsDelete(transformParams);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("jobsList targets the jobs sub-resource with filters", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_COLLECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.jobsList({ ...transformParams, filter: "name eq 'job1'" });
    expect(result).toEqual(JOB_COLLECTION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PREFIX}/transforms/${TRANSFORM}/jobs`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'job1'");
  });

  test("jobsGet, jobsCreate and jobsUpdate use GET, PUT and PATCH on the job path", async () => {
    const { fetch, calls } = mockFetch(() => json(JOB_BODY, 200));
    const client = new OrchidClient({ fetch });
    await client.jobsGet(jobParams);
    await client.jobsCreate({ ...jobParams, body: JOB_BODY });
    await client.jobsUpdate({ ...jobParams, body: JOB_UPDATE_BODY });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${PREFIX}/transforms/${TRANSFORM}/jobs/${JOB}`
    );
  });

  test("jobsDelete and jobsCancelJob issue DELETE and POST", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.jobsDelete(jobParams);
    await client.jobsCancelJob(jobParams);
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${PREFIX}/transforms/${TRANSFORM}/jobs/${JOB}/cancelJob`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TRANSFORM_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.transformsGet(transformParams)).resolves.toEqual(TRANSFORM_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.transformsList(account).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.transformsGet(transformParams)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.transformsList(account)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/transforms")).toThrow("Unsupported protocol");
    expect(() => client.transformsGet({ ...transformParams, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.transformsList(account, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("transforms_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TRANSFORM_COLLECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "transforms_list");
    if (!tool) {
      throw new Error("transforms_list tool missing");
    }
    const result = await tool.handler(account);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TRANSFORM_COLLECTION));
  });

  test("transforms_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("transforms_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("transforms_get", transformParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("jobs_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(JOB_COLLECTION)).fetch }));
    const ok = await server.callTool("jobs_list", transformParams);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(JOB_COLLECTION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });

  test("jobs_cancel_job handler posts and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "jobs_cancel_job");
    if (!tool) {
      throw new Error("jobs_cancel_job tool missing");
    }
    const result = await tool.handler(jobParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });

  test("transform mutation tools forward the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(TRANSFORM_BODY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("transforms_create_or_update", {
      ...transformParams,
      body: TRANSFORM_BODY,
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("transforms_update", {
      ...transformParams,
      body: TRANSFORM_BODY,
    });
    expect(updated.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
  });
});
