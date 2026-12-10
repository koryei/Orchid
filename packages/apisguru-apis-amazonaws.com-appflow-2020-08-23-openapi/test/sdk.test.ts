import { describe, expect, test } from "bun:test";
import {
  AppflowApiError,
  AppflowClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, requestPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://appflow.us-east-1.amazonaws.com";
const FLOW_ARN = "arn:aws:appflow:us-east-1:123456789012:flow/orders";

describe("AppflowClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/list-flows")).toBe(`${BASE}/list-flows`);
    expect(new AppflowClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://appflow.eu-west-1.amazonaws.com/"
    );
  });

  test("describeFlow POSTs JSON and returns the parsed flow", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ flowName: "orders", flowStatus: "Active", flowArn: FLOW_ARN })
    );
    const client = new AppflowClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.describeFlow({ flowName: "orders" });

    expect(res.flowStatus).toBe("Active");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/describe-flow`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).flowName).toBe("orders");
  });

  test("listFlows keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ flows: [{ flowName: "orders" }], nextToken: "t2" })
    );
    const client = new AppflowClient({ fetch });

    const res = await client.listFlows({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.flows?.[0]?.flowName).toBe("orders");
    expect(callAt(calls, 0).url).toBe(`${BASE}/list-flows?maxResults=5&nextToken=t1`);
  });

  test("listTagsForResource GETs the ARN path and tagResource POSTs tags", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "GET" ? json({ tags: { env: "prod" } }) : json({})
    );
    const client = new AppflowClient({ fetch });

    const tags = await client.listTagsForResource(FLOW_ARN);
    await client.tagResource(FLOW_ARN, { tags: { env: "prod" } });

    expect(tags.tags?.env).toBe("prod");
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags/${encodeURIComponent(FLOW_ARN)}`);
    expect(callAt(calls, 1).method).toBe("POST");
    expect(callAt(calls, 1).url).toBe(`${BASE}/tags/${encodeURIComponent(FLOW_ARN)}`);
  });

  test("untagResource DELETEs with repeated tagKeys query params and no fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppflowClient({ fetch });

    await client.untagResource(FLOW_ARN, ["env", "team"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(FLOW_ARN)}?tagKeys=env&tagKeys=team`);
    expect(call.url.includes("#")).toBe(false);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ flowArn: FLOW_ARN, flowStatus: "Active" });
    });
    const client = new AppflowClient({ fetch, maxRetries: 2 });

    const res = await client.startFlow({ flowName: "orders" });

    expect(res.flowStatus).toBe("Active");
    expect(calls).toHaveLength(2);
  });

  test("throws AppflowApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new AppflowClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteFlow({ flowName: "orders" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppflowApiError);
    const apiError = caught as AppflowApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AppflowClient({ fetch, maxRetries: 1 });

    await expect(client.stopFlow({ flowName: "orders" })).rejects.toBeInstanceOf(AppflowApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AppflowClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeConnectors({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/list-flows")).toBe(`${BASE}/list-flows`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path, {}, { resourceArn: FLOW_ARN }));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(
        requestPath(endpoint.path).replace("{resourceArn}", encodeURIComponent(FLOW_ARN))
      );
    }
  });

  test("url helpers append queries, fill paths and strip fragments", () => {
    expect(appendQuery("/list-flows", { a: undefined })).toBe("/list-flows");
    expect(appendQuery("/list-flows", { a: "1" })).toBe("/list-flows?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { k: ["a", "b"] })).toBe("/p?k=a&k=b");
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "a/b" })).toBe("/tags/a%2Fb");
    expect(fillPath("/tags/{resourceArn}", {})).toBe("/tags/{resourceArn}");
    expect(requestPath("/tags/{resourceArn}#tagKeys")).toBe("/tags/{resourceArn}");
    expect(requestPath("/tags/{resourceArn}")).toBe("/tags/{resourceArn}");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 25 unique operations covering every spec path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(25);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(25);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST"]);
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
    expect(findTool("DescribeFlow")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeFlow")?.inputSchema.safeParse({ flowName: "bad name" }).success).toBe(
      false
    );
    expect(findTool("DescribeFlow")?.inputSchema.safeParse({ flowName: "orders" }).success).toBe(
      true
    );
    expect(
      findTool("DescribeConnectors")?.inputSchema.safeParse({ connectorTypes: ["Nope"] }).success
    ).toBe(false);
    expect(
      findTool("ListTagsForResource")?.inputSchema.safeParse({ resourceArn: "not-an-arn" }).success
    ).toBe(false);
    expect(findTool("ListFlows")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ flowName: "orders", flowStatus: "Suspended", flowArn: FLOW_ARN })
    );
    const client = new AppflowClient({ fetch });

    const res = await callTool("DescribeFlow", { flowName: "orders" }, client);

    const flow = res as { flowStatus?: string; flowName?: string };
    expect(flow.flowStatus).toBe("Suspended");
    expect(flow.flowName).toBe("orders");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/describe-flow`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppflowClient({ fetch });

    await expect(callTool("StartFlow", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
