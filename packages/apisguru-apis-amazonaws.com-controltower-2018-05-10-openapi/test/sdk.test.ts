import { describe, expect, test } from "bun:test";
import {
  ControlTowerApiError,
  ControlTowerClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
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

const BASE = "https://controltower.us-east-1.amazonaws.com";
const CONTROL_ARN = "arn:aws:controltower:us-west-2::control/AWS-GR_AUTOSCALING_LAUNCH_CONFIG_PUBLIC_IP_DISABLED";
const OU_ARN = "arn:aws:organizations::123456789012:ou/o-exampleorgid/ou-examplerootid111";
const OPERATION_ID = "a1b2c3d4-e5f6-a1b2-c3d4-e5f6a1b2c3d4";

describe("ControlTowerClient", () => {
  test("defaults to the us-east-1 regional endpoint and honours baseUrl overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/list-enabled-controls")).toBe(`${BASE}/list-enabled-controls`);
    expect(
      new ControlTowerClient({ baseUrl: "https://controltower.eu-west-1.amazonaws.com/" }).buildUrl(
        "/enable-control"
      )
    ).toBe("https://controltower.eu-west-1.amazonaws.com/enable-control");
  });

  test("disableControl POSTs JSON to /disable-control and returns the operation id", async () => {
    const { fetch, calls } = mockFetch(() => json({ operationIdentifier: OPERATION_ID }));
    const client = new ControlTowerClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 sig" } });

    const res = await client.disableControl({
      controlIdentifier: CONTROL_ARN,
      targetIdentifier: OU_ARN,
    });

    expect(res.operationIdentifier).toBe(OPERATION_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/disable-control`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 sig");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.controlIdentifier).toBe(CONTROL_ARN);
    expect(sent.targetIdentifier).toBe(OU_ARN);
  });

  test("enableControl targets /enable-control and round-trips the operation identifier", async () => {
    const { fetch, calls } = mockFetch(() => json({ operationIdentifier: OPERATION_ID }));
    const client = new ControlTowerClient({ fetch });

    const res = await client.enableControl({
      controlIdentifier: CONTROL_ARN,
      targetIdentifier: OU_ARN,
    });

    expect(res.operationIdentifier).toBe(OPERATION_ID);
    expect(callAt(calls, 0).url).toBe(`${BASE}/enable-control`);
  });

  test("getControlOperation returns the status document", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        controlOperation: {
          operationType: "ENABLE_CONTROL",
          status: "SUCCEEDED",
          startTime: "2024-01-01T00:00:00Z",
          endTime: "2024-01-01T00:01:00Z",
        },
      })
    );
    const client = new ControlTowerClient({ fetch });

    const res = await client.getControlOperation({ operationIdentifier: OPERATION_ID });

    expect(res.controlOperation.status).toBe("SUCCEEDED");
    expect(res.controlOperation.operationType).toBe("ENABLE_CONTROL");
    expect(callAt(calls, 0).url).toBe(`${BASE}/get-control-operation`);
  });

  test("listEnabledControls appends query parameters and returns the page", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ enabledControls: [{ controlIdentifier: CONTROL_ARN }], nextToken: "t2" })
    );
    const client = new ControlTowerClient({ fetch });

    const res = await client.listEnabledControls({
      targetIdentifier: OU_ARN,
      maxResults: 5,
      nextToken: "t1",
    });

    expect(res.enabledControls[0]?.controlIdentifier).toBe(CONTROL_ARN);
    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/list-enabled-controls?maxResults=5&nextToken=t1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.targetIdentifier).toBe(OU_ARN);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ operationIdentifier: OPERATION_ID });
    });
    const client = new ControlTowerClient({ fetch, maxRetries: 2 });

    const res = await client.enableControl({
      controlIdentifier: CONTROL_ARN,
      targetIdentifier: OU_ARN,
    });

    expect(res.operationIdentifier).toBe(OPERATION_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws ControlTowerApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "denied" }, 403)
    );
    const client = new ControlTowerClient({ fetch });

    let caught: unknown;
    try {
      await client.getControlOperation({ operationIdentifier: OPERATION_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ControlTowerApiError);
    const apiError = caught as ControlTowerApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.operationId).toBe("GetControlOperation");
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ControlTowerClient({ fetch, maxRetries: 1 });

    await expect(
      client.disableControl({ controlIdentifier: CONTROL_ARN, targetIdentifier: OU_ARN })
    ).rejects.toBeInstanceOf(ControlTowerApiError);
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ControlTowerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.listEnabledControls({ targetIdentifier: OU_ARN })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/enable-control")).toBe(`${BASE}/enable-control`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(endpoint.path);
      expect(url.search).toBe("");
    }
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/list-enabled-controls", { a: undefined })).toBe("/list-enabled-controls");
    expect(appendQuery("/list-enabled-controls", { a: "1" })).toBe("/list-enabled-controls?a=1");
    expect(appendQuery("/p?x=0", { a: "1" })).toBe("/p?x=0&a=1");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 4 unique POST operations matching the OpenAPI paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(4);
    expect([...keys].sort()).toEqual([
      "POST /disable-control",
      "POST /enable-control",
      "POST /get-control-operation",
      "POST /list-enabled-controls",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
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
    expect(findTool("EnableControl")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("EnableControl")?.inputSchema.safeParse({
        controlIdentifier: CONTROL_ARN,
        targetIdentifier: OU_ARN,
      }).success
    ).toBe(true);
    expect(
      findTool("EnableControl")?.inputSchema.safeParse({
        controlIdentifier: "not-an-arn",
        targetIdentifier: OU_ARN,
      }).success
    ).toBe(false);
    expect(
      findTool("GetControlOperation")?.inputSchema.safeParse({ operationIdentifier: "abc" })
        .success
    ).toBe(false);
    expect(
      findTool("ListEnabledControls")?.inputSchema.safeParse({
        targetIdentifier: OU_ARN,
        maxResults: 500,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ enabledControls: [{ controlIdentifier: CONTROL_ARN }] })
    );
    const client = new ControlTowerClient({ fetch });

    const res = await callTool("ListEnabledControls", { targetIdentifier: OU_ARN }, client);

    const enabled = (res as { enabledControls?: Array<{ controlIdentifier?: string }> })
      .enabledControls;
    expect(enabled?.[0]?.controlIdentifier).toBe(CONTROL_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/list-enabled-controls`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ControlTowerClient({ fetch });

    await expect(callTool("DisableControl", { controlIdentifier: CONTROL_ARN }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
