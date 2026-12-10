import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DmsApiError,
  DmsClient,
  OPERATIONS,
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

const BASE = "https://dms.us-east-1.amazonaws.com";
const ENDPOINT_ARN = "arn:aws:dms:us-east-1:123456789012:endpoint:ZW5UAN6P4E77EC7YWHK4RZZ3BE";

describe("DmsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=AmazonDMSv20160101.DescribeEndpoints")).toBe(
      `${BASE}/#X-Amz-Target=AmazonDMSv20160101.DescribeEndpoints`
    );
    expect(new DmsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://dms.eu-west-1.amazonaws.com/"
    );
  });

  test("CreateEndpoint POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Endpoint: { EndpointIdentifier: "src" } }));
    const client = new DmsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.api.CreateEndpoint({
      EndpointIdentifier: "src",
      EndpointType: "source",
      EngineName: "mysql",
    });

    expect((res as JsonObject).Endpoint).toEqual({ EndpointIdentifier: "src" });
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AmazonDMSv20160101.CreateEndpoint`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonDMSv20160101.CreateEndpoint");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      EndpointIdentifier: "src",
      EndpointType: "source",
      EngineName: "mysql",
    });
  });

  test("DescribeEndpoints keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ Marker: "m-2", Endpoints: [] }));
    const client = new DmsClient({ fetch });

    const res = await client.api.DescribeEndpoints({ MaxRecords: 20, Marker: "m-1" });

    expect((res as JsonObject).Marker).toBe("m-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxRecords=20&Marker=m-1#X-Amz-Target=AmazonDMSv20160101.DescribeEndpoints`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({});
  });

  test("DescribeAccountAttributes sends an operation selector with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ AccountQuotas: [] }));
    const client = new DmsClient({ fetch });

    await client.api.DescribeAccountAttributes();

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AmazonDMSv20160101.DescribeAccountAttributes`);
    expect(call.body).toBeUndefined();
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
      return json({ TagList: [{ Key: "team", Value: "platform" }] });
    });
    const client = new DmsClient({ fetch, maxRetries: 2 });

    const res = await client.api.ListTagsForResource({ ResourceArn: ENDPOINT_ARN });

    expect((res as { TagList?: Array<{ Key: string }> }).TagList?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws DmsApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundFault", message: "bad arn" }, 400)
    );
    const client = new DmsClient({ fetch });

    let caught: unknown;
    try {
      await client.api.DescribeEndpointSettings({ EngineName: "mysql" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DmsApiError);
    const apiError = caught as DmsApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundFault");
    expect((apiError.body as JsonObject).message).toBe("bad arn");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new DmsClient({ fetch, maxRetries: 1 });

    await expect(
      client.api.DeleteEndpoint({ EndpointArn: ENDPOINT_ARN })
    ).rejects.toBeInstanceOf(DmsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new DmsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.api.AddTagsToResource({
        ResourceArn: ENDPOINT_ARN,
        Tags: [{ Key: "k", Value: "v" }],
      })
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
    const client = new DmsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.api.DeleteCertificate({ CertificateArn: ENDPOINT_ARN })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AmazonDMSv20160101.DescribeEndpoints")).toBe(
      `${BASE}/#X-Amz-Target=AmazonDMSv20160101.DescribeEndpoints`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=AmazonDMSv20160101.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 106 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(106);
    expect(OPERATIONS).toHaveLength(106);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(106);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AmazonDMSv20160101.")).toBe(true);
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

  test("input schemas reject invalid payloads and unknown members", () => {
    expect(findTool("CreateEndpoint")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateEndpoint")?.inputSchema.safeParse({
        EndpointIdentifier: "src",
        EndpointType: "source",
        EngineName: "mysql",
      }).success
    ).toBe(true);
    expect(
      findTool("CreateEndpoint")?.inputSchema.safeParse({
        EndpointIdentifier: "src",
        EndpointType: "sideways",
        EngineName: "mysql",
      }).success
    ).toBe(false);
    expect(
      findTool("CreateEndpoint")?.inputSchema.safeParse({
        EndpointIdentifier: "src",
        EndpointType: "source",
        EngineName: "mysql",
        UnknownMember: 1,
      }).success
    ).toBe(false);
    expect(findTool("DeleteEndpoint")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteEndpoint")?.inputSchema.safeParse({ EndpointArn: "nope" }).success).toBe(
      false
    );
    expect(findTool("DescribeEndpoints")?.inputSchema.safeParse({ MaxRecords: 5000 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Endpoints: [{ EndpointArn: ENDPOINT_ARN }] }));
    const client = new DmsClient({ fetch });

    const res = await callTool("DescribeEndpoints", { MaxRecords: 2, Marker: "m-1" }, client);

    const endpoints = (res as { Endpoints?: Array<{ EndpointArn?: string }> }).Endpoints ?? [];
    expect(endpoints[0]?.EndpointArn).toBe(ENDPOINT_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxRecords=2&Marker=m-1#X-Amz-Target=AmazonDMSv20160101.DescribeEndpoints`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonDMSv20160101.DescribeEndpoints");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DmsClient({ fetch });

    await expect(callTool("DeleteEndpoint", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
