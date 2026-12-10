import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ElasticLoadBalancingApiError,
  ElasticLoadBalancingClient,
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

const BASE = "https://elasticloadbalancing.us-east-1.amazonaws.com";

describe("ElasticLoadBalancingClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#Action=DescribeTags")).toBe(`${BASE}/#Action=DescribeTags`);
    expect(new ElasticLoadBalancingClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://elasticloadbalancing.eu-west-1.amazonaws.com/"
    );
  });

  test("buildRequest flattens nested parameters for GET", () => {
    const client = new ElasticLoadBalancingClient();
    const { url, body } = client.buildRequest("AddTags", "GET", {
      LoadBalancerNames: ["my-load-balancer"],
      Tags: [{ Key: "project", Value: "lima" }],
    });
    expect(body).toBeUndefined();
    const parsed = new URL(url);
    expect(parsed.origin).toBe(BASE);
    expect(parsed.searchParams.get("Action")).toBe("AddTags");
    expect(parsed.searchParams.get("Version")).toBe(API_VERSION);
    expect(parsed.searchParams.get("LoadBalancerNames.member.1")).toBe("my-load-balancer");
    expect(parsed.searchParams.get("Tags.member.1.Key")).toBe("project");
    expect(parsed.searchParams.get("Tags.member.1.Value")).toBe("lima");
  });

  test("buildRequest produces a form-encoded POST body", () => {
    const client = new ElasticLoadBalancingClient();
    const { url, body, contentType } = client.buildRequest("CreateLoadBalancer", "POST", {
      LoadBalancerName: "my-load-balancer",
      Listeners: [{ Protocol: "HTTP", LoadBalancerPort: 80, InstancePort: 80 }],
    });
    expect(url).toBe(`${BASE}/#Action=CreateLoadBalancer`);
    expect(contentType).toContain("application/x-www-form-urlencoded");
    const form = new URLSearchParams(body);
    expect(form.get("Action")).toBe("CreateLoadBalancer");
    expect(form.get("Version")).toBe("2012-06-01");
    expect(form.get("Listeners.member.1.Protocol")).toBe("HTTP");
    expect(form.get("Listeners.member.1.LoadBalancerPort")).toBe("80");
  });

  test("post sends the action body and returns the raw response", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<CreateLoadBalancerResult><DNSName>internal-my-load-balancer.example.com</DNSName></CreateLoadBalancerResult>"
      )
    );
    const client = new ElasticLoadBalancingClient({ fetch, headers: { "X-Aws-Test": "1" } });

    const res = await client.post("CreateLoadBalancer", {
      LoadBalancerName: "my-load-balancer",
      Listeners: [{ Protocol: "HTTP", LoadBalancerPort: 80, InstancePort: 80 }],
    });

    expect(res).toContain("CreateLoadBalancerResult");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#Action=CreateLoadBalancer`);
    expect(call.headers.get("X-Aws-Test")).toBe("1");
    expect(call.headers.get("Content-Type")).toContain("application/x-www-form-urlencoded");
    expect(new URLSearchParams(call.body).get("LoadBalancerName")).toBe("my-load-balancer");
  });

  test("get sends query parameters in the URL", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeLoadBalancersResult/>"));
    const client = new ElasticLoadBalancingClient({ fetch });

    await client.get("DescribeLoadBalancers", { Marker: "m1", PageSize: 10 });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const parsed = new URL(call.url);
    expect(parsed.pathname).toBe("/");
    expect(parsed.searchParams.get("Action")).toBe("DescribeLoadBalancers");
    expect(parsed.searchParams.get("Marker")).toBe("m1");
    expect(parsed.searchParams.get("PageSize")).toBe("10");
    expect(call.body).toBeUndefined();
  });

  test("adds credential headers from the credentials provider", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new ElasticLoadBalancingClient({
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
      return xml("<DescribeTagsResult/>");
    });
    const client = new ElasticLoadBalancingClient({ fetch, maxRetries: 2 });

    const res = await client.post("DescribeTags");

    expect(res).toContain("DescribeTagsResult");
    expect(calls).toHaveLength(2);
  });

  test("throws ElasticLoadBalancingApiError with the AWS error code on 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ErrorResponse><Error><Type>Sender</Type><Code>ValidationError</Code><Message>bad</Message></Error></ErrorResponse>",
        400
      )
    );
    const client = new ElasticLoadBalancingClient({ fetch });

    let caught: unknown;
    try {
      await client.post("DeleteLoadBalancer", { LoadBalancerName: "" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ElasticLoadBalancingApiError);
    const apiError = caught as ElasticLoadBalancingApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationError");
    expect(apiError.body).toContain("ValidationError");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ElasticLoadBalancingClient({ fetch, maxRetries: 1 });

    await expect(client.post("DescribeLoadBalancerAttributes")).rejects.toBeInstanceOf(
      ElasticLoadBalancingApiError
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
    const client = new ElasticLoadBalancingClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.post("DescribeInstanceHealth")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ElasticLoadBalancingClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.post("DescribeLoadBalancerPolicies")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#Action=DescribeTags")).toBe(`${BASE}/#Action=DescribeTags`);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => xml("<ok/>"));
    const client = new ElasticLoadBalancingClient({
      fetch,
      headers: { "X-Test": "a\r\nX-Evil: 1" },
    });
    await expect(client.post("DescribeAccountLimits")).rejects.toThrow(/CRLF/);
  });

  test("serializeParams drops prototype-pollution keys", () => {
    const entries = serializeParams({
      LoadBalancerName: "my-load-balancer",
      nested: { __proto__: "evil", keep: "1" },
    });
    expect(entries).toEqual([
      ["LoadBalancerName", "my-load-balancer"],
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
  test("declares GET and POST for every Elastic Load Balancing action", () => {
    expect(OPERATIONS).toHaveLength(29);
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
    expect(toolInputSchema.safeParse({ params: { LoadBalancerName: "lb" } }).success).toBe(true);
    expect(toolInputSchema.safeParse({ params: { Listeners: { nested: "x" } } }).success).toBe(
      false
    );
    expect(toolInputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
    expect(toolInputSchema.safeParse({ headers: { "X-Test": 5 } }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml("<DescribeLoadBalancersResult><LoadBalancerDescriptions/></DescribeLoadBalancersResult>")
    );
    const client = new ElasticLoadBalancingClient({ fetch });

    const res = await callTool(
      "DescribeLoadBalancers",
      { params: { LoadBalancerNames: ["my-load-balancer"] } },
      client
    );

    expect(String(res)).toContain("DescribeLoadBalancersResult");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#Action=DescribeLoadBalancers`);
    expect(new URLSearchParams(call.body).get("LoadBalancerNames.member.1")).toBe(
      "my-load-balancer"
    );
  });

  test("the GET variant of a tool uses query parameters", async () => {
    const { fetch, calls } = mockFetch(() => xml("<DescribeTagsResult/>"));
    const client = new ElasticLoadBalancingClient({ fetch });

    await callTool("DescribeTagsViaGet", { params: { LoadBalancerNames: ["lb"] } }, client);

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).searchParams.get("Action")).toBe("DescribeTags");
    expect(new URL(call.url).searchParams.get("LoadBalancerNames.member.1")).toBe("lb");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml("<ok/>"));
    const client = new ElasticLoadBalancingClient({ fetch });

    await expect(callTool("CreateLoadBalancer", { unknownField: true }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
