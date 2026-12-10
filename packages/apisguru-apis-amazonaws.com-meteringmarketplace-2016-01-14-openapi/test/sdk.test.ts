import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MeteringApiError,
  MeteringClient,
  SDK_ENDPOINTS,
  createClient,
  endpointForRegion,
  resolveSameOrigin,
  splitTarget,
  type JsonObject,
} from "../src/client";
import {
  MCP_TOOLS,
  callTool,
  findTool,
  listTools,
  resolveCustomerInputSchema,
} from "../src/mcp";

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

const BASE = "https://metering.marketplace.us-east-1.amazonaws.com";
const TARGET_PREFIX = "AWSMPMeteringService.";
const TIMESTAMP = "2030-01-01T00:00:00Z";
const PRODUCT = "prod-abc123";

const USAGE_RECORD = {
  Timestamp: TIMESTAMP,
  CustomerIdentifier: "cust-1",
  Dimension: "SEATS",
  Quantity: 3,
};

describe("MeteringClient", () => {
  test("defaults to us-east-1 and honours region and China partition overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(endpointForRegion("eu-west-2")).toBe(
      "https://metering.marketplace.eu-west-2.amazonaws.com"
    );
    expect(endpointForRegion("cn-north-1")).toBe(
      "https://metering.marketplace.cn-north-1.amazonaws.com.cn"
    );
    expect(new MeteringClient({ region: "ap-south-1" }).buildUrl("/")).toBe(
      "https://metering.marketplace.ap-south-1.amazonaws.com/"
    );
  });

  test("batchMeterUsage POSTs JSON with the BatchMeterUsage target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Results: [{ MeteringRecordId: "m-1", Status: "Success" }],
        UnprocessedRecords: [USAGE_RECORD],
      })
    );
    const client = new MeteringClient({ fetch, headers: { "X-Amz-Security-Token": "sess" } });

    const res = await client.batchMeterUsage({ UsageRecords: [USAGE_RECORD], ProductCode: PRODUCT });

    expect(res.Results?.[0]?.MeteringRecordId).toBe("m-1");
    expect(res.UnprocessedRecords).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}BatchMeterUsage`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("sess");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ProductCode).toBe(PRODUCT);
    expect(Array.isArray(sent.UsageRecords)).toBe(true);
  });

  test("meterUsage sends the documented request fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ MeteringRecordId: "m-2" }));
    const client = new MeteringClient({ fetch });

    const res = await client.meterUsage({
      ProductCode: PRODUCT,
      Timestamp: TIMESTAMP,
      UsageDimension: "SEATS",
      UsageQuantity: 5,
      DryRun: true,
    });

    expect(res.MeteringRecordId).toBe("m-2");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}MeterUsage`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.UsageDimension).toBe("SEATS");
    expect(sent.UsageQuantity).toBe(5);
    expect(sent.DryRun).toBe(true);
    expect(sent.Timestamp).toBe(TIMESTAMP);
  });

  test("registerUsage and resolveCustomer hit their own target paths", async () => {
    const { fetch, calls } = mockFetch((call) => {
      if (call.headers.get("X-Amz-Target")?.endsWith("RegisterUsage")) {
        return json({ Signature: "jwt.token", PublicKeyRotationTimestamp: TIMESTAMP });
      }
      return json({
        CustomerIdentifier: "cust-1",
        ProductCode: PRODUCT,
        CustomerAWSAccountId: "123456789012",
      });
    });
    const client = new MeteringClient({ fetch });

    const registered = await client.registerUsage({ ProductCode: PRODUCT, PublicKeyVersion: 1 });
    const resolved = await client.resolveCustomer({ RegistrationToken: "reg-token" });

    expect(registered.Signature).toBe("jwt.token");
    expect(resolved.CustomerAWSAccountId).toBe("123456789012");
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}RegisterUsage`);
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}ResolveCustomer`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/`);
  });

  test("splitTarget separates the wire path from the target header value", () => {
    const endpoint = SDK_ENDPOINTS[1];
    expect(splitTarget(endpoint.path)).toEqual({
      requestPath: "/",
      target: `${TARGET_PREFIX}MeterUsage`,
    });
    expect(splitTarget("/#Other")).toEqual({ requestPath: "/#Other" });
    expect(splitTarget("/plain")).toEqual({ requestPath: "/plain" });
    expect(createClient().requestUrl(endpoint.path)).toBe(`${BASE}/`);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ MeteringRecordId: "m-3" });
    });
    const client = new MeteringClient({ fetch, maxRetries: 2 });

    const res = await client.meterUsage({
      ProductCode: PRODUCT,
      Timestamp: TIMESTAMP,
      UsageDimension: "SEATS",
    });

    expect(res.MeteringRecordId).toBe("m-3");
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries and raises MeteringApiError", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MeteringClient({ fetch, maxRetries: 1 });

    await expect(client.resolveCustomer({ RegistrationToken: "t" })).rejects.toBeInstanceOf(
      MeteringApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("surfaces a documented error response with status and parsed body", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "Invalid product code", __type: "InvalidProductCodeException" }, 400)
    );
    const client = new MeteringClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.batchMeterUsage({ UsageRecords: [], ProductCode: "bad" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MeteringApiError);
    const apiError = caught as MeteringApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).__type).toBe("InvalidProductCodeException");
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MeteringClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.meterUsage({ ProductCode: PRODUCT, Timestamp: TIMESTAMP, UsageDimension: "SEATS" })
    ).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every documented POST operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const operationIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(operationIds).toEqual([
      "BatchMeterUsage",
      "MeterUsage",
      "RegisterUsage",
      "ResolveCustomer",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=")).toBe(true);
      const url = new URL(createClient().requestUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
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
    expect(listed).toHaveLength(4);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const batch = findTool("BatchMeterUsage")?.inputSchema;
    expect(batch?.safeParse({}).success).toBe(false);
    expect(batch?.safeParse({ UsageRecords: [], ProductCode: "" }).success).toBe(false);
    expect(batch?.safeParse({ UsageRecords: [], ProductCode: PRODUCT }).success).toBe(true);

    const meter = findTool("MeterUsage")?.inputSchema;
    expect(meter?.safeParse({ ProductCode: PRODUCT }).success).toBe(false);
    expect(
      meter?.safeParse({
        ProductCode: PRODUCT,
        Timestamp: "not-a-date",
        UsageDimension: "SEATS",
      }).success
    ).toBe(false);
    expect(
      meter?.safeParse({
        ProductCode: PRODUCT,
        Timestamp: TIMESTAMP,
        UsageDimension: "SEATS",
        UsageQuantity: 1.5,
      }).success
    ).toBe(false);
    expect(
      meter?.safeParse({
        ProductCode: PRODUCT,
        Timestamp: TIMESTAMP,
        UsageDimension: "SEATS",
        UsageQuantity: 7,
      }).success
    ).toBe(true);

    const register = findTool("RegisterUsage")?.inputSchema;
    expect(register?.safeParse({ ProductCode: PRODUCT, PublicKeyVersion: 0 }).success).toBe(false);
    expect(register?.safeParse({ ProductCode: PRODUCT, PublicKeyVersion: 2 }).success).toBe(true);

    expect(resolveCustomerInputSchema.safeParse({ RegistrationToken: "" }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CustomerIdentifier: "cust-9", ProductCode: PRODUCT })
    );
    const client = new MeteringClient({ fetch });

    const res = await callTool("ResolveCustomer", { RegistrationToken: "tok" }, client);

    expect((res as { CustomerIdentifier?: string }).CustomerIdentifier).toBe("cust-9");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}ResolveCustomer`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MeteringClient({ fetch });

    await expect(callTool("MeterUsage", { ProductCode: PRODUCT }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
