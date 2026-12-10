import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  DEFAULT_BASE_URL,
  ElbApiError,
  ElbClient,
  OPERATION_NAMES,
  SDK_ENDPOINTS,
  createClient,
  encodeParams,
  isOperation,
  resolveSameOrigin,
  withQuery,
} from "../src/client";
import { MCP_TOOLS, OPERATION_INPUTS, callTool, findTool, listTools } from "../src/mcp";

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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://elasticloadbalancing.us-east-1.amazonaws.com";
const LB_ARN = "arn:aws:elasticloadbalancing:us-east-1:123456789012:loadbalancer/app/my-alb/50dc6c495c0c9188";
const TG_ARN = "arn:aws:elasticloadbalancing:us-east-1:123456789012:targetgroup/my-tg/73e2d6bc24d8a067";
const LISTENER_ARN =
  "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/my-alb/50dc6c495c0c9188/f2f7dc8efc522ab2";

describe("ElbClient", () => {
  test("defaults to the us-east-1 regional endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#Action=DescribeLoadBalancers")).toBe(
      `${BASE}/#Action=DescribeLoadBalancers`
    );
    expect(new ElbClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://elasticloadbalancing.eu-west-1.amazonaws.com/"
    );
  });

  test("describeLoadBalancers POSTs a form body carrying Action and Version", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<DescribeLoadBalancersResponse><LoadBalancers/></DescribeLoadBalancersResponse>")
    );
    const client = new ElbClient({ fetch });

    const res = await client.call("DescribeLoadBalancers", {
      Names: ["my-alb", "other-alb"],
      PageSize: 5,
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain("DescribeLoadBalancersResponse");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#Action=DescribeLoadBalancers`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(call.body ?? "");
    expect(body.get("Action")).toBe("DescribeLoadBalancers");
    expect(body.get("Version")).toBe(API_VERSION);
    expect(body.get("PageSize")).toBe("5");
    expect(body.get("Names.member.1")).toBe("my-alb");
    expect(body.get("Names.member.2")).toBe("other-alb");
  });

  test("GET variant keeps Action in the fragment and parameters in the query", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeTagsResponse/>"));
    const client = new ElbClient({ fetch });

    await client.call("DescribeTags", { ResourceArns: [LB_ARN, TG_ARN] }, { method: "GET" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.hash).toBe("#Action=DescribeTags");
    expect(url.searchParams.get("Version")).toBe(API_VERSION);
    expect(url.searchParams.get("Action")).toBeNull();
    expect(url.searchParams.get("ResourceArns.member.2")).toBe(TG_ARN);
  });

  test("encodes nested structures and lists of structures", async () => {
    const { fetch, calls } = mockFetch(() => xml("<AddTagsResponse/>"));
    const client = new ElbClient({ fetch });

    await client.call("AddTags", {
      ResourceArns: [LB_ARN],
      Tags: [{ Key: "team", Value: "platform" }, { Key: "env" }],
    });

    const body = new URLSearchParams(callAt(calls, 0).body ?? "");
    expect(body.get("Tags.member.1.Key")).toBe("team");
    expect(body.get("Tags.member.1.Value")).toBe("platform");
    expect(body.get("Tags.member.2.Key")).toBe("env");
    expect(body.get("Tags.member.2.Value")).toBeNull();
  });

  test("parses a JSON body when the service answers with JSON", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ LoadBalancers: [{ LoadBalancerName: "my-alb" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new ElbClient({ fetch });

    const res = await client.call("DescribeLoadBalancers");

    expect(res.json).toEqual({ LoadBalancers: [{ LoadBalancerName: "my-alb" }] });
  });

  test("retries a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return xml("<DescribeListenersResponse/>");
    });
    const client = new ElbClient({ fetch, maxRetries: 2 });

    const res = await client.call("DescribeListeners", { ListenerArns: [LISTENER_ARN] });

    expect(res.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("throws ElbApiError with the parsed error code on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ErrorResponse><Error><Type>Sender</Type><Code>LoadBalancerNotFound</Code><Message>missing</Message></Error></ErrorResponse>",
        400
      )
    );
    const client = new ElbClient({ fetch });

    let caught: unknown;
    try {
      await client.call("DeleteLoadBalancer", { LoadBalancerArn: LB_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ElbApiError);
    const apiError = caught as ElbApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("LoadBalancerNotFound");
    expect(apiError.body).toContain("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ElbClient({ fetch, maxRetries: 1 });

    await expect(client.call("DeleteRule", { RuleArn: LB_ARN })).rejects.toBeInstanceOf(ElbApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ElbClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.call("DeleteListener", { ListenerArn: LISTENER_ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ElbClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.call("DeleteTargetGroup", { TargetGroupArn: TG_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#Action=DescribeRules")).toBe(`${BASE}/#Action=DescribeRules`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(endpoint.path.slice(endpoint.path.indexOf("#")));
    }
  });

  test("endpoint helper returns the declared spec for one operation and verb", () => {
    const client = createClient();
    expect(client.endpoint("CreateRule", "GET")).toEqual({
      method: "GET",
      path: "/#Action=CreateRule",
      operationId: "GET_CreateRule",
    });
    expect(isOperation("SetSubnets")).toBe(true);
    expect(isOperation("Nope")).toBe(false);
  });

  test("withQuery inserts before the fragment and leaves empty searches alone", () => {
    expect(withQuery("/#A", "")).toBe("/#A");
    expect(withQuery("/#A", "b=1")).toBe("/?b=1#A");
    expect(withQuery("/?x=0#A", "b=1")).toBe("/?x=0&b=1#A");
    expect(withQuery("/plain", "b=1")).toBe("/plain?b=1");
  });

  test("encodeParams omits Action for GET-style query construction", () => {
    const params = encodeParams("DescribeTargetHealth", { TargetGroupArn: TG_ARN }, false);
    expect(params.get("Action")).toBeNull();
    expect(params.get("Version")).toBe(API_VERSION);
    expect(params.get("TargetGroupArn")).toBe(TG_ARN);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares GET and POST for all 34 operations with unique keys", () => {
    expect(OPERATION_NAMES).toHaveLength(34);
    expect(SDK_ENDPOINTS).toHaveLength(68);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(68);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/#Action=")).toBe(true);
      expect(endpoint.operationId).toBe(`${endpoint.method}_${endpoint.path.slice("/#Action=".length)}`);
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

  test("every operation has a registered Zod input schema", () => {
    for (const name of OPERATION_NAMES) {
      expect(OPERATION_INPUTS[name]).toBeDefined();
      expect(typeof OPERATION_INPUTS[name].safeParse).toBe("function");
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
    expect(findTool("POST_DeleteListener")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("POST_DeleteListener")?.inputSchema.safeParse({ ListenerArn: LISTENER_ARN }).success
    ).toBe(true);
    expect(findTool("GET_DescribeAccountLimits")?.inputSchema.safeParse({ PageSize: 5000 }).success).toBe(
      false
    );
    expect(findTool("POST_CreateLoadBalancer")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("POST_CreateLoadBalancer")?.inputSchema.safeParse({
        Name: "my-alb",
        Subnets: ["subnet-1"],
        SubnetMappings: [{ SubnetId: "subnet-1" }],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeTargetHealthResponse/>"));
    const client = new ElbClient({ fetch });

    await callTool(
      "POST_DescribeTargetHealth",
      { TargetGroupArn: TG_ARN, Targets: [{ Id: "i-0f76fade", Port: 80 }] },
      client
    );

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#Action=DescribeTargetHealth`);
    expect(call.method).toBe("POST");
    const body = new URLSearchParams(call.body ?? "");
    expect(body.get("Action")).toBe("DescribeTargetHealth");
    expect(body.get("Targets.member.1.Id")).toBe("i-0f76fade");
    expect(body.get("Targets.member.1.Port")).toBe("80");
  });

  test("GET tool dispatches a GET request with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeRulesResponse/>"));
    const client = new ElbClient({ fetch });

    await callTool("GET_DescribeRules", { ListenerArn: LISTENER_ARN, PageSize: 10 }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.hash).toBe("#Action=DescribeRules");
    expect(url.searchParams.get("PageSize")).toBe("10");
    expect(url.searchParams.get("ListenerArn")).toBe(LISTENER_ARN);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeTagsResponse/>"));
    const client = new ElbClient({ fetch });

    await expect(callTool("POST_DescribeTags", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
