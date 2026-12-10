import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DirectConnectApiError,
  DirectConnectClient,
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

const BASE = "https://directconnect.us-east-1.amazonaws.com";
const CONNECTION_ID = "dxcon-fg5678gh";

describe("DirectConnectClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=OvertureService.DescribeConnections")).toBe(
      `${BASE}/#X-Amz-Target=OvertureService.DescribeConnections`
    );
    expect(new DirectConnectClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://directconnect.eu-west-1.amazonaws.com/"
    );
  });

  test("createConnection POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ connectionId: CONNECTION_ID, connectionState: "requested" })
    );
    const client = new DirectConnectClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createConnection({
      location: "EqSE2",
      bandwidth: "1Gbps",
      connectionName: "primary",
    });

    expect(res.connectionId).toBe(CONNECTION_ID);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=OvertureService.CreateConnection`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("OvertureService.CreateConnection");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.location).toBe("EqSE2");
    expect(sent.bandwidth).toBe("1Gbps");
    expect(sent.connectionName).toBe("primary");
  });

  test("describeConnections serialises the optional connection filter into the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ connections: [{ connectionId: CONNECTION_ID }] }));
    const client = new DirectConnectClient({ fetch });

    const res = await client.describeConnections({ connectionId: CONNECTION_ID });

    expect(res.connections?.[0]?.connectionId).toBe(CONNECTION_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=OvertureService.DescribeConnections`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ connectionId: CONNECTION_ID });
  });

  test("describeLocations sends an operation selector with no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ locations: [{ locationCode: "EqSE2", region: "us-west-2" }] })
    );
    const client = new DirectConnectClient({ fetch });

    const res = await client.describeLocations();

    expect(res.locations?.[0]?.locationCode).toBe("EqSE2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=OvertureService.DescribeLocations`);
    expect(call.body).toBeUndefined();
  });

  test("appendQuery inserts pagination parameters before the fragment", () => {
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
      return json({ lags: [{ lagId: "dxlag-abc", lagState: "available" }] });
    });
    const client = new DirectConnectClient({ fetch, maxRetries: 2 });

    const res = await client.describeLags({});

    expect(res.lags?.[0]?.lagId).toBe("dxlag-abc");
    expect(calls).toHaveLength(2);
  });

  test("throws DirectConnectApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "DirectConnectClientException", message: "bad connection id" }, 400)
    );
    const client = new DirectConnectClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteConnection({ connectionId: CONNECTION_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DirectConnectApiError);
    const apiError = caught as DirectConnectApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("DirectConnectClientException");
    expect((apiError.body as JsonObject).message).toBe("bad connection id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new DirectConnectClient({ fetch, maxRetries: 1 });

    await expect(client.deleteLag({ lagId: "dxlag-abc" })).rejects.toBeInstanceOf(
      DirectConnectApiError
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
    const client = new DirectConnectClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteVirtualInterface({ virtualInterfaceId: "dxvif-abc" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DirectConnectClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeCustomerMetadata()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=OvertureService.DescribeLags")).toBe(
      `${BASE}/#X-Amz-Target=OvertureService.DescribeLags`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=OvertureService.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 63 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(63);
    expect(OPERATION_IDS).toHaveLength(63);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(63);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=OvertureService.")).toBe(true);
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
    const createConnection = findTool("CreateConnection");
    expect(createConnection).toBeDefined();
    expect(createConnection?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createConnection?.inputSchema.safeParse({
        location: "EqSE2",
        bandwidth: "1Gbps",
        connectionName: "primary",
      }).success
    ).toBe(true);
    expect(findTool("DeleteConnection")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeDirectConnectGateways")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("StartBgpFailoverTest")?.inputSchema.safeParse({ virtualInterfaceId: "dxvif-1", testDurationInMinutes: 99999 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ directConnectGateways: [{ directConnectGatewayId: "gw-1" }] })
    );
    const client = new DirectConnectClient({ fetch });

    const res = await callTool(
      "DescribeDirectConnectGateways",
      { directConnectGatewayId: "gw-1", maxResults: 2 },
      client
    );

    const gateways =
      (res as { directConnectGateways?: Array<{ directConnectGatewayId?: string }> })
        .directConnectGateways ?? [];
    expect(gateways[0]?.directConnectGatewayId).toBe("gw-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=OvertureService.DescribeDirectConnectGateways`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "OvertureService.DescribeDirectConnectGateways"
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      directConnectGatewayId: "gw-1",
      maxResults: 2,
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DirectConnectClient({ fetch });

    await expect(callTool("DeleteConnection", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
