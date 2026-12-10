import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  Route53RecoveryClusterApiError,
  Route53RecoveryClusterClient,
  SDK_ENDPOINTS,
  createClient,
  toWirePath,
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

const BASE = "https://route53-recovery-cluster.us-east-1.amazonaws.com";
const ROUTING_CONTROL_ARN =
  "arn:aws:route53-recovery-control::123456789012:controlpanel/aaa/routingcontrol/bbb";
const SAFETY_RULE_ARN = "arn:aws:route53-recovery-control::123456789012:safetyrule/ccc";

describe("URL helpers", () => {
  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/items/{id}", { id: "a1" })).toBe("/items/a1");
    expect(fillPath("/tags/{arn}", { arn: "arn:aws:s3:::b" })).toBe("/tags/arn%3Aaws%3As3%3A%3A%3Ab");
    expect(() => fillPath("/items/{id}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control characters", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/routing-controls", { NextToken: undefined })).toBe("/routing-controls");
    expect(appendQuery("/routing-controls", { MaxResults: 5 })).toBe("/routing-controls?MaxResults=5");
    expect(appendQuery("/x", { arns: ["a", "b"] })).toBe("/x?arns=a&arns=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("toWirePath percent-encodes the AWS JSON target marker", () => {
    expect(toWirePath("/#X-Amz-Target=A.B")).toBe("/%23X-Amz-Target=A.B");
  });
});

describe("Route53RecoveryClusterClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/x")).toBe(`${BASE}/x`);
    expect(new Route53RecoveryClusterClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://route53-recovery-cluster.eu-west-1.amazonaws.com/"
    );
  });

  test("getRoutingControlState POSTs the body with the documented target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ RoutingControlArn: ROUTING_CONTROL_ARN, RoutingControlState: "On" })
    );
    const client = new Route53RecoveryClusterClient({ fetch, headers: { "X-Amz-Date": "now" } });

    const res = await client.getRoutingControlState({ RoutingControlArn: ROUTING_CONTROL_ARN });

    expect(res.RoutingControlState).toBe("On");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/%23X-Amz-Target=ToggleCustomerAPI.GetRoutingControlState`);
    expect(call.headers.get("X-Amz-Target")).toBe(
      "ToggleCustomerAPI.GetRoutingControlState"
    );
    expect(call.headers.get("X-Amz-Date")).toBe("now");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.RoutingControlArn).toBe(ROUTING_CONTROL_ARN);
  });

  test("listRoutingControls keeps pagination in the query and the rest in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ RoutingControls: [], NextToken: "t2" }));
    const client = new Route53RecoveryClusterClient({ fetch });

    const res = await client.listRoutingControls({
      ControlPanelArn: ROUTING_CONTROL_ARN,
      MaxResults: 10,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/%23X-Amz-Target=ToggleCustomerAPI.ListRoutingControls?MaxResults=10&NextToken=t1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ControlPanelArn).toBe(ROUTING_CONTROL_ARN);
    expect(sent.MaxResults).toBeUndefined();
    expect(sent.NextToken).toBeUndefined();
  });

  test("updateRoutingControlState forwards safety rules to override", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53RecoveryClusterClient({ fetch });

    await client.updateRoutingControlState({
      RoutingControlArn: ROUTING_CONTROL_ARN,
      RoutingControlState: "Off",
      SafetyRulesToOverride: [SAFETY_RULE_ARN],
    });

    const call = callAt(calls, 0);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.RoutingControlState).toBe("Off");
    expect(sent.SafetyRulesToOverride).toEqual([SAFETY_RULE_ARN]);
  });

  test("updateRoutingControlStates sends every entry", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53RecoveryClusterClient({ fetch });

    await client.updateRoutingControlStates({
      UpdateRoutingControlStateEntries: [
        { RoutingControlArn: ROUTING_CONTROL_ARN, RoutingControlState: "On" },
        { RoutingControlArn: `${ROUTING_CONTROL_ARN}-2`, RoutingControlState: "Off" },
      ],
    });

    const call = callAt(calls, 0);
    const sent = JSON.parse(call.body ?? "{}") as {
      UpdateRoutingControlStateEntries: Array<{ RoutingControlState: string }>;
    };
    expect(sent.UpdateRoutingControlStateEntries).toHaveLength(2);
    expect(sent.UpdateRoutingControlStateEntries[1]?.RoutingControlState).toBe("Off");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ RoutingControls: [] });
    });
    const client = new Route53RecoveryClusterClient({ fetch, maxRetries: 2 });

    const res = await client.listRoutingControls();

    expect(res.RoutingControls).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws Route53RecoveryClusterApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", Message: "denied" }, 403)
    );
    const client = new Route53RecoveryClusterClient({ fetch });

    let caught: unknown;
    try {
      await client.getRoutingControlState({ RoutingControlArn: ROUTING_CONTROL_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Route53RecoveryClusterApiError);
    const apiError = caught as Route53RecoveryClusterApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).Message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new Route53RecoveryClusterClient({ fetch, maxRetries: 1 });

    await expect(
      client.getRoutingControlState({ RoutingControlArn: ROUTING_CONTROL_ARN })
    ).rejects.toBeInstanceOf(Route53RecoveryClusterApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Route53RecoveryClusterClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listRoutingControls()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Route53RecoveryClusterClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.listRoutingControls()).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(toWirePath(endpoint.path)));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the four routing control operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(4);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=")).toBe(true);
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
    expect(findTool("GetRoutingControlState")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetRoutingControlState")?.inputSchema.safeParse({
        RoutingControlArn: "bad arn with spaces",
      }).success
    ).toBe(false);
    expect(
      findTool("GetRoutingControlState")?.inputSchema.safeParse({
        RoutingControlArn: ROUTING_CONTROL_ARN,
      }).success
    ).toBe(true);
    expect(
      findTool("UpdateRoutingControlState")?.inputSchema.safeParse({
        RoutingControlArn: ROUTING_CONTROL_ARN,
        RoutingControlState: "Maybe",
      }).success
    ).toBe(false);
    expect(
      findTool("UpdateRoutingControlStates")?.inputSchema.safeParse({
        UpdateRoutingControlStateEntries: [],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ RoutingControlArn: ROUTING_CONTROL_ARN, RoutingControlState: "On" })
    );
    const client = new Route53RecoveryClusterClient({ fetch });

    const res = await callTool(
      "GetRoutingControlState",
      { RoutingControlArn: ROUTING_CONTROL_ARN },
      client
    );

    expect((res as { RoutingControlState?: string }).RoutingControlState).toBe("On");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "ToggleCustomerAPI.GetRoutingControlState"
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53RecoveryClusterClient({ fetch });

    await expect(callTool("GetRoutingControlState", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
