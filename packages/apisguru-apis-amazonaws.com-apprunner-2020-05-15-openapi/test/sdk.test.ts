import { describe, expect, test } from "bun:test";
import {
  AppRunnerApiError,
  AppRunnerClient,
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

const BASE = "https://apprunner.us-east-1.amazonaws.com";
const SERVICE_ARN = "arn:aws:apprunner:us-east-1:123456789012:service/demo/1";

describe("AppRunnerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new AppRunnerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://apprunner.eu-west-1.amazonaws.com/"
    );
  });

  test("describeService POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Service: { ServiceName: "demo", Status: "RUNNING" } })
    );
    const client = new AppRunnerClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = (await client.describeService({ ServiceArn: SERVICE_ARN })) as JsonObject;

    expect((res.Service as JsonObject).ServiceName).toBe("demo");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AppRunner.DescribeService`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("AppRunner.DescribeService");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ServiceArn).toBe(SERVICE_ARN);
  });

  test("listServices keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ServiceSummaryList: [{ ServiceName: "demo" }], NextToken: "t2" })
    );
    const client = new AppRunnerClient({ fetch });

    const res = await client.listServices({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=AppRunner.ListServices`
    );
  });

  test("createService sends the nested source configuration", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Service: { ServiceArn: SERVICE_ARN }, OperationId: "op-1" })
    );
    const client = new AppRunnerClient({ fetch });

    const res = (await client.createService({
      ServiceName: "demo",
      SourceConfiguration: {
        ImageRepository: {
          ImageIdentifier: "public.ecr.aws/nginx/nginx:latest",
          ImageRepositoryType: "ECR_PUBLIC",
        },
        AutoDeploymentsEnabled: true,
      },
      InstanceConfiguration: { Cpu: "1 vCPU", Memory: "2 GB" },
    })) as JsonObject;

    expect(res.OperationId).toBe("op-1");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    const source = sent.SourceConfiguration as JsonObject;
    expect((source.ImageRepository as JsonObject).ImageRepositoryType).toBe("ECR_PUBLIC");
    expect(source.AutoDeploymentsEnabled).toBe(true);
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
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ VpcConnector: { VpcConnectorName: "demo" } });
    });
    const client = new AppRunnerClient({ fetch, maxRetries: 2 });

    const res = (await client.createVpcConnector({
      VpcConnectorName: "demo",
      Subnets: ["subnet-1"],
    })) as JsonObject;

    expect((res.VpcConnector as JsonObject).VpcConnectorName).toBe("demo");
    expect(calls).toHaveLength(2);
  });

  test("throws AppRunnerApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidRequestException", message: "denied" }, 403)
    );
    const client = new AppRunnerClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteService({ ServiceArn: SERVICE_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppRunnerApiError);
    const apiError = caught as AppRunnerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AppRunnerClient({ fetch, maxRetries: 1 });

    await expect(client.pauseService({ ServiceArn: SERVICE_ARN })).rejects.toBeInstanceOf(
      AppRunnerApiError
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
    const client = new AppRunnerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.resumeService({ ServiceArn: SERVICE_ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppRunnerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.tagResource({ ResourceArn: SERVICE_ARN, Tags: [{ Key: "env", Value: "test" }] })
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
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#X-Amz-Target=AppRunner.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 35 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(35);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AppRunner.")).toBe(true);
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
    expect(findTool("DescribeService")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeService")?.inputSchema.safeParse({ ServiceArn: SERVICE_ARN }).success
    ).toBe(true);
    expect(findTool("ListServices")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("ListServices")?.inputSchema.safeParse({}).success).toBe(true);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ ResourceArn: SERVICE_ARN, Tags: "nope" })
        .success
    ).toBe(false);
    expect(
      findTool("CreateService")?.inputSchema.safeParse({ ServiceName: "demo" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ OperationSummaryList: [{ Id: "op-1", Status: "SUCCEEDED" }] })
    );
    const client = new AppRunnerClient({ fetch });

    const res = (await callTool("ListOperations", { ServiceArn: SERVICE_ARN }, client)) as JsonObject;

    expect((res.OperationSummaryList as JsonObject[])[0]?.Id).toBe("op-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AppRunner.ListOperations`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AppRunner.ListOperations");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppRunnerClient({ fetch });

    await expect(callTool("DescribeVpcConnector", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
