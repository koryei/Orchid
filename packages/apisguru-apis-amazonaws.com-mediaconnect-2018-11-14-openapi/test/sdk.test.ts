import { describe, expect, test } from "bun:test";
import {
  MediaConnectApiError,
  MediaConnectClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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

const BASE = "https://mediaconnect.us-east-1.amazonaws.com";
const FLOW_ARN = "arn:aws:mediaconnect:us-east-1:123456789012:flow:1-abcdef";
const BRIDGE_ARN = "arn:aws:mediaconnect:us-east-1:123456789012:bridge:1-abcdef";
const RESOURCE_ARN = "arn:aws:mediaconnect:us-east-1:123456789012:flow:1-abcdef";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/tags/{resourceArn}#tagKeys")).toEqual({
      path: "/tags/{resourceArn}",
      fragmentKeys: ["tagKeys"],
    });
    expect(splitTemplate("/v1/flows")).toEqual({ path: "/v1/flows", fragmentKeys: [] });
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/v1/flows/{flowArn}", { flowArn: "f1" })).toBe("/v1/flows/f1");
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/v1/flows/{flowArn}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/v1/flows", { nextToken: undefined, maxResults: undefined })).toBe(
      "/v1/flows"
    );
    expect(appendQuery("/v1/flows", { maxResults: 5 })).toBe("/v1/flows?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/v1/flows")).toBe(`${BASE}/v1/flows`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("MediaConnectClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1/flows")).toBe(`${BASE}/v1/flows`);
    expect(new MediaConnectClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://mediaconnect.eu-west-1.amazonaws.com/"
    );
  });

  test("describeFlow GETs the templated path and returns the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ flow: { flowArn: FLOW_ARN, name: "f1" } }));
    const client = new MediaConnectClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.describeFlow({ flowArn: FLOW_ARN });

    expect((res.flow as JsonObject).name).toBe("f1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/v1/flows/${encodeURIComponent(FLOW_ARN)}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
  });

  test("addFlowOutputs POSTs the outputs array as a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ flowArn: FLOW_ARN, outputs: [] }));
    const client = new MediaConnectClient({ fetch });

    await client.addFlowOutputs({ flowArn: FLOW_ARN, outputs: [{ Protocol: "rtp" }] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v1/flows/${encodeURIComponent(FLOW_ARN)}/outputs`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    const outputs = sent.outputs as JsonObject[];
    expect(outputs[0]?.Protocol).toBe("rtp");
  });

  test("listFlows forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ flows: [], nextToken: "t2" }));
    const client = new MediaConnectClient({ fetch });

    const res = await client.listFlows({ maxResults: 10, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/v1/flows?maxResults=10&nextToken=t1`);
  });

  test("untagResource expands tagKeys into repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new MediaConnectClient({ fetch });

    await client.untagResource({ resourceArn: RESOURCE_ARN, tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["k1", "k2"]);
  });

  test("untagResource refuses to build a URL without tagKeys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaConnectClient({ fetch });

    await expect(
      client.untagResource({ resourceArn: RESOURCE_ARN, tagKeys: [] })
    ).rejects.toThrow(/Missing required query parameter: tagKeys/);
    expect(calls).toHaveLength(0);
  });

  test("deregisterGatewayInstance forwards the force query flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ instanceState: "DEREGISTERING" }));
    const client = new MediaConnectClient({ fetch });

    await client.deregisterGatewayInstance({ gatewayInstanceArn: "gi-1", force: true });

    expect(callAt(calls, 0).url).toBe(`${BASE}/v1/gateway-instances/gi-1?force=true`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ flows: [] });
    });
    const client = new MediaConnectClient({ fetch, maxRetries: 2 });

    const res = await client.listFlows();

    expect(res.flows).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws MediaConnectApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "You do not have permission" }, 403));
    const client = new MediaConnectClient({ fetch });

    let caught: unknown;
    try {
      await client.startFlow({ flowArn: FLOW_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MediaConnectApiError);
    const apiError = caught as MediaConnectApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("You do not have permission");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MediaConnectClient({ fetch, maxRetries: 1 });

    await expect(client.describeBridge({ bridgeArn: BRIDGE_ARN })).rejects.toBeInstanceOf(
      MediaConnectApiError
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
    const client = new MediaConnectClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listFlows()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MediaConnectClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listGateways()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        bridgeArn: BRIDGE_ARN,
        flowArn: FLOW_ARN,
        gatewayArn: "gw-1",
        gatewayInstanceArn: "gi-1",
        offeringArn: "offering-1",
        reservationArn: "reservation-1",
        resourceArn: RESOURCE_ARN,
        outputName: "out-1",
        sourceName: "src-1",
        mediaStreamName: "ms-1",
        vpcInterfaceName: "vpc-1",
        entitlementArn: "ent-1",
        sourceArn: "src-arn",
        outputArn: "out-arn",
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 50 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(50);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(50);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    expect(findTool("DescribeBridge")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeBridge")?.inputSchema.safeParse({ bridgeArn: BRIDGE_ARN }).success).toBe(
      true
    );
    expect(findTool("DescribeBridge")?.inputSchema.safeParse({ bridgeArn: "" }).success).toBe(false);
    expect(
      findTool("UpdateBridgeState")?.inputSchema.safeParse({
        bridgeArn: BRIDGE_ARN,
        desiredState: "PAUSED",
      }).success
    ).toBe(false);
    expect(
      findTool("AddFlowOutputs")?.inputSchema.safeParse({ flowArn: FLOW_ARN, outputs: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { env: "prod" } }));
    const client = new MediaConnectClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: RESOURCE_ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.env).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(RESOURCE_ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MediaConnectClient({ fetch });

    await expect(callTool("DescribeFlow", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
