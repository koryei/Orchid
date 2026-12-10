import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  GlobalAcceleratorApiError,
  GlobalAcceleratorClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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

const BASE = "https://globalaccelerator.us-east-1.amazonaws.com";
const ACCELERATOR_ARN =
  "arn:aws:globalaccelerator::123456789012:accelerator/1234abcd-abcd-1234-abcd-1234abcdefgh";
const LISTENER_ARN =
  "arn:aws:globalaccelerator::123456789012:accelerator/1234abcd-abcd-1234-abcd-1234abcdefgh/listener/0123qwxe";

describe("GlobalAcceleratorClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=GlobalAccelerator_V20180706.ListListeners")).toBe(
      `${BASE}/#X-Amz-Target=GlobalAccelerator_V20180706.ListListeners`
    );
    expect(new GlobalAcceleratorClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://globalaccelerator.eu-west-1.amazonaws.com/"
    );
  });

  test("createAccelerator POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Accelerator: { Name: "my-acc" } }));
    const client = new GlobalAcceleratorClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createAccelerator({
      Name: "my-acc",
      IdempotencyToken: "tok-1",
      IpAddressType: "DUAL_STACK",
    });

    expect((res.Accelerator as JsonObject | undefined)?.Name).toBe("my-acc");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=GlobalAccelerator_V20180706.CreateAccelerator`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "GlobalAccelerator_V20180706.CreateAccelerator"
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("my-acc");
    expect(sent.IpAddressType).toBe("DUAL_STACK");
  });

  test("listAccelerators keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ NextToken: "tok-2", Accelerators: [] }));
    const client = new GlobalAcceleratorClient({ fetch });

    const res = await client.listAccelerators({ MaxResults: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=GlobalAccelerator_V20180706.ListAccelerators`
    );
    expect(call.headers.get("X-Amz-Target")).toBe(
      "GlobalAccelerator_V20180706.ListAccelerators"
    );
  });

  test("deleteListener sends the ARN in the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new GlobalAcceleratorClient({ fetch });

    const res = await client.deleteListener({ ListenerArn: LISTENER_ARN });

    expect(res).toEqual({});
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=GlobalAccelerator_V20180706.DeleteListener`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).ListenerArn).toBe(LISTENER_ARN);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: [{ Key: "team", Value: "platform" }] });
    });
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ ResourceArn: ACCELERATOR_ARN });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws GlobalAcceleratorApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidArgumentException", message: "bad arn" }, 400)
    );
    const client = new GlobalAcceleratorClient({ fetch });

    let caught: unknown;
    try {
      await client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GlobalAcceleratorApiError);
    const apiError = caught as GlobalAcceleratorApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidArgumentException");
    expect((apiError.body as JsonObject).message).toBe("bad arn");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 1 });

    await expect(
      client.describeListener({ ListenerArn: LISTENER_ARN })
    ).rejects.toBeInstanceOf(GlobalAcceleratorApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GlobalAcceleratorClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.tagResource({ ResourceArn: ACCELERATOR_ARN, Tags: [{ Key: "k", Value: "v" }] })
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
    const client = new GlobalAcceleratorClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteAccelerator({ AcceleratorArn: ACCELERATOR_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=GlobalAccelerator_V20180706.ListListeners")).toBe(
      `${BASE}/#X-Amz-Target=GlobalAccelerator_V20180706.ListListeners`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=GlobalAccelerator_V20180706.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 49 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(49);
    expect(OPERATION_IDS).toHaveLength(49);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(49);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=GlobalAccelerator_V20180706.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    const createAccelerator = findTool("CreateAccelerator");
    expect(createAccelerator).toBeDefined();
    expect(createAccelerator?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createAccelerator?.inputSchema.safeParse({ Name: "acc", IdempotencyToken: "t" }).success
    ).toBe(true);
    expect(findTool("DeleteListener")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteListener")?.inputSchema.safeParse({ ListenerArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("ListAccelerators")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Listeners: [{ ListenerArn: LISTENER_ARN }] })
    );
    const client = new GlobalAcceleratorClient({ fetch });

    const res = await callTool(
      "ListListeners",
      { AcceleratorArn: ACCELERATOR_ARN, MaxResults: 2 },
      client
    );

    const listeners = (res as { Listeners?: Array<{ ListenerArn?: string }> }).Listeners ?? [];
    expect(listeners[0]?.ListenerArn).toBe(LISTENER_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=2#X-Amz-Target=GlobalAccelerator_V20180706.ListListeners`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("GlobalAccelerator_V20180706.ListListeners");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).AcceleratorArn).toBe(ACCELERATOR_ARN);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch });

    await expect(callTool("DescribeListener", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
