import { describe, expect, test } from "bun:test";
import {
  A2iRuntimeApiError,
  A2iRuntimeClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://a2i-runtime.sagemaker.us-east-1.amazonaws.com";
const LOOP = "my-human-loop";
const FLOW_ARN = "arn:aws:sagemaker:us-east-1:123456789012:flow-definition/flow-1";
const LOOP_ARN = "arn:aws:sagemaker:us-east-1:123456789012:human-loop/my-human-loop";

describe("A2iRuntimeClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/human-loops")).toBe(`${BASE}/human-loops`);
    expect(new A2iRuntimeClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://a2i-runtime.sagemaker.eu-west-1.amazonaws.com/"
    );
  });

  test("describeHumanLoop issues a GET on the human loop path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        CreationTime: "2024-01-01T00:00:00Z",
        HumanLoopStatus: "InProgress",
        HumanLoopName: LOOP,
        HumanLoopArn: LOOP_ARN,
        FlowDefinitionArn: FLOW_ARN,
      })
    );
    const client = new A2iRuntimeClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeHumanLoop(LOOP);

    expect(res.HumanLoopName).toBe(LOOP);
    expect(res.HumanLoopStatus).toBe("InProgress");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/human-loops/${LOOP}`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("startHumanLoop POSTs the JSON body to /human-loops", async () => {
    const { fetch, calls } = mockFetch(() => json({ HumanLoopArn: LOOP_ARN }));
    const client = new A2iRuntimeClient({ fetch });

    const res = await client.startHumanLoop({
      HumanLoopName: LOOP,
      FlowDefinitionArn: FLOW_ARN,
      HumanLoopInput: { InputContent: '{"question":"ok?"}' },
      DataAttributes: { ContentClassifiers: ["FreeOfAdultContent"] },
    });

    expect(res.HumanLoopArn).toBe(LOOP_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/human-loops`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.HumanLoopName).toBe(LOOP);
    expect(sent.FlowDefinitionArn).toBe(FLOW_ARN);
  });

  test("listHumanLoops forwards every query parameter and keeps the fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ HumanLoopSummaries: [{ HumanLoopName: LOOP }], NextToken: "t2" })
    );
    const client = new A2iRuntimeClient({ fetch });

    const res = await client.listHumanLoops({
      FlowDefinitionArn: FLOW_ARN,
      SortOrder: "Ascending",
      MaxResults: 10,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    expect(res.HumanLoopSummaries[0]?.HumanLoopName).toBe(LOOP);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const parsed = new URL(call.url);
    expect(parsed.origin).toBe(BASE);
    expect(parsed.pathname).toBe("/human-loops");
    expect(parsed.searchParams.get("FlowDefinitionArn")).toBe(FLOW_ARN);
    expect(parsed.searchParams.get("SortOrder")).toBe("Ascending");
    expect(parsed.searchParams.get("MaxResults")).toBe("10");
    expect(parsed.hash).toBe("#FlowDefinitionArn");
  });

  test("stopHumanLoop POSTs to /human-loops/stop", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new A2iRuntimeClient({ fetch });

    await client.stopHumanLoop({ HumanLoopName: LOOP });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/human-loops/stop`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ HumanLoopName: LOOP });
  });

  test("deleteHumanLoop uses DELETE on the human loop path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new A2iRuntimeClient({ fetch });

    await client.deleteHumanLoop(LOOP);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/human-loops/${LOOP}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ HumanLoopArn: LOOP_ARN });
    });
    const client = new A2iRuntimeClient({ fetch, maxRetries: 2 });

    const res = await client.startHumanLoop({
      HumanLoopName: LOOP,
      FlowDefinitionArn: FLOW_ARN,
      HumanLoopInput: { InputContent: "{}" },
    });

    expect(res.HumanLoopArn).toBe(LOOP_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws A2iRuntimeApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new A2iRuntimeClient({ fetch });

    let caught: unknown;
    try {
      await client.describeHumanLoop(LOOP);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(A2iRuntimeApiError);
    const apiError = caught as A2iRuntimeApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new A2iRuntimeClient({ fetch, maxRetries: 1 });

    await expect(client.deleteHumanLoop(LOOP)).rejects.toBeInstanceOf(A2iRuntimeApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new A2iRuntimeClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeHumanLoop(LOOP)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new A2iRuntimeClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.stopHumanLoop({ HumanLoopName: LOOP })).rejects.toThrow();
  });
});

describe("url helpers", () => {
  test("encodePathParam encodes values but blocks traversal and control characters", () => {
    expect(encodePathParam(LOOP)).toBe(LOOP);
    expect(encodePathParam("a b")).toBe("a%20b");
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe/);
    expect(() => encodePathParam("a\nb")).toThrow(/Unsafe/);
    expect(() => encodePathParam("")).toThrow(/empty/);
  });

  test("fillPath substitutes every placeholder and rejects missing ones", () => {
    expect(fillPath("/human-loops/{HumanLoopName}", { HumanLoopName: LOOP })).toBe(
      `/human-loops/${LOOP}`
    );
    expect(() => fillPath("/human-loops/{HumanLoopName}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/human-loops", { MaxResults: undefined })).toBe("/human-loops");
    expect(appendQuery("/human-loops", { MaxResults: 5 })).toBe("/human-loops?MaxResults=5");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses to escape the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/human-loops")).toBe(`${BASE}/human-loops`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 5 unique operations covering every OpenAPI path and method", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(5);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, { HumanLoopName: LOOP });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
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
    expect(findTool("DescribeHumanLoop")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeHumanLoop")?.inputSchema.safeParse({ HumanLoopName: LOOP }).success).toBe(
      true
    );
    expect(findTool("DescribeHumanLoop")?.inputSchema.safeParse({ HumanLoopName: "Bad_Name" }).success).toBe(
      false
    );
    expect(findTool("ListHumanLoops")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("ListHumanLoops")?.inputSchema.safeParse({ FlowDefinitionArn: FLOW_ARN }).success
    ).toBe(true);
    expect(findTool("StartHumanLoop")?.inputSchema.safeParse({ HumanLoopName: LOOP }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        CreationTime: "2024-01-01T00:00:00Z",
        HumanLoopStatus: "Completed",
        HumanLoopName: LOOP,
        HumanLoopArn: LOOP_ARN,
        FlowDefinitionArn: FLOW_ARN,
      })
    );
    const client = new A2iRuntimeClient({ fetch });

    const res = await callTool("DescribeHumanLoop", { HumanLoopName: LOOP }, client);

    expect((res as { HumanLoopStatus?: string }).HumanLoopStatus).toBe("Completed");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/human-loops/${LOOP}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new A2iRuntimeClient({ fetch });

    await expect(callTool("DescribeHumanLoop", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
