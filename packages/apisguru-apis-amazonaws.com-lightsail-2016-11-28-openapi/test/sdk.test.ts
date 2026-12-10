import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LightsailApiError,
  LightsailClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { OPERATIONS } from "../src/operations";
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://lightsail.us-east-1.amazonaws.com";

describe("LightsailClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=Lightsail_20161128.GetInstances")).toBe(
      `${BASE}/#X-Amz-Target=Lightsail_20161128.GetInstances`
    );
    expect(new LightsailClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://lightsail.eu-west-1.amazonaws.com/"
    );
  });

  test("call POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [{ name: "web-1" }] }));
    const client = new LightsailClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.call("GetInstances", { pageSize: 10 });

    expect((res.instances as Array<{ name: string }>)[0]?.name).toBe("web-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Lightsail_20161128.GetInstances`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Lightsail_20161128.GetInstances");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ pageSize: 10 });
  });

  test("call omits the body for parameterless operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ regions: [] }));
    const client = new LightsailClient({ fetch });

    const res = await client.call("GetRegions");

    expect(res.regions).toEqual([]);
    expect(callAt(calls, 0).body).toBeUndefined();
  });

  test("rejects unknown operation ids without touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LightsailClient({ fetch });

    await expect(client.call("NoSuchOperation")).rejects.toThrow(/Unknown Lightsail operation/);
    expect(calls).toHaveLength(0);
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ alarms: [] });
    });
    const client = new LightsailClient({ fetch, maxRetries: 2 });

    const res = await client.call("GetAlarms");

    expect(res.alarms).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws LightsailApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInputException", message: "bad input" }, 400)
    );
    const client = new LightsailClient({ fetch });

    let caught: unknown;
    try {
      await client.call("GetInstance", { instanceName: "nope" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(LightsailApiError);
    const apiError = caught as LightsailApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidInputException");
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new LightsailClient({ fetch, maxRetries: 1 });

    await expect(client.call("GetKeyPairs")).rejects.toBeInstanceOf(LightsailApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LightsailClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("GetDomains")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new LightsailClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("GetDisks")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Lightsail_20161128.GetInstances")).toBe(
      `${BASE}/#X-Amz-Target=Lightsail_20161128.GetInstances`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one unique POST operation per Lightsail action", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    expect(OPERATION_IDS).toHaveLength(OPERATIONS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATIONS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${endpoint.operationId}`);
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
    const getInstances = findTool("GetInstances");
    expect(getInstances).toBeDefined();
    expect(getInstances?.inputSchema.safeParse({}).success).toBe(true);
    expect(getInstances?.inputSchema.safeParse({ body: { pageSize: 5 } }).success).toBe(true);
    expect(getInstances?.inputSchema.safeParse({ body: "not-an-object" }).success).toBe(false);
    expect(getInstances?.inputSchema.safeParse({ body: [1, 2] }).success).toBe(false);
    expect(getInstances?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ disks: [{ name: "data-disk" }] }));
    const client = new LightsailClient({ fetch });

    const res = await callTool("GetDisks", { body: { pageSize: 2 } }, client);

    expect((res as { disks: Array<{ name: string }> }).disks[0]?.name).toBe("data-disk");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Lightsail_20161128.GetDisks`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Lightsail_20161128.GetDisks");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ pageSize: 2 });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LightsailClient({ fetch });

    await expect(callTool("GetInstance", { body: 42 }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
