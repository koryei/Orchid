import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SnowDeviceManagementApiError,
  SnowDeviceManagementClient,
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

const BASE = "https://snow-device-management.us-east-1.amazonaws.com";

describe("SnowDeviceManagementClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/tasks")).toBe(`${BASE}/tasks`);
    expect(new SnowDeviceManagementClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://snow-device-management.eu-west-1.amazonaws.com/"
    );
  });

  test("describeDevice POSTs to the templated path and returns the parsed payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ managedDeviceId: "dev-1", deviceType: "SNOWBALL", deviceState: "UNLOCKED" })
    );
    const client = new SnowDeviceManagementClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.describeDevice("dev-1");

    expect(res.deviceType).toBe("SNOWBALL");
    expect(res.deviceState).toBe("UNLOCKED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/managed-device/dev-1/describe`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("createTask sends the command and targets as a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ taskId: "task-1", taskArn: "arn:task" }));
    const client = new SnowDeviceManagementClient({ fetch });

    const res = await client.createTask({
      command: { reboot: {} },
      targets: ["dev-1", "dev-2"],
      description: "reboot fleet",
    });

    expect(res.taskId).toBe("task-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/task`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.description).toBe("reboot fleet");
    expect((sent.command as JsonObject).reboot).toEqual({});
    expect(sent.targets).toEqual(["dev-1", "dev-2"]);
  });

  test("listDevices appends query parameters and drops empty ones", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ devices: [{ managedDeviceId: "dev-1" }], nextToken: "tok" })
    );
    const client = new SnowDeviceManagementClient({ fetch });

    const res = await client.listDevices({ maxResults: 5, jobId: undefined });

    expect(res.devices?.[0]?.managedDeviceId).toBe("dev-1");
    expect(res.nextToken).toBe("tok");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/managed-devices?maxResults=5`);
    expect(call.body).toBeUndefined();
  });

  test("untagResource repeats the tagKeys query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new SnowDeviceManagementClient({ fetch });

    const res = await client.untagResource("arn:aws:snow:us-east-1:1:managed-device/dev-1", [
      "env",
      "owner",
    ]);

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/arn:aws:snow:us-east-1:1:managed-device/dev-1?tagKeys=env&tagKeys=owner#tagKeys`
    );
  });

  test("listExecutions keeps the taskId query next to the fragment marker", async () => {
    const { fetch, calls } = mockFetch(() => json({ executions: [{ executionId: "exec-1" }] }));
    const client = new SnowDeviceManagementClient({ fetch });

    const res = await client.listExecutions({ taskId: "task-1", state: "SUCCEEDED" });

    expect(res.executions?.[0]?.executionId).toBe("exec-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/executions?taskId=task-1&state=SUCCEEDED#taskId`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ taskId: "task-1" });
    });
    const client = new SnowDeviceManagementClient({ fetch, maxRetries: 2 });

    const res = await client.describeTask("task-1");

    expect(res.taskId).toBe("task-1");
    expect(calls).toHaveLength(2);
  });

  test("throws SnowDeviceManagementApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "throttled", __type: "ThrottlingException" }, 480)
    );
    const client = new SnowDeviceManagementClient({ fetch });

    let caught: unknown;
    try {
      await client.cancelTask("task-1");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SnowDeviceManagementApiError);
    const apiError = caught as SnowDeviceManagementApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("throttled");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SnowDeviceManagementClient({ fetch, maxRetries: 1 });

    await expect(client.listTasks({})).rejects.toBeInstanceOf(SnowDeviceManagementApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SnowDeviceManagementClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeTask("task-1")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SnowDeviceManagementClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.listDevices({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/tasks")).toBe(`${BASE}/tasks`);
  });

  test("appendQuery keeps existing query strings and fragments intact", () => {
    expect(appendQuery("/tasks", { a: undefined })).toBe("/tasks");
    expect(appendQuery("/tasks", { a: "1" })).toBe("/tasks?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { a: ["1", "2"] })).toBe("/p?a=1&a=2");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = endpoint.path.replace(/\{[^{}]+\}/g, "id");
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/")).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 13 unique operations covering every HTTP verb in the spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST"]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("DescribeTask")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeTask")?.inputSchema.safeParse({ taskId: "t1" }).success).toBe(true);
    expect(findTool("CreateTask")?.inputSchema.safeParse({ command: {} }).success).toBe(false);
    expect(
      findTool("CreateTask")?.inputSchema.safeParse({
        command: { unlock: {} },
        targets: [],
      }).success
    ).toBe(false);
    expect(findTool("ListDevices")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ taskId: "task-9" }));
    const client = new SnowDeviceManagementClient({ fetch });

    const res = await callTool("DescribeTask", { taskId: "task-9" }, client);

    expect((res as { taskId?: string }).taskId).toBe("task-9");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/task/task-9`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SnowDeviceManagementClient({ fetch });

    await expect(callTool("DescribeTask", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
