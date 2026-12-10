import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SwfApiError,
  SwfClient,
  TARGET_PREFIX,
  createClient,
  regionEndpoint,
  targetPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools, toRequestBody } from "../src/mcp";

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

const BASE = "https://swf.us-east-1.amazonaws.com";
const DOMAIN = "orders-domain";
const WORKFLOW_ID = "order-1234";

describe("SwfClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://swf.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl(targetPath("ListDomains"))).toBe(
      `${BASE}/#X-Amz-Target=SimpleWorkflowService.ListDomains`
    );
    expect(new SwfClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://swf.eu-west-1.amazonaws.com/"
    );
  });

  test("registerDomain POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new SwfClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.registerDomain({
      name: DOMAIN,
      workflowExecutionRetentionPeriodInDays: "30",
    });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=SimpleWorkflowService.RegisterDomain`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.RegisterDomain`);
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      name: DOMAIN,
      workflowExecutionRetentionPeriodInDays: "30",
    });
  });

  test("startWorkflowExecution returns the run id", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "run-abc" }));
    const client = new SwfClient({ fetch });

    const res = await client.startWorkflowExecution({
      domain: DOMAIN,
      workflowId: WORKFLOW_ID,
      workflowType: { name: "order", version: "1.0" },
    });

    expect(res.runId).toBe("run-abc");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      `${TARGET_PREFIX}.StartWorkflowExecution`
    );
  });

  test("pollForDecisionTask returns the decision task payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        taskToken: "tok-1",
        startedEventId: 3,
        workflowExecution: { workflowId: WORKFLOW_ID, runId: "run-abc" },
        workflowType: { name: "order", version: "1.0" },
        events: [{ eventId: 1 }],
      })
    );
    const client = new SwfClient({ fetch });

    const res = await client.pollForDecisionTask({
      domain: DOMAIN,
      taskList: { name: "decisions" },
    });

    expect(res.taskToken).toBe("tok-1");
    expect(res.events).toHaveLength(1);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      `${TARGET_PREFIX}.PollForDecisionTask`
    );
  });

  test("getWorkflowExecutionHistory appends pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ events: [], nextPageToken: "p-2" }));
    const client = new SwfClient({ fetch });

    const res = await client.getWorkflowExecutionHistory(
      { domain: DOMAIN, execution: { workflowId: WORKFLOW_ID, runId: "run-abc" } },
      { query: { maximumPageSize: 5, nextPageToken: "p-1" } }
    );

    expect(res.nextPageToken).toBe("p-2");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/?maximumPageSize=5&nextPageToken=p-1#X-Amz-Target=SimpleWorkflowService.GetWorkflowExecutionHistory`
    );
  });

  test("describeDomain returns the domain detail", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ domainInfo: { name: DOMAIN, status: "REGISTERED" }, configuration: {} })
    );
    const client = new SwfClient({ fetch });

    const res = await client.describeDomain({ name: DOMAIN });

    expect(res.domainInfo.name).toBe(DOMAIN);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.DescribeDomain`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ count: 3, truncated: false });
    });
    const client = new SwfClient({ fetch, maxRetries: 2 });

    const res = await client.countPendingActivityTasks({
      domain: DOMAIN,
      taskList: { name: "activities" },
    });

    expect(res.count).toBe(3);
    expect(calls).toHaveLength(2);
  });

  test("throws SwfApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "UnknownResourceFault", message: "unknown domain" }, 480)
    );
    const client = new SwfClient({ fetch });

    let caught: unknown;
    try {
      await client.describeDomain({ name: DOMAIN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SwfApiError);
    const apiError = caught as SwfApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("unknown domain");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SwfClient({ fetch, maxRetries: 1 });

    await expect(client.deprecateDomain({ name: DOMAIN })).rejects.toBeInstanceOf(SwfApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SwfClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.pollForActivityTask({ domain: DOMAIN, taskList: { name: "activities" } })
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
    const client = new SwfClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeDomain({ name: DOMAIN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, targetPath("ListDomains"))).toBe(
      `${BASE}/#X-Amz-Target=SimpleWorkflowService.ListDomains`
    );
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/domains/{name}/tags", { name: "a b" })).toBe("/domains/a%20b/tags");
    expect(() => expandPath("/domains/{name}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/domains/{name}", { name: ".." })).toThrow(/Invalid path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/domains", { maximumPageSize: undefined })).toBe("/domains");
    expect(appendQuery("/domains", { maximumPageSize: 5 })).toBe("/domains?maximumPageSize=5");
    expect(appendQuery("/p?x=0#f", { nextPageToken: "m" })).toBe("/p?x=0&nextPageToken=m#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation as a unique POST path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /#X-Amz-Target=SimpleWorkflowService.RegisterDomain")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=SimpleWorkflowService.UntagResource")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
  });

  test("covers the documented thirty-seven SWF operations", () => {
    expect(OPERATION_IDS).toHaveLength(37);
    expect(new Set(OPERATION_IDS).size).toBe(37);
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

  test("input schemas are strict and reject invalid payloads", () => {
    expect(findTool("DescribeDomain")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeDomain")?.inputSchema.safeParse({ name: DOMAIN }).success).toBe(true);
    expect(
      findTool("DescribeDomain")?.inputSchema.safeParse({ name: DOMAIN, unexpected: 1 }).success
    ).toBe(false);
    expect(
      findTool("ListDomains")?.inputSchema.safeParse({ registrationStatus: "BROKEN" }).success
    ).toBe(false);
    expect(
      findTool("ListDomains")?.inputSchema.safeParse({ registrationStatus: "REGISTERED" }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ runId: "run-xyz" }));
    const client = new SwfClient({ fetch });

    const res = await callTool(
      "StartWorkflowExecution",
      {
        domain: DOMAIN,
        workflowId: WORKFLOW_ID,
        workflowType: { name: "order", version: "1.0" },
      },
      client
    );

    expect((res as { runId?: string }).runId).toBe("run-xyz");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=SimpleWorkflowService.StartWorkflowExecution`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Domain: DOMAIN,
      WorkflowId: WORKFLOW_ID,
      WorkflowType: { name: "order", version: "1.0" },
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SwfClient({ fetch });

    await expect(callTool("DescribeDomain", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("toRequestBody converts camelCase input to PascalCase JSON", () => {
    expect(toRequestBody({ taskToken: "t", signalName: "s", missing: undefined })).toEqual({
      TaskToken: "t",
      SignalName: "s",
    });
  });
});
