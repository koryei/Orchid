import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  ServiceDiscoveryApiError,
  ServiceDiscoveryClient,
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

const BASE = "https://servicediscovery.us-east-1.amazonaws.com";
const ARN = "arn:aws:servicediscovery:us-east-1:123456789012:namespace/ns-e1tpmexample0001";

describe("ServiceDiscoveryClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(`/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.GetNamespace`)).toBe(
      `${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.GetNamespace`
    );
    expect(new ServiceDiscoveryClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://servicediscovery.eu-west-1.amazonaws.com/"
    );
  });

  test("createService POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Service: { Id: "srv-1", Name: "backend" } }));
    const client = new ServiceDiscoveryClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createService({
      Name: "backend",
      NamespaceId: "ns-1",
      DnsConfig: { DnsRecords: [{ Type: "A", TTL: 60 }] },
    });

    expect(res.Service?.Id).toBe("srv-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.CreateService`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.CreateService`);
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("backend");
    expect(sent.DnsConfig).toEqual({ DnsRecords: [{ Type: "A", TTL: 60 }] });
  });

  test("listNamespaces keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ NextToken: "tok-2", Namespaces: [] }));
    const client = new ServiceDiscoveryClient({ fetch });

    const res = await client.listNamespaces({ MaxResults: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=${SERVICE_TARGET_PREFIX}.ListNamespaces`
    );
    expect(call.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.ListNamespaces`);
  });

  test("getInstancesHealthStatus forwards pagination and serialises the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: { "i-1": "HEALTHY" }, NextToken: "n2" }));
    const client = new ServiceDiscoveryClient({ fetch });

    const res = await client.getInstancesHealthStatus({
      ServiceId: "srv-1",
      Instances: ["i-1"],
      MaxResults: 10,
      NextToken: "n1",
    });

    expect(res.Status?.["i-1"]).toBe("HEALTHY");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=10&NextToken=n1#X-Amz-Target=${SERVICE_TARGET_PREFIX}.GetInstancesHealthStatus`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Instances).toEqual(["i-1"]);
  });

  test("deleteService sends a body and returns an empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new ServiceDiscoveryClient({ fetch });

    const res = await client.deleteService({ Id: "srv-1" });

    expect(res).toEqual({});
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.DeleteService`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Id: "srv-1" });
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
    const client = new ServiceDiscoveryClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ ResourceARN: ARN });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws ServiceDiscoveryApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidInput", message: "bad input" }, 400)
    );
    const client = new ServiceDiscoveryClient({ fetch });

    let caught: unknown;
    try {
      await client.getNamespace({ Id: "ns-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ServiceDiscoveryApiError);
    const apiError = caught as ServiceDiscoveryApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidInput");
    expect((apiError.body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ServiceDiscoveryClient({ fetch, maxRetries: 1 });

    await expect(client.getService({ Id: "srv-1" })).rejects.toBeInstanceOf(
      ServiceDiscoveryApiError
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
    const client = new ServiceDiscoveryClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getOperation({ OperationId: "op-1" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ServiceDiscoveryClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteNamespace({ Id: "ns-1" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.GetService`)).toBe(
      `${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.GetService`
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
  test("declares 26 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(OPERATION_IDS).toHaveLength(26);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(26);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith(`/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.`)).toBe(true);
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
    const createService = findTool("CreateService");
    expect(createService).toBeDefined();
    expect(createService?.inputSchema.safeParse({}).success).toBe(false);
    expect(createService?.inputSchema.safeParse({ Name: "backend" }).success).toBe(true);
    expect(findTool("GetNamespace")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetNamespace")?.inputSchema.safeParse({ Id: "ns-1" }).success).toBe(true);
    expect(findTool("ListInstances")?.inputSchema.safeParse({ MaxResults: 5000 }).success).toBe(
      false
    );
    expect(
      findTool("RegisterInstance")?.inputSchema.safeParse({ ServiceId: "srv-1", InstanceId: "i-1" })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Instances: [{ InstanceId: "i-1", Attributes: { AWS_INSTANCE_IPV4: "10.0.0.1" } }] })
    );
    const client = new ServiceDiscoveryClient({ fetch });

    const res = await callTool(
      "DiscoverInstances",
      { NamespaceName: "example.com", ServiceName: "backend", HealthStatus: "HEALTHY" },
      client
    );

    const instances =
      (res as { Instances?: Array<{ InstanceId?: string }> }).Instances ?? [];
    expect(instances[0]?.InstanceId).toBe("i-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.DiscoverInstances`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.DiscoverInstances`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).HealthStatus).toBe("HEALTHY");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServiceDiscoveryClient({ fetch });

    await expect(callTool("GetService", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
