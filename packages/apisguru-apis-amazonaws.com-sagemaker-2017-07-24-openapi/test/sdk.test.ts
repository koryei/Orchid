import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SageMakerApiError,
  SageMakerClient,
  SDK_ENDPOINTS,
  buildTarget,
  createClient,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";
import { OPERATION_IDS, isOperationId, operationPath } from "../src/operations";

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

const BASE = "https://api.sagemaker.us-east-1.amazonaws.com";

describe("origin locking", () => {
  test("resolveSameOrigin keeps requests on the base origin", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("buildUrl appends query parameters and rejects foreign paths", () => {
    const client = createClient();
    expect(client.buildUrl("/", { MaxResults: 10, NextToken: "abc" })).toBe(
      `${BASE}/?MaxResults=10&NextToken=abc`
    );
    expect(() => client.buildUrl("//evil.example.com/")).toThrow(/foreign origin/);
  });
});

describe("SageMakerClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new SageMakerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://api.sagemaker.eu-west-1.amazonaws.com/"
    );
  });

  test("call POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ EndpointArn: "arn:aws:sagemaker:endpoint/x" }));
    const client = new SageMakerClient({ fetch, headers: { "X-Amz-Date": "20170724T000000Z" } });

    const res = await client.call("CreateEndpoint", { EndpointName: "demo" });

    expect((res as JsonObject).EndpointArn).toBe("arn:aws:sagemaker:endpoint/x");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("SageMaker.CreateEndpoint");
    expect(call.headers.get("X-Amz-Date")).toBe("20170724T000000Z");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ EndpointName: "demo" });
  });

  test("call forwards query parameters for paginated list operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ Summaries: [] }));
    const client = new SageMakerClient({ fetch });

    await client.call("ListEndpoints", {}, { query: { MaxResults: 5, NextToken: "t1" } });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=5&NextToken=t1`);
    expect(call.headers.get("X-Amz-Target")).toBe("SageMaker.ListEndpoints");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ok: true });
    });
    const client = new SageMakerClient({ fetch, maxRetries: 2 });

    const res = await client.call("DescribeEndpoint", { EndpointName: "demo" });

    expect((res as JsonObject).ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("maps a 4xx JSON error to SageMakerApiError without retrying", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad body" }, 400)
    );
    const client = new SageMakerClient({ fetch });

    let caught: unknown;
    try {
      await client.call("CreateModel", { ModelName: "m" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SageMakerApiError);
    const apiError = caught as SageMakerApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad body");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SageMakerClient({ fetch, maxRetries: 1 });

    await expect(client.call("DescribeModel", { ModelName: "m" })).rejects.toBeInstanceOf(
      SageMakerApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("send honours an already-aborted external signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SageMakerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.send("POST", "/", { signal: controller.signal })).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATION_IDS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=SageMaker.")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(keys.has("POST /#X-Amz-Target=SageMaker.CreateEndpoint")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=SageMaker.UpdateWorkteam")).toBe(true);
  });

  test("operation helpers agree with the catalog", () => {
    expect(operationPath("AddTags")).toBe("/#X-Amz-Target=SageMaker.AddTags");
    expect(buildTarget("AddTags")).toBe("SageMaker.AddTags");
    expect(isOperationId("AddTags")).toBe(true);
    expect(isOperationId("NotAnOperation")).toBe(false);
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
    expect(findTool("CreateEndpoint")?.inputSchema.safeParse("nope").success).toBe(false);
    expect(findTool("CreateEndpoint")?.inputSchema.safeParse({ EndpointName: "demo" }).success).toBe(
      true
    );
    expect(
      findTool("ListEndpoints")?.inputSchema.safeParse({ MaxResults: 0 }).success
    ).toBe(false);
    expect(
      findTool("ListEndpoints")?.inputSchema.safeParse({ MaxResults: 10, NextToken: "t" }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ EndpointArn: "arn:endpoint/demo" }));
    const client = new SageMakerClient({ fetch });

    const res = await callTool("CreateEndpoint", { EndpointName: "demo" }, client);

    expect((res as JsonObject).EndpointArn).toBe("arn:endpoint/demo");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe("SageMaker.CreateEndpoint");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SageMakerClient({ fetch });

    await expect(callTool("ListEndpoints", { MaxResults: -1 }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool runs a paginated tool end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ Endpoints: [], NextToken: "n2" }));
    const client = new SageMakerClient({ fetch });

    const res = await callTool("ListEndpoints", { MaxResults: 2, NextToken: "n1" }, client);

    expect((res as JsonObject).NextToken).toBe("n2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=2&NextToken=n1`);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
