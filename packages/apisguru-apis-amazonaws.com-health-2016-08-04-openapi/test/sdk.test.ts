import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  HealthApiError,
  HealthClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://health.us-east-1.amazonaws.com";
const EVENT_ARN =
  "arn:aws:health:us-east-1::event/EC2/EC2_INSTANCE_RETIREMENT_SCHEDULED/EC2_INSTANCE_RETIREMENT_SCHEDULED_ABC123-DEF456";

describe("HealthClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=AWSHealth_20160804.DescribeEvents")).toBe(
      `${BASE}/#X-Amz-Target=AWSHealth_20160804.DescribeEvents`
    );
    expect(new HealthClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://health.eu-west-1.amazonaws.com/"
    );
  });

  test("describeEvents POSTs JSON with the X-Amz-Target header and returns parsed events", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ events: [{ arn: EVENT_ARN, service: "EC2", statusCode: "open" }], nextToken: "n2" })
    );
    const client = new HealthClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeEvents({ maxResults: 20, locale: "en" });

    expect(res.events?.[0]?.service).toBe("EC2");
    expect(res.nextToken).toBe("n2");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSHealth_20160804.DescribeEvents`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSHealth_20160804.DescribeEvents");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.maxResults).toBe(20);
    expect(sent.locale).toBe("en");
  });

  test("describeAffectedEntities forwards the filter payload and keeps query params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ entities: [{ entityValue: "i-34ab692e", statusCode: "IMPAIRED" }] })
    );
    const client = new HealthClient({ fetch });

    const res = await client.describeAffectedEntities(
      { filter: { eventArns: [EVENT_ARN] }, maxResults: 10 },
      { query: { maxResults: 10, nextToken: "tok1" } }
    );

    expect(res.entities?.[0]?.entityValue).toBe("i-34ab692e");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=10&nextToken=tok1#X-Amz-Target=AWSHealth_20160804.DescribeAffectedEntities`
    );
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.filter as JsonObject).eventArns).toEqual([EVENT_ARN]);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/list", { a: undefined })).toBe("/list");
    expect(appendQuery("/list", { a: "1" })).toBe("/list?a=1");
    expect(appendQuery("/#X-Amz-Target=AWSHealth_20160804.DescribeEvents", { a: "1" })).toBe(
      "/?a=1#X-Amz-Target=AWSHealth_20160804.DescribeEvents"
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ entityAggregates: [{ eventArn: EVENT_ARN, count: 3 }] });
    });
    const client = new HealthClient({ fetch, maxRetries: 2 });

    const res = await client.describeEntityAggregates({ eventArns: [EVENT_ARN] });

    expect(res.entityAggregates?.[0]?.count).toBe(3);
    expect(calls).toHaveLength(2);
  });

  test("throws HealthApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "SubscriptionRequiredException", message: "support plan required" }, 403)
    );
    const client = new HealthClient({ fetch });

    let caught: unknown;
    try {
      await client.describeHealthServiceStatusForOrganization();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(HealthApiError);
    const apiError = caught as HealthApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("support plan required");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new HealthClient({ fetch, maxRetries: 1 });

    await expect(client.describeEventTypes()).rejects.toBeInstanceOf(HealthApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new HealthClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeEvents()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new HealthClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeEventDetails({ eventArns: [EVENT_ARN] })).rejects.toThrow();
  });

  test("signs requests with SigV4 when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ events: [] }));
    const client = new HealthClient({
      fetch,
      credentials: {
        accessKeyId: "AKIDEXAMPLE",
        secretAccessKey: "secret",
        sessionToken: "token",
      },
      now: () => new Date("2016-08-04T12:00:00.000Z"),
    });

    await client.describeEvents({});

    const call = callAt(calls, 0);
    const authorization = call.headers.get("Authorization") ?? "";
    expect(
      authorization.startsWith(
        "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20160804/us-east-1/health/aws4_request"
      )
    ).toBe(true);
    expect(authorization).toContain("SignedHeaders=");
    expect(authorization).toMatch(/Signature=[0-9a-f]{64}$/);
    expect(call.headers.get("X-Amz-Date")).toBe("20160804T120000Z");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("token");
    expect(call.headers.get("X-Amz-Content-Sha256")).toMatch(/^[0-9a-f]{64}$/);
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/https://evil.example.com")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AWSHealth_20160804.DescribeEvents")).toBe(
      `${BASE}/#X-Amz-Target=AWSHealth_20160804.DescribeEvents`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(endpoint.path.slice(1));
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 13 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(13);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.path).toContain("AWSHealth_20160804.");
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
    expect(
      findTool("DescribeAffectedAccountsForOrganization")?.inputSchema.safeParse({}).success
    ).toBe(false);
    expect(
      findTool("DescribeAffectedAccountsForOrganization")?.inputSchema.safeParse({
        eventArn: EVENT_ARN,
        maxResults: 20,
      }).success
    ).toBe(true);
    expect(findTool("DescribeEvents")?.inputSchema.safeParse({ maxResults: 5 }).success).toBe(false);
    expect(findTool("DescribeEvents")?.inputSchema.safeParse({ maxResults: 50 }).success).toBe(true);
    expect(findTool("DescribeEventDetails")?.inputSchema.safeParse({ eventArns: [] }).success).toBe(
      false
    );
    expect(
      findTool("DescribeAffectedEntities")?.inputSchema.safeParse({ filter: { eventArns: [] } })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        eventTypes: [{ service: "EC2", code: "AWS_EC2_SYSTEM_MAINTENANCE_EVENT", category: "issue" }],
      })
    );
    const client = new HealthClient({ fetch });

    const res = await callTool("DescribeEventTypes", { filter: { services: ["EC2"] } }, client);

    const types = (res as { eventTypes?: Array<{ code?: string }> }).eventTypes;
    expect(types?.[0]?.code).toBe("AWS_EC2_SYSTEM_MAINTENANCE_EVENT");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSHealth_20160804.DescribeEventTypes`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSHealth_20160804.DescribeEventTypes");
  });

  test("handler for the no-parameter operation sends an empty JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ healthServiceAccessStatusForOrganization: "ENABLED" })
    );
    const client = new HealthClient({ fetch });

    const res = await callTool("DescribeHealthServiceStatusForOrganization", {}, client);

    expect(
      (res as { healthServiceAccessStatusForOrganization?: string })
        .healthServiceAccessStatusForOrganization
    ).toBe("ENABLED");
    const call = callAt(calls, 0);
    expect(call.body).toBe("{}");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new HealthClient({ fetch });

    await expect(callTool("DescribeEventAggregates", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
