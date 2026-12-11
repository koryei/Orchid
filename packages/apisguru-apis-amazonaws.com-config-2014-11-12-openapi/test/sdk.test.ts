import { describe, expect, test } from "bun:test";
import {
  ConfigApiError,
  ConfigClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  operationPath,
  type JsonObject,
} from "../src/client";
import { resolveSameOrigin } from "../src/http";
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

const BASE = "https://config.us-east-1.amazonaws.com";
const OPERATION_COUNT = 92;

describe("ConfigClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(operationPath("DescribeConfigRules"))).toBe(
      `${BASE}/#X-Amz-Target=StarlingDoveService.DescribeConfigRules`
    );
    expect(new ConfigClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://config.eu-west-1.amazonaws.com/"
    );
  });

  test("putConfigRule POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    await client.putConfigRule({
      ConfigRule: { ConfigRuleName: "root-mfa", Source: { Owner: "AWS" } },
    });

    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=StarlingDoveService.PutConfigRule`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("StarlingDoveService.PutConfigRule");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.ConfigRule as JsonObject).ConfigRuleName).toBe("root-mfa");
  });

  test("describeConfigRules keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ ConfigRules: [], NextToken: "tok-2" }));
    const client = new ConfigClient({ fetch });

    const res = await client.describeConfigRules({ NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?NextToken=tok-1#X-Amz-Target=StarlingDoveService.DescribeConfigRules`
    );
  });

  test("getDiscoveredResourceCounts forwards the lower-case query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalDiscoveredResources: 3 }));
    const client = new ConfigClient({ fetch });

    const res = await client.getDiscoveredResourceCounts({ limit: 10, nextToken: "n1" });

    expect(res.totalDiscoveredResources).toBe(3);
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?limit=10&nextToken=n1#X-Amz-Target=StarlingDoveService.GetDiscoveredResourceCounts`
    );
  });

  test("getComplianceSummaryByConfigRule sends an operation selector and an object body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ComplianceSummary: { CompliantResourceCount: { CapExceeded: false } } })
    );
    const client = new ConfigClient({ fetch });

    const res = await client.getComplianceSummaryByConfigRule();

    expect((res.ComplianceSummary as JsonObject).CompliantResourceCount).toEqual({
      CapExceeded: false,
    });
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/#X-Amz-Target=StarlingDoveService.GetComplianceSummaryByConfigRule`
    );
    expect(call.body).toBe("{}");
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
      return json({ ConfigurationRecorders: [{ name: "default" }] });
    });
    const client = new ConfigClient({ fetch, maxRetries: 2 });

    const res = await client.describeConfigurationRecorders({});

    expect((res.ConfigurationRecorders as JsonObject[])[0]?.name).toBe("default");
    expect(calls).toHaveLength(2);
  });

  test("throws ConfigApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParameterValueException", message: "bad name" }, 400)
    );
    const client = new ConfigClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteConfigRule({ ConfigRuleName: "" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ConfigApiError);
    const apiError = caught as ConfigApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidParameterValueException");
    expect((apiError.body as JsonObject).message).toBe("bad name");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ConfigClient({ fetch, maxRetries: 1 });

    await expect(client.startConfigurationRecorder({})).rejects.toBeInstanceOf(ConfigApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ConfigClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.tagResource({ ResourceArn: "arn", Tags: [] })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ConfigClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.stopConfigurationRecorder({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, operationPath("GetStoredQuery"))).toBe(
      `${BASE}/#X-Amz-Target=StarlingDoveService.GetStoredQuery`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=StarlingDoveService.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every POST operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_COUNT);
    expect(OPERATION_IDS).toHaveLength(OPERATION_COUNT);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATION_COUNT);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=StarlingDoveService.")).toBe(true);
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
    expect(findTool("PutConfigRule")).toBeDefined();
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("input schemas reject hostile payloads", () => {
    const tool = findTool("PutConfigRule");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ ConfigRule: { ConfigRuleName: "r" } }).success).toBe(true);
    expect(
      tool?.inputSchema.safeParse(JSON.parse('{"__proto__": {"polluted": true}}')).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ ConfigRule: { ConfigRuleName: "bad\r\nX-Injected: 1" } }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ nested: [{ deep: "ok\n" }] }).success).toBe(false);
    expect(tool?.inputSchema.safeParse("not-an-object").success).toBe(false);
    expect(tool?.inputSchema.safeParse([1, 2]).success).toBe(false);
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ConfigurationAggregators: [{ ConfigurationAggregatorName: "agg" }] })
    );
    const client = new ConfigClient({ fetch });

    const res = await callTool(
      "DescribeConfigurationAggregators",
      { Limit: 2, ConfigurationAggregatorNames: ["agg"] },
      client
    );

    const aggregators =
      (res as { ConfigurationAggregators?: Array<{ ConfigurationAggregatorName?: string }> })
        .ConfigurationAggregators ?? [];
    expect(aggregators[0]?.ConfigurationAggregatorName).toBe("agg");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?Limit=2#X-Amz-Target=StarlingDoveService.DescribeConfigurationAggregators`
    );
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "StarlingDoveService.DescribeConfigurationAggregators"
    );
    expect((JSON.parse(call.body ?? "{}") as JsonObject).ConfigurationAggregatorNames).toEqual([
      "agg",
    ]);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ConfigClient({ fetch });

    await expect(callTool("GetStoredQuery", { QueryName: "a\r\nb" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
