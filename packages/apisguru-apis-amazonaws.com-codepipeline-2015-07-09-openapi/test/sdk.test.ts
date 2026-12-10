import { describe, expect, test } from "bun:test";
import {
  CodePipelineApiError,
  CodePipelineClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://codepipeline.us-east-1.amazonaws.com";
const PIPELINE_ARN = "arn:aws:codepipeline:us-east-1:123456789012:MyFirstPipeline";
const EXECUTION_ID = "01234567-89ab-cdef-0123-456789abcdef";
const JOB_ID = "1234abcd-12ab-34cd-56ef-1234567890ab";
const TARGET = (operationId: string): string => `${TARGET_PREFIX}.${operationId}`;

describe("CodePipelineClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listPipelines")).toBe(`${BASE}/listPipelines`);
    expect(new CodePipelineClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://codepipeline.eu-west-1.amazonaws.com/"
    );
  });

  test("createPipeline POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pipeline: { name: "MyFirstPipeline", version: 1 } })
    );
    const client = new CodePipelineClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createPipeline({
      pipeline: {
        name: "MyFirstPipeline",
        roleArn: "arn:aws:iam::123456789012:role/AWS-CodePipeline-Service",
        stages: [{ name: "Source", actions: [] }],
      },
      tags: [{ key: "team", value: "core" }],
    });

    expect((res.pipeline as JsonObject).version).toBe(1);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET("CreatePipeline")}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(TARGET("CreatePipeline"));
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.tags).toEqual([{ key: "team", value: "core" }]);
  });

  test("getPipelineState returns the parsed stage state payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        pipelineName: "MyFirstPipeline",
        pipelineVersion: 3,
        stageStates: [{ stageName: "Source" }],
      })
    );
    const client = new CodePipelineClient({ fetch });

    const res = await client.getPipelineState({ name: "MyFirstPipeline" });

    expect(res.pipelineVersion).toBe(3);
    expect((res.stageStates as JsonObject[])[0]?.stageName).toBe("Source");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET("GetPipelineState")}`);
    expect(call.headers.get("X-Amz-Target")).toBe(TARGET("GetPipelineState"));
  });

  test("listPipelines keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pipelines: [{ name: "MyFirstPipeline", version: 2 }], nextToken: "t2" })
    );
    const client = new CodePipelineClient({ fetch });

    const res = await client.listPipelines({ maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect((res.pipelines as JsonObject[])[0]?.name).toBe("MyFirstPipeline");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(url.hash).toBe(`#X-Amz-Target=${TARGET("ListPipelines")}`);
  });

  test("listWebhooks forwards MaxResults and NextToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ webhooks: [] }));
    const client = new CodePipelineClient({ fetch });

    const res = await client.listWebhooks({ MaxResults: 5, NextToken: "abc" });

    expect(res.webhooks).toEqual([]);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("abc");
    expect(url.hash).toBe(`#X-Amz-Target=${TARGET("ListWebhooks")}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ MaxResults: 5, NextToken: "abc" });
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/listPipelines", { a: undefined })).toBe("/listPipelines");
    expect(appendQuery("/listPipelines", { a: "1" })).toBe("/listPipelines?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tags: [{ key: "team", value: "core" }] });
    });
    const client = new CodePipelineClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ resourceArn: PIPELINE_ARN });

    expect((res.tags as JsonObject[])[0]?.key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws CodePipelineApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new CodePipelineClient({ fetch });

    let caught: unknown;
    try {
      await client.deletePipeline({ name: "MyFirstPipeline" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodePipelineApiError);
    const apiError = caught as CodePipelineApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodePipelineClient({ fetch, maxRetries: 1 });

    await expect(
      client.tagResource({ resourceArn: PIPELINE_ARN, tags: [{ key: "a", value: "b" }] })
    ).rejects.toBeInstanceOf(CodePipelineApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodePipelineClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.startPipelineExecution({ name: "MyFirstPipeline" })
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
    const client = new CodePipelineClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.acknowledgeJob({ jobId: JOB_ID, nonce: "3" })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listPipelines")).toBe(`${BASE}/listPipelines`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#X-Amz-Target=${TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 39 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(39);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(39);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=")).toBe(true);
    }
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
    expect(findTool("DeletePipeline")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DeletePipeline")?.inputSchema.safeParse({ name: "MyFirstPipeline" }).success
    ).toBe(true);
    expect(
      findTool("DeletePipeline")?.inputSchema.safeParse({ name: "bad name!" }).success
    ).toBe(false);
    expect(findTool("ListPipelines")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: "not-an-arn", tags: [] }).success
    ).toBe(false);
    expect(findTool("CreatePipeline")?.inputSchema.safeParse({ pipeline: { name: "x" } }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        pipelineExecutionId: EXECUTION_ID,
      })
    );
    const client = new CodePipelineClient({ fetch });

    const res = await callTool("StartPipelineExecution", { name: "MyFirstPipeline" }, client);

    expect((res as JsonObject).pipelineExecutionId).toBe(EXECUTION_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET("StartPipelineExecution")}`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodePipelineClient({ fetch });

    await expect(callTool("GetPipeline", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
