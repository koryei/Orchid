import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  StepFunctionsApiError,
  StepFunctionsClient,
  TARGET_PREFIX,
  appendQuery,
  createClient,
  resolveSameOrigin,
  targetPath,
  type FetchLike,
  type JsonObject,
  type OperationId,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl: FetchLike = async (input, init) => {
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
  return { fetch: impl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.0" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

function sentBody(call: RecordedCall): JsonObject {
  return JSON.parse(call.body ?? "{}") as JsonObject;
}

const BASE = "https://states.us-east-1.amazonaws.com";
const STATE_MACHINE_ARN = "arn:aws:states:us-east-1:123456789012:stateMachine:order-flow";
const EXECUTION_ARN = "arn:aws:states:us-east-1:123456789012:execution:order-flow:run-0001";

describe("StepFunctionsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(targetPath("ListStateMachines"))).toBe(
      `${BASE}/#X-Amz-Target=AWSStepFunctions.ListStateMachines`
    );
    expect(new StepFunctionsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://states.eu-west-1.amazonaws.com/"
    );
  });

  test("createStateMachine POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ stateMachineArn: STATE_MACHINE_ARN, creationDate: "2024-01-01T00:00:00Z" })
    );
    const client = new StepFunctionsClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createStateMachine({
      name: "order-flow",
      definition: '{"StartAt":"Submit","States":{}}',
      roleArn: "arn:aws:iam::123456789012:role/states-role",
      type: "STANDARD",
    });

    expect(res.stateMachineArn).toBe(STATE_MACHINE_ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSStepFunctions.CreateStateMachine`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.0");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.CreateStateMachine`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = sentBody(call);
    expect(sent.name).toBe("order-flow");
    expect(sent.type).toBe("STANDARD");
  });

  test("getExecutionHistory keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ events: [{ id: 1, type: "ExecutionStarted" }], nextToken: "t2" })
    );
    const client = new StepFunctionsClient({ fetch });

    const res = await client.getExecutionHistory({
      executionArn: EXECUTION_ARN,
      maxResults: 5,
      nextToken: "t1",
      reverseOrder: true,
    });

    expect(res.events).toHaveLength(1);
    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=5&nextToken=t1#X-Amz-Target=AWSStepFunctions.GetExecutionHistory`
    );
    const sent = sentBody(call);
    expect(sent.executionArn).toBe(EXECUTION_ARN);
    expect(sent.reverseOrder).toBe(true);
  });

  test("listStateMachines omits empty pagination params from the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ stateMachines: [] }));
    const client = new StepFunctionsClient({ fetch });

    await client.listStateMachines({});
    await client.listStateMachines({ maxResults: 10 });

    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=AWSStepFunctions.ListStateMachines`);
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/?maxResults=10#X-Amz-Target=AWSStepFunctions.ListStateMachines`
    );
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/#X-Amz-Target=Op", { maxResults: 2 })).toBe(
      "/?maxResults=2#X-Amz-Target=Op"
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ stateMachines: [{ name: "order-flow" }] });
    });
    const client = new StepFunctionsClient({ fetch, maxRetries: 2 });

    const res = await client.listStateMachines();

    expect((res.stateMachines as unknown[]).length).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("throws StepFunctionsApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new StepFunctionsClient({ fetch });

    let caught: unknown;
    try {
      await client.startExecution({ stateMachineArn: STATE_MACHINE_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(StepFunctionsApiError);
    const apiError = caught as StepFunctionsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new StepFunctionsClient({ fetch, maxRetries: 1 });

    await expect(
      client.describeStateMachine({ stateMachineArn: STATE_MACHINE_ARN })
    ).rejects.toBeInstanceOf(StepFunctionsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new StepFunctionsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listActivities()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, targetPath("StartExecution"))).toBe(
      `${BASE}/#X-Amz-Target=AWSStepFunctions.StartExecution`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#${endpoint.path.slice(2)}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 34 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(34);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(34);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSStepFunctions.")).toBe(true);
      expect(endpoint.path).toBe(targetPath(endpoint.operationId as OperationId));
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
    expect(findTool("DescribeExecution")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeExecution")?.inputSchema.safeParse({ executionArn: "" }).success).toBe(
      false
    );
    expect(
      findTool("DescribeExecution")?.inputSchema.safeParse({ executionArn: EXECUTION_ARN }).success
    ).toBe(true);
    expect(findTool("ListStateMachines")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("CreateStateMachine")?.inputSchema.safeParse({ name: "x" }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ executionArn: EXECUTION_ARN, startDate: "2024-01-01T00:00:00Z" })
    );
    const client = new StepFunctionsClient({ fetch });

    const res = await callTool(
      "StartExecution",
      { stateMachineArn: STATE_MACHINE_ARN, input: "{}" },
      client
    );

    const started = res as { executionArn?: string };
    expect(started.executionArn).toBe(EXECUTION_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSStepFunctions.StartExecution`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.StartExecution`);
    expect(sentBody(call).stateMachineArn).toBe(STATE_MACHINE_ARN);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new StepFunctionsClient({ fetch });

    await expect(callTool("DescribeExecution", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
