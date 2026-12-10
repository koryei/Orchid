import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SageMakerRuntimeApiError,
  SageMakerRuntimeClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathParam,
  resolveSameOrigin,
  stripFragment,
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

const BASE = "https://runtime.sagemaker.us-east-1.amazonaws.com";
const ENDPOINT = "my-endpoint";
const S3_URI = "s3://my-bucket/payload.json";

describe("origin locking and path encoding", () => {
  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/endpoints/x/invocations")).toBe(
      `${BASE}/endpoints/x/invocations`
    );
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("encodePathParam rejects traversal and encodes safe values", () => {
    expect(encodePathParam(ENDPOINT, "EndpointName")).toBe(ENDPOINT);
    expect(() => encodePathParam("../admin", "EndpointName")).toThrow(/Unsafe/);
    expect(() => encodePathParam("a/b", "EndpointName")).toThrow(/Unsafe/);
    expect(() => encodePathParam("", "EndpointName")).toThrow(/Unsafe/);
  });

  test("stripFragment drops the documentation fragment from AWS paths", () => {
    expect(stripFragment("/endpoints/x/async-invocations#X-Amzn-SageMaker-InputLocation")).toBe(
      "/endpoints/x/async-invocations"
    );
    expect(stripFragment("/endpoints/x/invocations")).toBe("/endpoints/x/invocations");
  });
});

describe("SageMakerRuntimeClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/endpoints/x/invocations")).toBe(
      `${BASE}/endpoints/x/invocations`
    );
    expect(
      new SageMakerRuntimeClient({ region: "eu-west-1" }).buildUrl("/endpoints/x/invocations")
    ).toBe("https://runtime.sagemaker.eu-west-1.amazonaws.com/endpoints/x/invocations");
  });

  test("invokeEndpoint POSTs the body and forwards headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ Body: "ok" }));
    const client = new SageMakerRuntimeClient({
      fetch,
      headers: { "X-Amz-Date": "20170513T000000Z" },
    });

    const res = await client.invokeEndpoint({
      EndpointName: ENDPOINT,
      Body: '{"instances":[[1,2]]}',
      ContentType: "application/json",
      Accept: "text/csv",
      TargetVariant: "variant-1",
      InferenceId: "inf-1",
    });

    expect(res.Body).toBe("ok");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/endpoints/${ENDPOINT}/invocations`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Date")).toBe("20170513T000000Z");
    expect(call.headers.get("X-Amzn-SageMaker-Target-Variant")).toBe("variant-1");
    expect(call.headers.get("X-Amzn-SageMaker-Inference-Id")).toBe("inf-1");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Body).toBe('{"instances":[[1,2]]}');
  });

  test("invokeEndpointAsync sends every header parameter and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ InferenceId: "inf-2" }, 202));
    const client = new SageMakerRuntimeClient({ fetch });

    const res = await client.invokeEndpointAsync({
      EndpointName: ENDPOINT,
      InputLocation: S3_URI,
      ContentType: "application/json",
      RequestTTLSeconds: 600,
      InvocationTimeoutSeconds: 120,
    });

    expect(res.InferenceId).toBe("inf-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/endpoints/${ENDPOINT}/async-invocations`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amzn-SageMaker-InputLocation")).toBe(S3_URI);
    expect(call.headers.get("X-Amzn-SageMaker-Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amzn-SageMaker-RequestTTLSeconds")).toBe("600");
    expect(call.headers.get("X-Amzn-SageMaker-InvocationTimeoutSeconds")).toBe("120");
    expect(call.body).toBeUndefined();
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Body: "done" });
    });
    const client = new SageMakerRuntimeClient({ fetch, maxRetries: 2 });

    const res = await client.invokeEndpoint({ EndpointName: ENDPOINT, Body: "x" });

    expect(res.Body).toBe("done");
    expect(calls).toHaveLength(2);
  });

  test("maps a 4xx JSON error to SageMakerRuntimeApiError without retrying", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ValidationError", message: "bad body" }, 400)
    );
    const client = new SageMakerRuntimeClient({ fetch });

    let caught: unknown;
    try {
      await client.invokeEndpoint({ EndpointName: ENDPOINT, Body: "x" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SageMakerRuntimeApiError);
    const apiError = caught as SageMakerRuntimeApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationError");
    expect((apiError.body as JsonObject).message).toBe("bad body");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SageMakerRuntimeClient({ fetch, maxRetries: 1 });

    await expect(
      client.invokeEndpointAsync({ EndpointName: ENDPOINT, InputLocation: S3_URI })
    ).rejects.toBeInstanceOf(SageMakerRuntimeApiError);
    expect(calls).toHaveLength(2);
  });

  test("respects an already-aborted external signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SageMakerRuntimeClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.invokeEndpoint({ EndpointName: ENDPOINT, Body: "x" })
    ).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares both operations of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(2);
    expect(keys).toEqual(
      new Set([
        "POST /endpoints/{EndpointName}/invocations",
        "POST /endpoints/{EndpointName}/async-invocations#X-Amzn-SageMaker-InputLocation",
      ])
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("InvokeEndpoint")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("InvokeEndpoint")?.inputSchema.safeParse({ EndpointName: ENDPOINT, Body: "x" })
        .success
    ).toBe(true);
    expect(
      findTool("InvokeEndpoint")?.inputSchema.safeParse({ EndpointName: "bad/name", Body: "x" })
        .success
    ).toBe(false);
    expect(
      findTool("InvokeEndpointAsync")?.inputSchema.safeParse({ EndpointName: ENDPOINT }).success
    ).toBe(false);
    expect(
      findTool("InvokeEndpointAsync")?.inputSchema.safeParse({
        EndpointName: ENDPOINT,
        InputLocation: "not-a-uri",
      }).success
    ).toBe(false);
    expect(
      findTool("InvokeEndpointAsync")?.inputSchema.safeParse({
        EndpointName: ENDPOINT,
        InputLocation: S3_URI,
        RequestTTLSeconds: 5,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Body: "prediction" }));
    const client = new SageMakerRuntimeClient({ fetch });

    const res = await callTool(
      "InvokeEndpoint",
      { EndpointName: ENDPOINT, Body: "payload" },
      client
    );

    expect((res as { Body?: string }).Body).toBe("prediction");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/endpoints/${ENDPOINT}/invocations`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SageMakerRuntimeClient({ fetch });

    await expect(callTool("InvokeEndpoint", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool runs the async invocation tool end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ InferenceId: "abc" }, 202));
    const client = new SageMakerRuntimeClient({ fetch });

    const res = await callTool(
      "InvokeEndpointAsync",
      { EndpointName: ENDPOINT, InputLocation: S3_URI },
      client
    );

    expect((res as { InferenceId?: string }).InferenceId).toBe("abc");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/endpoints/${ENDPOINT}/async-invocations`);
    expect(call.headers.get("X-Amzn-SageMaker-InputLocation")).toBe(S3_URI);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
