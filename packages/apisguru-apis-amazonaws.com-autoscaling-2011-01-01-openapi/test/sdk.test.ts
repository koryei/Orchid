import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  AutoscalingApiError,
  AutoscalingClient,
  DEFAULT_BASE_URL,
  OPERATIONS,
  SDK_ENDPOINTS,
  createClient,
  resolveSameOrigin,
  serializeParams,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools, toolInputSchema } from "../src/mcp";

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

const BASE = "https://autoscaling.us-east-1.amazonaws.com";

describe("AutoscalingClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#Action=DescribeTags")).toBe(`${BASE}/#Action=DescribeTags`);
    expect(new AutoscalingClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://autoscaling.eu-west-1.amazonaws.com/"
    );
  });

  test("buildRequest flattens nested parameters for GET", () => {
    const client = new AutoscalingClient();
    const { url, body } = client.buildRequest("AttachInstances", "GET", {
      AutoScalingGroupName: "web",
      InstanceIds: ["i-1", "i-2"],
    });
    expect(body).toBeUndefined();
    const parsed = new URL(url);
    expect(parsed.origin).toBe(BASE);
    expect(parsed.searchParams.get("Action")).toBe("AttachInstances");
    expect(parsed.searchParams.get("Version")).toBe(API_VERSION);
    expect(parsed.searchParams.get("AutoScalingGroupName")).toBe("web");
    expect(parsed.searchParams.get("InstanceIds.member.1")).toBe("i-1");
    expect(parsed.searchParams.get("InstanceIds.member.2")).toBe("i-2");
  });

  test("buildRequest produces a form-encoded POST body", () => {
    const client = new AutoscalingClient();
    const { url, body, contentType } = client.buildRequest("SetDesiredCapacity", "POST", {
      AutoScalingGroupName: "web",
      DesiredCapacity: 3,
    });
    expect(url).toBe(`${BASE}/#Action=SetDesiredCapacity`);
    expect(contentType).toContain("application/x-www-form-urlencoded");
    const form = new URLSearchParams(body);
    expect(form.get("Action")).toBe("SetDesiredCapacity");
    expect(form.get("Version")).toBe("2011-01-01");
    expect(form.get("DesiredCapacity")).toBe("3");
  });

  test("post sends the action body and returns the raw response", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml('<CreateAutoScalingGroupResponse><ResponseMetadata><RequestId>r1</RequestId></ResponseMetadata></CreateAutoScalingGroupResponse>')
    );
    const client = new AutoscalingClient({ fetch, headers: { "X-Aws-Test": "1" } });

    const res = await client.post("CreateAutoScalingGroup", {
      AutoScalingGroupName: "web",
      MinSize: 0,
      MaxSize: 5,
    });

    expect(res).toContain("CreateAutoScalingGroupResponse");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#Action=CreateAutoScalingGroup`);
    expect(call.headers.get("X-Aws-Test")).toBe("1");
    expect(call.headers.get("Content-Type")).toContain("application/x-www-form-urlencoded");
    expect(new URLSearchParams(call.body).get("AutoScalingGroupName")).toBe("web");
  });

  test("get sends query parameters in the URL", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeTagsResponse/>"));
    const client = new AutoscalingClient({ fetch });

    await client.get("DescribeTags", { MaxRecords: 10, NextToken: "t1" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const parsed = new URL(call.url);
    expect(parsed.pathname).toBe("/");
    expect(parsed.searchParams.get("Action")).toBe("DescribeTags");
    expect(parsed.searchParams.get("MaxRecords")).toBe("10");
    expect(parsed.searchParams.get("NextToken")).toBe("t1");
    expect(call.body).toBeUndefined();
  });

  test("adds credential headers from the credentials provider", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new AutoscalingClient({
      fetch,
      credentials: () => ({ Authorization: "AWS4-HMAC-SHA256 Credential=abc" }),
    });

    await client.post("DescribeAccountLimits");

    expect(callAt(calls, 0).headers.get("Authorization")).toContain("AWS4-HMAC-SHA256");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return xml("<DescribePoliciesResponse/>");
    });
    const client = new AutoscalingClient({ fetch, maxRetries: 2 });

    const res = await client.post("DescribePolicies");

    expect(res).toContain("DescribePoliciesResponse");
    expect(calls).toHaveLength(2);
  });

  test("throws AutoscalingApiError with the AWS error code on 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ErrorResponse><Error><Type>Sender</Type><Code>ValidationError</Code><Message>bad</Message></Error></ErrorResponse>",
        400
      )
    );
    const client = new AutoscalingClient({ fetch });

    let caught: unknown;
    try {
      await client.post("DeleteAutoScalingGroup", { AutoScalingGroupName: "" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AutoscalingApiError);
    const apiError = caught as AutoscalingApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationError");
    expect(apiError.body).toContain("ValidationError");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AutoscalingClient({ fetch, maxRetries: 1 });

    await expect(client.post("SuspendProcesses")).rejects.toBeInstanceOf(AutoscalingApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AutoscalingClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.post("ResumeProcesses")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AutoscalingClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.post("DescribeWarmPool")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#Action=DescribeTags")).toBe(`${BASE}/#Action=DescribeTags`);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => xml("<ok/>"));
    const client = new AutoscalingClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(client.post("DescribeAccountLimits")).rejects.toThrow(/CRLF/);
  });

  test("serializeParams drops prototype-pollution keys", () => {
    const entries = serializeParams({
      AutoScalingGroupName: "web",
      nested: { __proto__: "evil", keep: "1" },
    });
    expect(entries).toEqual([
      ["AutoScalingGroupName", "web"],
      ["nested.keep", "1"],
    ]);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#Action=${endpoint.path.split("=")[1] ?? ""}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares GET and POST for every Auto Scaling action", () => {
    expect(OPERATIONS).toHaveLength(65);
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length * 2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operation of OPERATIONS) {
      expect(keys.has(`GET /#Action=${operation}`)).toBe(true);
      expect(keys.has(`POST /#Action=${operation}`)).toBe(true);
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
    expect(new Set(listed.map((entry) => entry.name)).size).toBe(listed.length);
    for (const entry of listed) {
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(toolInputSchema.safeParse({}).success).toBe(true);
    expect(toolInputSchema.safeParse({ params: { AutoScalingGroupName: "web" } }).success).toBe(
      true
    );
    expect(toolInputSchema.safeParse({ params: { MinSize: { nested: "x" } } }).success).toBe(false);
    expect(toolInputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    expect(toolInputSchema.safeParse({ headers: { "X-Test": 5 } }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<DescribeAutoScalingGroupsResponse><AutoScalingGroups/></DescribeAutoScalingGroupsResponse>")
    );
    const client = new AutoscalingClient({ fetch });

    const res = await callTool(
      "DescribeAutoScalingGroups",
      { params: { AutoScalingGroupNames: ["web"] } },
      client
    );

    expect(String(res)).toContain("DescribeAutoScalingGroupsResponse");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#Action=DescribeAutoScalingGroups`);
    expect(new URLSearchParams(call.body).get("AutoScalingGroupNames.member.1")).toBe("web");
  });

  test("the GET variant of a tool uses query parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeTagsResponse/>"));
    const client = new AutoscalingClient({ fetch });

    await callTool("DescribeTagsViaGet", { params: { MaxRecords: 5 } }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).searchParams.get("Action")).toBe("DescribeTags");
    expect(new URL(call.url).searchParams.get("MaxRecords")).toBe("5");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new AutoscalingClient({ fetch });

    await expect(callTool("CreateAutoScalingGroup", { unknownField: true }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
