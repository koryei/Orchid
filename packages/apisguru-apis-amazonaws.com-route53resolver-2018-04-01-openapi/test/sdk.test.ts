import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  Route53ResolverApiError,
  Route53ResolverClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://route53resolver.us-east-1.amazonaws.com";
const ARN = "arn:aws:route53resolver:us-east-1:123456789012:resolver-rule/rslvr-rr-0123456789abcdef0";
const ENDPOINT_ID = "rslvr-in-0123456789abcdef0";

describe("Route53ResolverClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=Route53Resolver.ListResolverRules")).toBe(
      `${BASE}/#X-Amz-Target=Route53Resolver.ListResolverRules`
    );
    expect(new Route53ResolverClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://route53resolver.eu-west-1.amazonaws.com/"
    );
  });

  test("createResolverRule POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResolverRule: { Id: "rslvr-rr-1" } }));
    const client = new Route53ResolverClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createResolverRule({
      CreatorRequestId: "req-1",
      RuleType: "FORWARD",
      DomainName: "example.com",
      TargetIps: [{ Ip: "10.0.0.1", Port: 53 }],
    });

    expect(res.ResolverRule?.Id).toBe("rslvr-rr-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Route53Resolver.CreateResolverRule`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Route53Resolver.CreateResolverRule");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DomainName).toBe("example.com");
    expect(sent.TargetIps).toEqual([{ Ip: "10.0.0.1", Port: 53 }]);
  });

  test("listResolverEndpoints keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ NextToken: "tok-2", ResolverEndpoints: [] }));
    const client = new Route53ResolverClient({ fetch });

    const res = await client.listResolverEndpoints({ MaxResults: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=tok-1#X-Amz-Target=Route53Resolver.ListResolverEndpoints`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("Route53Resolver.ListResolverEndpoints");
  });

  test("getResolverEndpoint sends the operation selector with the endpoint id body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResolverEndpoint: { Id: ENDPOINT_ID } }));
    const client = new Route53ResolverClient({ fetch });

    const res = await client.getResolverEndpoint({ ResolverEndpointId: ENDPOINT_ID });

    expect(res.ResolverEndpoint?.Id).toBe(ENDPOINT_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Route53Resolver.GetResolverEndpoint`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).ResolverEndpointId).toBe(ENDPOINT_ID);
  });

  test("tagResource posts the resource ARN and tag list", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53ResolverClient({ fetch });

    await client.tagResource({ ResourceArn: ARN, Tags: [{ Key: "team", Value: "dns" }] });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=Route53Resolver.TagResource`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).Tags).toEqual([
      { Key: "team", Value: "dns" },
    ]);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: [{ Key: "team", Value: "platform" }] });
    });
    const client = new Route53ResolverClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ ResourceArn: ARN });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws Route53ResolverApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParameterException", message: "bad id" }, 400)
    );
    const client = new Route53ResolverClient({ fetch });

    let caught: unknown;
    try {
      await client.getResolverRule({ ResolverRuleId: "rslvr-rr-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Route53ResolverApiError);
    const apiError = caught as Route53ResolverApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidParameterException");
    expect((apiError.body as JsonObject).message).toBe("bad id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new Route53ResolverClient({ fetch, maxRetries: 1 });

    await expect(
      client.deleteResolverRule({ ResolverRuleId: "rslvr-rr-1" })
    ).rejects.toBeInstanceOf(Route53ResolverApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Route53ResolverClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.deleteResolverEndpoint({ ResolverEndpointId: ENDPOINT_ID })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Route53ResolverClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.deleteOutpostResolver({ Id: "rslvr-op-0123456789abcdef0" })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Route53Resolver.GetResolverRule")).toBe(
      `${BASE}/#X-Amz-Target=Route53Resolver.GetResolverRule`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=Route53Resolver.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 68 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(68);
    expect(OPERATION_IDS).toHaveLength(68);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(68);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=Route53Resolver.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    const createRule = findTool("CreateResolverRule");
    expect(createRule).toBeDefined();
    expect(createRule?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createRule?.inputSchema.safeParse({
        CreatorRequestId: "req-1",
        RuleType: "FORWARD",
        DomainName: "example.com",
      }).success
    ).toBe(true);
    expect(
      createRule?.inputSchema.safeParse({
        CreatorRequestId: "req-1",
        RuleType: "NOPE",
        DomainName: "example.com",
      }).success
    ).toBe(false);
    expect(findTool("GetResolverRule")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("ListResolverEndpoints")?.inputSchema.safeParse({ MaxResults: 0 }).success).toBe(
      false
    );
    expect(findTool("TagResource")?.inputSchema.safeParse({ ResourceArn: ARN }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ResolverRules: [{ Id: "rslvr-rr-1", DomainName: "example.com" }] })
    );
    const client = new Route53ResolverClient({ fetch });

    const res = await callTool("ListResolverRules", { MaxResults: 2 }, client);

    const rules = (res as { ResolverRules?: Array<{ Id?: string }> }).ResolverRules ?? [];
    expect(rules[0]?.Id).toBe("rslvr-rr-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?MaxResults=2#X-Amz-Target=Route53Resolver.ListResolverRules`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("Route53Resolver.ListResolverRules");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).MaxResults).toBe(2);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Route53ResolverClient({ fetch });

    await expect(callTool("GetResolverRule", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
