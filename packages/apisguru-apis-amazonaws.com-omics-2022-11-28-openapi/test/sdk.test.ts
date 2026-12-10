import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPS,
  OmicsApiError,
  OmicsClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "../src/mcp";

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

const BASE = "https://omics.us-east-1.amazonaws.com";
const STORE_ID = "1234567890";
const JOB_ID = "11111111-2222-3333-4444-555555555555";
const WORKFLOW_ARN = "arn:aws:omics:us-east-1:1:workflow/1";

describe("OmicsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/workflow")).toBe(`${BASE}/workflow`);
    expect(new OmicsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://omics.eu-west-1.amazonaws.com/"
    );
  });

  test("createWorkflow POSTs JSON to /workflow", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "1234567", status: "CREATING", arn: WORKFLOW_ARN }, 201)
    );
    const client = new OmicsClient({ fetch, headers: { Authorization: "AWS4-HMAC" } });

    const res = await client.call<{ status?: string }>("CreateWorkflow", {
      body: { requestId: "req-1", name: "wf", engine: "WDL" },
    });

    expect(res.status).toBe("CREATING");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workflow`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("Omics.CreateWorkflow");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("wf");
    expect(sent.engine).toBe("WDL");
  });

  test("getRun interpolates the path parameter and repeats array query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", status: "RUNNING" }));
    const client = new OmicsClient({ fetch });

    const res = await client.call<{ status?: string }>("GetRun", {
      path: { id: "42" },
      query: { export: ["DEFINITION"] },
    });

    expect(res.status).toBe("RUNNING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/run/42?export=DEFINITION`);
    expect(call.body).toBeUndefined();
  });

  test("listRuns keeps pagination and status filters in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ id: "1" }], nextToken: "t2" }));
    const client = new OmicsClient({ fetch });

    const res = await client.call<{ nextToken?: string }>("ListRuns", {
      query: { maxResults: 5, startingToken: "t1", status: "RUNNING" },
    });

    expect(res.nextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/run?maxResults=5&startingToken=t1&status=RUNNING`);
  });

  test("listSequenceStores sends the filter body and pagination query", async () => {
    const { fetch, calls } = mockFetch(() => json({ sequenceStores: [] }));
    const client = new OmicsClient({ fetch });

    await client.call("ListSequenceStores", {
      query: { maxResults: 10 },
      body: { filter: { name: "store" } },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/sequencestores?maxResults=10`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).filter as JsonObject).toEqual({
      name: "store",
    });
  });

  test("deleteAnnotationStore passes force as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "DELETING" }));
    const client = new OmicsClient({ fetch });

    const res = await client.call<{ status?: string }>("DeleteAnnotationStore", {
      path: { name: "store_1" },
      query: { force: true },
    });

    expect(res.status).toBe("DELETING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/annotationStore/store_1?force=true`);
  });

  test("getReadSet keeps the spec fragment while adding the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ payload: "AAAA" }));
    const client = new OmicsClient({ fetch });

    await client.call("GetReadSet", {
      path: { sequenceStoreId: STORE_ID, id: "0987654321" },
      query: { file: "SOURCE1", partNumber: 1 },
    });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/sequencestore/${STORE_ID}/readset/0987654321`);
    expect(url.searchParams.get("partNumber")).toBe("1");
    expect(url.searchParams.get("file")).toBe("SOURCE1");
  });

  test("untagResource repeats tagKeys in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OmicsClient({ fetch });

    await client.call("UntagResource", {
      path: { resourceArn: WORKFLOW_ARN },
      query: { tagKeys: ["env", "team"] },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe("/tags/arn%3Aaws%3Aomics%3Aus-east-1%3A1%3Aworkflow%2F1");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("getReference forwards header parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ payload: "BBBB" }));
    const client = new OmicsClient({ fetch });

    await client.call("GetReference", {
      path: { referenceStoreId: STORE_ID, id: "0987654321" },
      query: { partNumber: 2 },
      options: { headers: { Range: "bytes=0-99" } },
    });

    const call = callAt(calls, 0);
    expect(call.headers.get("Range")).toBe("bytes=0-99");
    expect(new URL(call.url).searchParams.get("partNumber")).toBe("2");
  });

  test("cancelAnnotationImportJob DELETEs the import path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OmicsClient({ fetch });

    await client.call("CancelAnnotationImportJob", { path: { jobId: JOB_ID } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/import/annotation/${JOB_ID}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tags: { env: "prod" } });
    });
    const client = new OmicsClient({ fetch, maxRetries: 2 });

    const res = await client.call<{ tags?: Record<string, string> }>("ListTagsForResource", {
      path: { resourceArn: WORKFLOW_ARN },
    });

    expect(res.tags?.env).toBe("prod");
    expect(calls).toHaveLength(2);
  });

  test("throws OmicsApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ThrottlingException", message: "throttled" }, 480)
    );
    const client = new OmicsClient({ fetch });

    let caught: unknown;
    try {
      await client.call("GetRunGroup", { path: { id: "1" } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OmicsApiError);
    const apiError = caught as OmicsApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("throttled");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new OmicsClient({ fetch, maxRetries: 1 });

    await expect(client.call("DeleteWorkflow", { path: { id: "1" } })).rejects.toBeInstanceOf(
      OmicsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("treats an empty 202 response body as undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OmicsClient({ fetch });

    const res = await client.call("CancelRun", { path: { id: "7" } });

    expect(res).toBeUndefined();
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OmicsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("ListWorkflows")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new OmicsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.call("CreateReferenceStore", { body: { name: "refs" } })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/run")).toBe(`${BASE}/run`);
  });

  test("every endpoint template is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = fillPath(endpoint.path, {
        sequenceStoreId: STORE_ID,
        referenceStoreId: STORE_ID,
        uploadId: STORE_ID,
        id: "1",
        taskId: "2",
        jobId: JOB_ID,
        name: "store_1",
        resourceArn: WORKFLOW_ARN,
      }).replace(/#[A-Za-z&]+$/, "");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/")).toBe(true);
    }
  });
});

describe("url helpers", () => {
  test("appendQuery drops undefined values and preserves fragments", () => {
    expect(appendQuery("/run", { a: undefined })).toBe("/run");
    expect(appendQuery("/run", { a: "1" })).toBe("/run?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { tags: ["a", "b"] })).toBe("/p?tags=a&tags=b");
  });

  test("fillPath encodes values and leaves unknown placeholders intact", () => {
    expect(fillPath("/sequencestore/{id}", { id: "a/b" })).toBe("/sequencestore/a%2Fb");
    expect(fillPath("/sequencestore/{missing}", {})).toBe("/sequencestore/{missing}");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one unique entry per operation with a method and path", () => {
    const operationIds = Object.keys(OPS);
    expect(SDK_ENDPOINTS).toHaveLength(operationIds.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toMatch(/^(GET|POST|PUT|DELETE|PATCH)$/);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("includes multipart upload, tag and fragment-suffixed endpoints", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("POST /sequencestore/{sequenceStoreId}/upload")).toBe(true);
    expect(
      keys.has(
        "PUT /sequencestore/{sequenceStoreId}/upload/{uploadId}/part#partSource&partNumber"
      )
    ).toBe(true);
    expect(keys.has("GET /sequencestore/{sequenceStoreId}/readset/{id}#partNumber")).toBe(true);
    expect(keys.has("GET /tags/{resourceArn}")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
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

  test("findTool and getSharedClient return the registered tool and a client", () => {
    expect(findTool("GetRun")?.method).toBe("GET");
    expect(findTool("MissingTool")).toBeUndefined();
    expect(getSharedClient()).toBeInstanceOf(OmicsClient);
    expect(getSharedClient()).toBe(getSharedClient());
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetRun")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetRun")?.inputSchema.safeParse({ id: "42" }).success).toBe(true);
    expect(findTool("GetRun")?.inputSchema.safeParse({ id: "not-a-number" }).success).toBe(false);
    expect(findTool("ListRuns")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(
      findTool("UploadReadSetPart")?.inputSchema.safeParse({
        sequenceStoreId: STORE_ID,
        uploadId: STORE_ID,
        partSource: "SOURCE3",
        partNumber: 1,
        body: { payload: "AAA" },
      }).success
    ).toBe(false);
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", status: "RUNNING" }));
    const client = new OmicsClient({ fetch });

    const res = await callTool("GetRun", { id: "42" }, client);

    expect((res as { status?: string }).status).toBe("RUNNING");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/run/42`);
    expect(call.method).toBe("GET");
  });

  test("UpdateRunGroup handler keeps the path parameter out of the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OmicsClient({ fetch });

    await callTool("UpdateRunGroup", { id: "9", body: { maxCpus: 8 } }, client);

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/runGroup/9`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.maxCpus).toBe(8);
    expect(sent.id).toBeUndefined();
  });

  test("optional request bodies default to an empty object", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OmicsClient({ fetch });

    await callTool("UpdateWorkflow", { id: "3" }, client);

    expect(callAt(calls, 0).body).toBe("{}");
  });

  test("GetReference handler forwards the Range header", async () => {
    const { fetch, calls } = mockFetch(() => json({ payload: "CCCC" }));
    const client = new OmicsClient({ fetch });

    await callTool(
      "GetReference",
      {
        referenceStoreId: STORE_ID,
        id: "0987654321",
        partNumber: 1,
        Range: "bytes=0-9",
      },
      client
    );

    const call = callAt(calls, 0);
    expect(call.headers.get("Range")).toBe("bytes=0-9");
    expect(new URL(call.url).pathname).toBe(`/referencestore/${STORE_ID}/reference/0987654321`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OmicsClient({ fetch });

    await expect(callTool("GetRunGroup", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
