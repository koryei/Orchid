import { describe, expect, test } from "bun:test";
import {
  CLOUD_PLATFORM_SCOPE,
  DEFAULT_BASE_URL,
  RunApiError,
  RunClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  resolveSameOrigin,
  toSearchParams,
  type Job,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools, toolPath } from "../src/mcp";
import { EXPAND_PATH_CASES, UNSAFE_PATH_VALUES } from "./expand.snippet";
import {
  jsonResponse,
  notFoundResponse,
  rawTextResponse,
  throttledResponse,
} from "./raw-text.snippet";
import {
  JOB_NAME,
  JOB_RESOURCE,
  LIST_JOBS_PARAMS,
  SAMPLE_JOB,
  TO_SEARCH_PARAMS_CASES,
} from "./to-search-params.snippet";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://run.googleapis.com";

describe("RunClient", () => {
  test("defaults to the run.googleapis.com origin and locks requests to it", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().origin).toBe(BASE);
    expect(new RunClient({ baseUrl: "https://run.googleapis.com/" }).origin).toBe(BASE);
    expect(resolveSameOrigin(BASE, "/apis/run.googleapis.com/v1alpha1/x")).toBe(
      `${BASE}/apis/run.googleapis.com/v1alpha1/x`
    );
    expect(() => createClient().buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => createClient().buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("sends the bearer token and accepts the shared query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(SAMPLE_JOB));
    const client = new RunClient({ fetch, accessToken: "ya29.token" });

    const job = await client.getJob(JOB_NAME, { prettyPrint: true, xgafv: "2", alt: "json" });

    expect(job.kind).toBe("Job");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("GET");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/${JOB_RESOURCE}`);
    expect(call.headers.get("Authorization")).toBe("Bearer ya29.token");
    expect(call.headers.get("Accept")).toBe("application/json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("lists jobs and forwards paging and filter parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ kind: "JobsList", items: [SAMPLE_JOB], nextPageToken: "next-1" })
    );
    const client = new RunClient({ fetch });

    const res = await client.listJobs("namespaces/my-project", LIST_JOBS_PARAMS);

    expect(res.nextPageToken).toBe("next-1");
    expect(res.items).toHaveLength(1);
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/apis/run.googleapis.com/v1alpha1/namespaces/my-project/jobs");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("continue")).toBe("cursor");
    expect(url.searchParams.get("labelSelector")).toBe("env=prod");
    expect(url.searchParams.get("watch")).toBe("false");
    expect(url.searchParams.get("includeUninitialized")).toBe("true");
    expect(url.searchParams.get("resourceVersion")).toBe("42");
    expect(url.searchParams.get("fieldSelector")).toBe("metadata.name=nightly");
  });

  test("creates a job with a JSON body and no body for deletes", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "DELETE" ? jsonResponse({}) : jsonResponse(SAMPLE_JOB)
    );
    const client = new RunClient({ fetch });

    await client.createJob("namespaces/my-project", SAMPLE_JOB);
    const createCall = callAt(calls, 0);
    expect(createCall.method).toBe("POST");
    expect(createCall.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(createCall.body ?? "{}")).toEqual(SAMPLE_JOB);

    await client.deleteJob(JOB_NAME, { propagationPolicy: "Foreground", apiVersion: "v1" });
    const deleteCall = callAt(calls, 1);
    const url = new URL(deleteCall.url);
    expect(deleteCall.method).toBe("DELETE");
    expect(deleteCall.body).toBeUndefined();
    expect(url.pathname).toBe(`/${JOB_RESOURCE}`);
    expect(url.searchParams.get("propagationPolicy")).toBe("Foreground");
    expect(url.searchParams.get("apiVersion")).toBe("v1");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return throttledResponse("0");
      }
      return jsonResponse({ kind: "JobsList", items: [] });
    });
    const client = new RunClient({ fetch, maxRetries: 2 });

    const res = await client.listJobs("namespaces/p");

    expect(res.items).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws RunApiError with the parsed body on a 404", async () => {
    const { fetch, calls } = mockFetch(() => notFoundResponse("job not found"));
    const client = new RunClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getJob(JOB_NAME);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RunApiError);
    const apiError = caught as RunApiError;
    expect(apiError.status).toBe(404);
    const body = apiError.body as { error: { message: string } };
    expect(body.error.message).toBe("job not found");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text when the response is not JSON", async () => {
    const { fetch } = mockFetch(() => rawTextResponse("plain"));
    const client = new RunClient({ fetch });

    const res: unknown = await client.getJob(JOB_NAME);

    expect(res).toBe("plain");
  });

  test("honours an already aborted external signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RunClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getJob(JOB_NAME)).rejects.toThrow();
  });
});

describe("serialisation helpers", () => {
  for (const testCase of TO_SEARCH_PARAMS_CASES) {
    test(`toSearchParams: ${testCase.title}`, () => {
      const params = toSearchParams(testCase.input);
      for (const [key, value] of testCase.expected) {
        expect(params.get(key)).toBe(value);
      }
      for (const key of testCase.absent) {
        expect(params.get(key)).toBeNull();
      }
    });
  }

  for (const expandCase of EXPAND_PATH_CASES) {
    test(`expandPath: ${expandCase.title}`, () => {
      expect(expandPath(expandCase.template, expandCase.values)).toBe(expandCase.expected);
    });
  }

  test("expandPath rejects missing and unsafe path values", () => {
    expect(() => expandPath("/x/{name}", {})).toThrow(/Missing path parameter/);
    for (const [value, pattern] of UNSAFE_PATH_VALUES) {
      expect(() => expandPath("/x/{name}", { name: value })).toThrow(pattern);
    }
  });

  test("CLOUD_PLATFORM_SCOPE matches the spec security scheme", () => {
    expect(CLOUD_PLATFORM_SCOPE).toBe("https://www.googleapis.com/auth/cloud-platform");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares exactly the four OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(4);
    expect(keys).toEqual([
      "DELETE /apis/run.googleapis.com/v1alpha1/{name}",
      "GET /apis/run.googleapis.com/v1alpha1/{name}",
      "GET /apis/run.googleapis.com/v1alpha1/{parent}/jobs",
      "POST /apis/run.googleapis.com/v1alpha1/{parent}/jobs",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "run.namespaces.jobs.delete",
      "run.namespaces.jobs.get",
      "run.namespaces.jobs.list",
      "run.namespaces.jobs.create",
    ]);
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
    expect(findTool("run_namespaces_jobs_get")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("run_namespaces_jobs_get")?.inputSchema.safeParse({ name: JOB_NAME }).success
    ).toBe(true);
    expect(
      findTool("run_namespaces_jobs_list")?.inputSchema.safeParse({ parent: "p", limit: "ten" })
        .success
    ).toBe(false);
    expect(
      findTool("run_namespaces_jobs_create")?.inputSchema.safeParse({ parent: "p" }).success
    ).toBe(false);
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("get handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(SAMPLE_JOB));
    const client = new RunClient({ fetch });

    const res = await callTool("run_namespaces_jobs_get", { name: JOB_NAME }, client);

    expect((res as Job).kind).toBe("Job");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/${JOB_RESOURCE}`);
  });

  test("list handler forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ items: [] }));
    const client = new RunClient({ fetch });

    await callTool(
      "run_namespaces_jobs_list",
      { parent: "namespaces/my-project", limit: 10, watch: true },
      client
    );

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/apis/run.googleapis.com/v1alpha1/namespaces/my-project/jobs");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("watch")).toBe("true");
  });

  test("create handler posts the validated body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(SAMPLE_JOB));
    const client = new RunClient({ fetch });

    const res = await callTool(
      "run_namespaces_jobs_create",
      { parent: "namespaces/my-project", body: { metadata: { name: "nightly" } } },
      client
    );

    expect((res as Job).kind).toBe("Job");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(
      "/apis/run.googleapis.com/v1alpha1/namespaces/my-project/jobs"
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ metadata: { name: "nightly" } });
  });

  test("delete handler issues a DELETE and validates before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = new RunClient({ fetch });

    await callTool("run_namespaces_jobs_delete", { name: JOB_NAME }, client);
    expect(callAt(calls, 0).method).toBe("DELETE");

    await expect(callTool("run_namespaces_jobs_delete", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("callTool rejects unknown tool names and toolPath expands templates", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
    const tool = findTool("run_namespaces_jobs_list");
    if (tool === undefined) {
      throw new Error("list tool must exist");
    }
    expect(toolPath(tool, { parent: "namespaces/p" })).toBe(
      "/apis/run.googleapis.com/v1alpha1/namespaces/p/jobs"
    );
  });
});
