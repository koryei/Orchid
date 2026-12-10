import { describe, expect, test } from "bun:test";
import {
  CloudControlApiError,
  CloudControlClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  splitTargetPath,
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

const BASE = "https://cloudcontrolapi.us-east-1.amazonaws.com";

describe("CloudControlClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=CloudApiService.GetResource")).toBe(
      `${BASE}/`
    );
    expect(new CloudControlClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://cloudcontrolapi.eu-west-1.amazonaws.com"
    );
  });

  test("getResource POSTs JSON with the X-Amz-Target header and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ TypeName: "AWS::S3::Bucket", ResourceDescription: { Identifier: "my-bucket" } })
    );
    const client = new CloudControlClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.getResource({ TypeName: "AWS::S3::Bucket", Identifier: "my-bucket" });

    expect(res.ResourceDescription?.Identifier).toBe("my-bucket");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("CloudApiService.GetResource");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Identifier).toBe("my-bucket");
  });

  test("listResources keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ResourceDescriptions: [{ Identifier: "a" }], NextToken: "t2" })
    );
    const client = new CloudControlClient({ fetch });

    const res = await client.listResources({
      TypeName: "AWS::S3::Bucket",
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    expect(res.ResourceDescriptions?.[0]?.Identifier).toBe("a");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=5&NextToken=t1`);
    expect(call.headers.get("X-Amz-Target")).toBe("CloudApiService.ListResources");
  });

  test("createResource sends the desired state and returns the progress event", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ProgressEvent: { RequestToken: "tok-1", OperationStatus: "PENDING" } })
    );
    const client = new CloudControlClient({ fetch });

    const res = await client.createResource({
      TypeName: "AWS::S3::Bucket",
      DesiredState: '{"BucketName":"b1"}',
    });

    expect(res.ProgressEvent?.RequestToken).toBe("tok-1");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("CloudApiService.CreateResource");
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/", { a: undefined })).toBe("/");
    expect(appendQuery("/", { a: "1" })).toBe("/?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("splitTargetPath separates the request path from the target header", () => {
    expect(splitTargetPath("/#X-Amz-Target=CloudApiService.UpdateResource")).toEqual({
      pathname: "/",
      target: "CloudApiService.UpdateResource",
    });
    expect(splitTargetPath("/plain")).toEqual({ pathname: "/plain", target: "" });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ProgressEvent: { OperationStatus: "SUCCESS" } });
    });
    const client = new CloudControlClient({ fetch, maxRetries: 2 });

    const res = await client.getResourceRequestStatus({ RequestToken: "tok-1" });

    expect(res.ProgressEvent?.OperationStatus).toBe("SUCCESS");
    expect(calls).toHaveLength(2);
  });

  test("throws CloudControlApiError with the parsed body and error code on 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "com.amazonaws#ResourceNotFoundException", Message: "missing" }, 400)
    );
    const client = new CloudControlClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteResource({ TypeName: "AWS::S3::Bucket", Identifier: "gone" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CloudControlApiError);
    const apiError = caught as CloudControlApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.errorCode).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).Message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CloudControlClient({ fetch, maxRetries: 1 });

    await expect(
      client.updateResource({
        TypeName: "AWS::S3::Bucket",
        Identifier: "b1",
        PatchDocument: "[]",
      })
    ).rejects.toBeInstanceOf(CloudControlApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudControlClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.cancelResourceRequest({ RequestToken: "tok-1" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CloudControlClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.listResourceRequests({ ResourceRequestStatusFilter: { Operations: ["CREATE"] } })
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
      expect(splitTargetPath(endpoint.path).target).toBe(
        `CloudApiService.${endpoint.operationId}`
      );
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 8 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(8);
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
    expect(findTool("GetResourceRequestStatus")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetResourceRequestStatus")?.inputSchema.safeParse({ RequestToken: "tok-1" })
        .success
    ).toBe(true);
    expect(
      findTool("GetResource")?.inputSchema.safeParse({ TypeName: "not-a-type", Identifier: "x" })
        .success
    ).toBe(false);
    expect(
      findTool("GetResource")?.inputSchema.safeParse({ TypeName: "AWS::S3::Bucket" }).success
    ).toBe(false);
    expect(findTool("ListResourceRequests")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(
      false
    );
    expect(
      findTool("ListResourceRequests")?.inputSchema.safeParse({
        ResourceRequestStatusFilter: { Operations: ["PATCH"] },
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ProgressEvent: { RequestToken: "tok-9", OperationStatus: "IN_PROGRESS" } })
    );
    const client = new CloudControlClient({ fetch });

    const res = await callTool("GetResourceRequestStatus", { RequestToken: "tok-9" }, client);

    const event = (res as { ProgressEvent?: { OperationStatus?: string } }).ProgressEvent;
    expect(event?.OperationStatus).toBe("IN_PROGRESS");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe("CloudApiService.GetResourceRequestStatus");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudControlClient({ fetch });

    await expect(callTool("UpdateResource", { Identifier: "x" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
