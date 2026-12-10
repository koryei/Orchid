import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  ServiceQuotasApiError,
  ServiceQuotasClient,
  TARGET_PREFIX,
  appendQuery,
  createClient,
  resolveSameOrigin,
  targetPath,
  type JsonObject,
} from "../src/client";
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

const BASE = "https://servicequotas.us-east-1.amazonaws.com";
const QUOTA_ARN = "arn:aws:servicequotas:us-east-1:123456789012:ec2/L-1216C47A";

describe("ServiceQuotasClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(targetPath("ListServices"))).toContain(
      "X-Amz-Target=ServiceQuotasV20190624.ListServices"
    );
    expect(new ServiceQuotasClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://servicequotas.eu-west-1.amazonaws.com/"
    );
  });

  test("getServiceQuota POSTs JSON with the X-Amz-Target header and parses the quota", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Quota: { ServiceCode: "ec2", QuotaCode: "L-1216C47A", Value: 20 } })
    );
    const client = new ServiceQuotasClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.getServiceQuota({ ServiceCode: "ec2", QuotaCode: "L-1216C47A" });

    expect(res.Quota?.Value).toBe(20);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(new URL(call.url).origin).toBe(BASE);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(
      `${TARGET_PREFIX}.GetServiceQuota`
    );
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ServiceCode).toBe("ec2");
    expect(sent.QuotaCode).toBe("L-1216C47A");
  });

  test("listServiceQuotas keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Quotas: [{ QuotaCode: "L-1216C47A", Value: 5 }], NextToken: "t2" })
    );
    const client = new ServiceQuotasClient({ fetch });

    const res = await client.listServiceQuotas({
      ServiceCode: "ec2",
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    expect(res.Quotas?.[0]?.Value).toBe(5);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    expect(url.hash).toBe(`#X-Amz-Target=${TARGET_PREFIX}.ListServiceQuotas`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p#f", { a: "1" })).toBe("/p?a=1#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ServiceQuotaTemplateAssociationStatus: "ASSOCIATED" });
    });
    const client = new ServiceQuotasClient({ fetch, maxRetries: 2 });

    const res = await client.getAssociationForServiceQuotaTemplate();

    expect(res.ServiceQuotaTemplateAssociationStatus).toBe("ASSOCIATED");
    expect(calls).toHaveLength(2);
  });

  test("throws ServiceQuotasApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new ServiceQuotasClient({ fetch });

    let caught: unknown;
    try {
      await client.associateServiceQuotaTemplate();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ServiceQuotasApiError);
    const apiError = caught as ServiceQuotasApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ServiceQuotasClient({ fetch, maxRetries: 1 });

    await expect(
      client.listServices()
    ).rejects.toBeInstanceOf(ServiceQuotasApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ServiceQuotasClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listServices()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ServiceQuotasClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.tagResource({ ResourceARN: QUOTA_ARN, Tags: [{ Key: "env", Value: "prod" }] })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=")).toBe(true);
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
    expect(findTool("GetServiceQuota")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetServiceQuota")?.inputSchema.safeParse({
        ServiceCode: "ec2",
        QuotaCode: "L-1216C47A",
      }).success
    ).toBe(true);
    expect(findTool("ListServices")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(findTool("ListServices")?.inputSchema.safeParse({ MaxResults: 10 }).success).toBe(true);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ ResourceARN: "not-an-arn", Tags: [] }).success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({
        ResourceARN: QUOTA_ARN,
        Tags: [{ Key: "env", Value: "prod" }],
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Quotas: [{ ServiceCode: "ec2", QuotaCode: "L-1216C47A", Value: 42 }] })
    );
    const client = new ServiceQuotasClient({ fetch });

    const res = await callTool("ListServiceQuotas", { ServiceCode: "ec2" }, client);

    const quotas = (res as { Quotas?: Array<{ Value?: number }> }).Quotas;
    expect(quotas?.[0]?.Value).toBe(42);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.ListServiceQuotas`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceQuotasClient({ fetch });

    await expect(callTool("GetServiceQuota", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
