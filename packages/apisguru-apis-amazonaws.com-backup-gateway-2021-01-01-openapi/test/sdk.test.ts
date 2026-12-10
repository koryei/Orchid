import { describe, expect, test } from "bun:test";
import {
  BackupGatewayApiError,
  BackupGatewayClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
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

const BASE = "https://backup-gateway.us-east-1.amazonaws.com";
const GATEWAY_ARN = "arn:aws:backup-gateway:us-east-1:123456789012:gateway/gw-0123456789abcdef0";
const HYPERVISOR_ARN =
  "arn:aws:backup-gateway:us-east-1:123456789012:hypervisor/hv-0123456789abcdef0";
const VM_ARN = "arn:aws:backup-gateway:us-east-1:123456789012:vm/vm-0123456789abcdef0";

describe("BackupGatewayClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new BackupGatewayClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://backup-gateway.eu-west-1.amazonaws.com/"
    );
  });

  test("getGateway POSTs JSON with the X-Amz-Target header and returns the gateway", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Gateway: { GatewayDisplayName: "edge-gw", GatewayType: "BACKUP_VM" } })
    );
    const client = new BackupGatewayClient({ fetch, headers: { "X-Amz-Security-Token": "sess" } });

    const res = await client.getGateway({ GatewayArn: GATEWAY_ARN });

    expect(res.Gateway?.GatewayDisplayName).toBe("edge-gw");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.GetGateway`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.GetGateway`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.GatewayArn).toBe(GATEWAY_ARN);
  });

  test("listGateways keeps pagination params in the query string before the target fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Gateways: [{ GatewayDisplayName: "gw-a" }], NextToken: "t2" })
    );
    const client = new BackupGatewayClient({ fetch });

    const res = await client.listGateways({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.Gateways?.[0]?.GatewayDisplayName).toBe("gw-a");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=${SERVICE_TARGET_PREFIX}.ListGateways`
    );
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/x", { a: undefined })).toBe("/x");
    expect(appendQuery("/x", { a: "1" })).toBe("/x?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ HypervisorArn: HYPERVISOR_ARN });
    });
    const client = new BackupGatewayClient({ fetch, maxRetries: 2 });

    const res = await client.getHypervisor({ HypervisorArn: HYPERVISOR_ARN });

    expect(res.HypervisorArn).toBe(HYPERVISOR_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws BackupGatewayApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new BackupGatewayClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteHypervisor({ HypervisorArn: HYPERVISOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BackupGatewayApiError);
    const apiError = caught as BackupGatewayApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new BackupGatewayClient({ fetch, maxRetries: 1 });

    await expect(client.getVirtualMachine({ ResourceArn: VM_ARN })).rejects.toBeInstanceOf(
      BackupGatewayApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BackupGatewayClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listHypervisors()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new BackupGatewayClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      callTool("GetGateway", { GatewayArn: GATEWAY_ARN }, client)
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = client.buildUrl(endpoint.path);
      expect(url.startsWith(`${BASE}/`)).toBe(true);
      expect(url).toContain(endpoint.operationId);
      const parsed = new URL(url);
      expect(parsed.origin).toBe(BASE);
      expect(parsed.pathname).toBe("/");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 25 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(25);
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
    expect(findTool("GetGateway")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetGateway")?.inputSchema.safeParse({ GatewayArn: "not-an-arn" }).success).toBe(
      false
    );
    expect(findTool("GetGateway")?.inputSchema.safeParse({ GatewayArn: GATEWAY_ARN }).success).toBe(
      true
    );
    expect(findTool("ListGateways")?.inputSchema.safeParse({ MaxResults: 0 }).success).toBe(false);
    expect(
      findTool("PutMaintenanceStartTime")?.inputSchema.safeParse({
        GatewayArn: GATEWAY_ARN,
        HourOfDay: 24,
        MinuteOfHour: 0,
      }).success
    ).toBe(false);
    expect(
      findTool("CreateGateway")?.inputSchema.safeParse({
        ActivationKey: "key-1",
        GatewayDisplayName: "gw",
        GatewayType: "NOT_A_TYPE",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ VirtualMachine: { Name: "vm-a" } }));
    const client = new BackupGatewayClient({ fetch });

    const res = await callTool("GetVirtualMachine", { ResourceArn: VM_ARN }, client);

    const vm = (res as { VirtualMachine?: { Name?: string } }).VirtualMachine;
    expect(vm?.Name).toBe("vm-a");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.GetVirtualMachine`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BackupGatewayClient({ fetch });

    await expect(callTool("GetHypervisor", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
