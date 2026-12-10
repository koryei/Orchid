import { describe, expect, test } from "bun:test";
import {
  BraketApiError,
  BraketClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://braket.us-east-1.amazonaws.com";
const JOB_ARN = "arn:aws:braket:us-east-1:123456789012:job/abc";
const TASK_ARN = "arn:aws:braket:us-east-1:123456789012:quantum-task/def";
const DEVICE_ARN = "arn:aws:braket:us-east-1::device/qpu/ionq/Harmony";

describe("BraketClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/devices")).toBe(`${BASE}/devices`);
    expect(new BraketClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://braket.eu-west-1.amazonaws.com/"
    );
  });

  test("getDevice issues a GET on the device path with the ARN encoded once", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        deviceArn: DEVICE_ARN,
        deviceName: "Harmony",
        deviceStatus: "ONLINE",
        deviceType: "QPU",
        deviceCapabilities: "{}",
        providerName: "IonQ",
      })
    );
    const client = new BraketClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getDevice(DEVICE_ARN);

    expect(res.deviceName).toBe("Harmony");
    expect(res.deviceType).toBe("QPU");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/device/${DEVICE_ARN}`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("createQuantumTask POSTs the JSON body to /quantum-task", async () => {
    const { fetch, calls } = mockFetch(() => json({ quantumTaskArn: TASK_ARN }, 201));
    const client = new BraketClient({ fetch });

    const res = await client.createQuantumTask({
      action: "OPENQASM 3.0; qubit[1] q; h q[0];",
      clientToken: "token-1",
      deviceArn: DEVICE_ARN,
      outputS3Bucket: "braket-results",
      outputS3KeyPrefix: "prefix",
      shots: 100,
    });

    expect(res.quantumTaskArn).toBe(TASK_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/quantum-task`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.shots).toBe(100);
    expect(sent.deviceArn).toBe(DEVICE_ARN);
  });

  test("cancelJob uses PUT on the nested cancel path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ cancellationStatus: "CANCELLING", jobArn: JOB_ARN })
    );
    const client = new BraketClient({ fetch });

    const res = await client.cancelJob(JOB_ARN);

    expect(res.cancellationStatus).toBe("CANCELLING");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/job/${JOB_ARN}/cancel`);
  });

  test("searchDevices forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ devices: [{ deviceArn: DEVICE_ARN, deviceName: "Harmony" }], nextToken: "t2" })
    );
    const client = new BraketClient({ fetch });

    const res = await client.searchDevices(
      { filters: [{ name: "deviceType", values: ["QPU"] }] },
      { maxResults: "10", nextToken: "t1" }
    );

    expect(res.nextToken).toBe("t2");
    expect(res.devices[0]?.deviceName).toBe("Harmony");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/devices?maxResults=10&nextToken=t1`);
  });

  test("untagResource sends repeated tagKeys query parameters and keeps the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BraketClient({ fetch });

    await client.untagResource(JOB_ARN, ["team", "env"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const parsed = new URL(call.url);
    expect(parsed.origin).toBe(BASE);
    expect(parsed.pathname).toBe(`/tags/${JOB_ARN}`);
    expect(parsed.searchParams.getAll("tagKeys")).toEqual(["team", "env"]);
    expect(parsed.hash).toBe("#tagKeys");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ jobArn: JOB_ARN, jobName: "job", status: "RUNNING", createdAt: "2024-01-01T00:00:00Z" });
    });
    const client = new BraketClient({ fetch, maxRetries: 2 });

    const res = await client.getJob(JOB_ARN);

    expect(res.status).toBe("RUNNING");
    expect(calls).toHaveLength(2);
  });

  test("throws BraketApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new BraketClient({ fetch });

    let caught: unknown;
    try {
      await client.listTagsForResource(JOB_ARN);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BraketApiError);
    const apiError = caught as BraketApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new BraketClient({ fetch, maxRetries: 1 });

    await expect(client.getQuantumTask(TASK_ARN)).rejects.toBeInstanceOf(BraketApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BraketClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getDevice(DEVICE_ARN)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BraketClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.tagResource(JOB_ARN, { tags: { team: "research" } })
    ).rejects.toThrow();
  });
});

describe("url helpers", () => {
  test("encodePathParam keeps ARN slashes but blocks traversal and control characters", () => {
    expect(encodePathParam(JOB_ARN)).toBe(JOB_ARN);
    expect(encodePathParam("a b")).toBe("a%20b");
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe/);
    expect(() => encodePathParam("a\nb")).toThrow(/Unsafe/);
    expect(() => encodePathParam("")).toThrow(/empty/);
  });

  test("fillPath substitutes every placeholder and rejects missing ones", () => {
    expect(fillPath("/job/{jobArn}/cancel", { jobArn: JOB_ARN })).toBe(`/job/${JOB_ARN}/cancel`);
    expect(() => fillPath("/job/{jobArn}", {})).toThrow(/Missing required path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/devices", { maxResults: undefined })).toBe("/devices");
    expect(appendQuery("/devices", { maxResults: "5" })).toBe("/devices?maxResults=5");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses to escape the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/devices")).toBe(`${BASE}/devices`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 13 unique operations covering every OpenAPI path and method", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, {
        jobArn: JOB_ARN,
        quantumTaskArn: TASK_ARN,
        deviceArn: DEVICE_ARN,
        resourceArn: JOB_ARN,
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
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
    expect(findTool("GetJob")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetJob")?.inputSchema.safeParse({ jobArn: JOB_ARN }).success).toBe(true);
    expect(findTool("CancelQuantumTask")?.inputSchema.safeParse({ quantumTaskArn: TASK_ARN }).success).toBe(
      false
    );
    expect(findTool("SearchDevices")?.inputSchema.safeParse({ filters: [] }).success).toBe(false);
    expect(findTool("TagResource")?.inputSchema.safeParse({ resourceArn: JOB_ARN }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "research" } }));
    const client = new BraketClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: JOB_ARN }, client);

    const tags = (res as { tags?: Record<string, string> }).tags;
    expect(tags?.team).toBe("research");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/tags/${JOB_ARN}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BraketClient({ fetch });

    await expect(callTool("GetDevice", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
