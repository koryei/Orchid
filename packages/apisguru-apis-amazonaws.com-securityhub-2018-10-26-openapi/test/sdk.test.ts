import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SecurityHubApiError,
  SecurityHubClient,
  appendQuery,
  createClient,
  expandPath,
  findEndpoint,
  resolveSameOrigin,
  type JsonObject,
} from "../src/client";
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

const BASE = "https://securityhub.us-east-1.amazonaws.com";
const HUB_ARN = "arn:aws:securityhub:us-east-1:123456789012:hub/default";
const INSIGHT_ARN = "arn:aws:securityhub:us-east-1:123456789012:insight/123456789012/custom/abc";
const CONTROL_ARN = "arn:aws:securityhub:us-east-1:123456789012:control/cis/1.1";
const SPEC_OPERATION_COUNT = 67;

describe("SecurityHubClient", () => {
  test("defaults to the regional base URL and resolves paths same-origin", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/findings")).toBe(`${BASE}/findings`);
    expect(resolveSameOrigin(BASE, "/members")).toBe(`${BASE}/members`);
  });

  test("describeHub sends the HubArn query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ HubArn: HUB_ARN, SubscribedAt: "2019-11-19" }));
    const client = new SecurityHubClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeHub({ HubArn: HUB_ARN });

    expect(res.HubArn).toBe(HUB_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/accounts?HubArn=${encodeURIComponent(HUB_ARN)}`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("getFindings posts the filter body and pagination query", async () => {
    const { fetch, calls } = mockFetch(() => json({ Findings: [{ Id: "f-1" }], NextToken: "n2" }));
    const client = new SecurityHubClient({ fetch });

    const res = await client.getFindings(
      { Filters: { SeverityLabel: [{ Value: "HIGH", Comparison: "EQUALS" }] } },
      { MaxResults: 10 }
    );

    expect((res.Findings as JsonObject[])[0]?.Id).toBe("f-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/findings?MaxResults=10`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      Filters: { SeverityLabel: [{ Value: "HIGH", Comparison: "EQUALS" }] },
    });
  });

  test("deleteInsight expands the InsightArn path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ InsightArn: INSIGHT_ARN }));
    const client = new SecurityHubClient({ fetch });

    const res = await client.deleteInsight(INSIGHT_ARN);

    expect(res.InsightArn).toBe(INSIGHT_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/insights/${INSIGHT_ARN}`);
  });

  test("untagResource repeats the tagKeys query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SecurityHubClient({ fetch });

    const res = await client.untagResource(HUB_ARN, ["a", "b"]);

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/tags/${HUB_ARN}?tagKeys=a&tagKeys=b#tagKeys`);
    expect(call.body).toBeUndefined();
  });

  test("tagResource posts the tag map to the ARN path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });

    await client.tagResource(HUB_ARN, { Tags: { env: "prod" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${HUB_ARN}`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ Tags: { env: "prod" } });
  });

  test("disableSecurityHub issues a DELETE with no request body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new SecurityHubClient({ fetch });

    await client.disableSecurityHub();

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/accounts`);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("Content-Type")).toBeNull();
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Members: [] });
    });
    const client = new SecurityHubClient({ fetch, maxRetries: 2 });

    const res = await client.listMembers();

    expect(res.Members).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws SecurityHubApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new SecurityHubClient({ fetch });

    let caught: unknown;
    try {
      await client.getMembers({ AccountIds: ["123456789012"] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SecurityHubApiError);
    expect((caught as SecurityHubApiError).status).toBe(400);
    expect(((caught as SecurityHubApiError).body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SecurityHubClient({ fetch, maxRetries: 1 });

    await expect(client.listInvitations()).rejects.toBeInstanceOf(SecurityHubApiError);
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SecurityHubClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listAutomationRules()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("every declared endpoint path stays on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const expanded = endpoint.path.replace(/\{[A-Za-z0-9_]+\}/g, "X1");
      const url = new URL(client.buildUrl(expanded));
      expect(url.origin).toBe(BASE);
    }
  });

  test("call rejects unknown operations and missing path parameters", () => {
    const client = createClient();
    expect(() => client.call("NotAnOperation")).toThrow(/unknown operation/);
    expect(() => client.call("DeleteInsight", {})).toThrow(/missing path parameter/);
  });

  test("appendQuery and expandPath handle edge cases", () => {
    expect(appendQuery("/a", {})).toBe("/a");
    expect(appendQuery("/a", { b: undefined })).toBe("/a");
    expect(appendQuery("/a#H", { b: "1" })).toBe("/a?b=1#H");
    expect(appendQuery("/a?x=0#H", { b: "1" })).toBe("/a?x=0&b=1#H");
    expect(appendQuery("/a", { list: ["1", "2"] })).toBe("/a?list=1&list=2");
    expect(expandPath("/d/{Id}/c", { Id: "a b" })).toBe("/d/a%20b/c");
    expect(expandPath("/t/{Arn}", { Arn: "arn:aws:x" }, ":")).toBe("/t/arn:aws:x");
    expect(() => expandPath("/d/{Id}", {})).toThrow(/missing path parameter/);
    expect(() => expandPath("/d/{Id}", { Id: "../../etc/passwd" })).toThrow(/unsafe path parameter/);
    expect(() => expandPath("/d/{Id}", { Id: "a\\b" })).toThrow(/unsafe path parameter/);
    expect(() => expandPath("/d/{Id}", { Id: "a\r\nHost: evil" })).toThrow(/unsafe path parameter/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares one unique operation per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(SPEC_OPERATION_COUNT);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SPEC_OPERATION_COUNT);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(findEndpoint(endpoint.operationId)).toEqual(endpoint);
    }
    expect(findEndpoint("Nope")).toBeUndefined();
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);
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
    expect(findTool("GetMembers")?.inputSchema.safeParse({ body: {} }).success).toBe(false);
    expect(
      findTool("GetMembers")?.inputSchema.safeParse({ body: { AccountIds: ["123456789012"] } }).success
    ).toBe(true);
    expect(
      findTool("GetMembers")?.inputSchema.safeParse({ body: { AccountIds: ["nope"] } }).success
    ).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ ResourceArn: "" }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ ResourceArn: HUB_ARN, tagKeys: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Standards: [{ Name: "CIS" }] }));
    const client = new SecurityHubClient({ fetch });

    const res = await callTool("DescribeStandards", { MaxResults: 1 }, client);

    const standards = (res as JsonObject).Standards as JsonObject[];
    expect(standards[0]?.Name).toBe("CIS");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/standards?MaxResults=1`);
    expect(call.method).toBe("GET");
  });

  test("handler passes path parameters and body through", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });

    await callTool(
      "UpdateStandardsControl",
      { StandardsControlArn: CONTROL_ARN, body: { ControlStatus: "DISABLED", DisabledReason: "noisy" } },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/standards/control/${CONTROL_ARN}`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      ControlStatus: "DISABLED",
      DisabledReason: "noisy",
    });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityHubClient({ fetch });

    await expect(callTool("GetMembers", { body: {} }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
