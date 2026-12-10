import { describe, expect, test } from "bun:test";
import {
  CodeStarNotificationsApiError,
  CodeStarNotificationsClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  UNTAG_RESOURCE_PATH,
  createClient,
  untagPath,
  type JsonObject,
} from "../src/client";
import { appendEntries, appendQuery, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools, resetSharedClient } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://codestar-notifications.us-east-1.amazonaws.com";
const RULE_ARN =
  "arn:aws:codestar-notifications:us-east-1:123456789012:notificationrule/abc123def456";
const TARGET_ARN = "arn:aws:sns:us-east-1:123456789012:my-topic";
const PIPELINE_ARN = "arn:aws:codepipeline:us-east-1:123456789012:my-pipeline";

describe("CodeStarNotificationsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listTargets")).toBe(`${BASE}/listTargets`);
    expect(new CodeStarNotificationsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://codestar-notifications.eu-west-1.amazonaws.com/"
    );
  });

  test("createNotificationRule POSTs the JSON body with headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: RULE_ARN }));
    const client = new CodeStarNotificationsClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createNotificationRule({
      Name: "my-rule",
      EventTypeIds: ["codepipeline-pipeline-pipeline-execution-failed"],
      Resource: PIPELINE_ARN,
      Targets: [{ TargetType: "SNS", TargetAddress: TARGET_ARN }],
      DetailType: "FULL",
      Status: "ENABLED",
    });

    expect(res.Arn).toBe(RULE_ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/createNotificationRule`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("CreateNotificationRule");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.DetailType).toBe("FULL");
    expect(sent.Resource).toBe(PIPELINE_ARN);
  });

  test("describeNotificationRule returns the parsed rule payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Arn: RULE_ARN,
        Name: "my-rule",
        Status: "ENABLED",
        DetailType: "BASIC",
        Resource: PIPELINE_ARN,
        Targets: [{ TargetAddress: TARGET_ARN, TargetType: "SNS", TargetStatus: "ACTIVE" }],
        Tags: { team: "core" },
      })
    );
    const client = new CodeStarNotificationsClient({ fetch });

    const res = await client.describeNotificationRule({ Arn: RULE_ARN });

    expect(res.Name).toBe("my-rule");
    expect(res.Targets?.[0]?.TargetStatus).toBe("ACTIVE");
    expect(res.Tags?.team).toBe("core");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/describeNotificationRule`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Arn: RULE_ARN });
  });

  test("listTargets keeps pagination params in both query string and body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Targets: [{ TargetAddress: TARGET_ARN, TargetStatus: "ACTIVE" }], NextToken: "t2" })
    );
    const client = new CodeStarNotificationsClient({ fetch });

    const res = await client.listTargets({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.Targets?.[0]?.TargetAddress).toBe(TARGET_ARN);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/listTargets");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ MaxResults: 5, NextToken: "t1" });
  });

  test("untagResource encodes the ARN path segment and repeats tagKeys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeStarNotificationsClient({ fetch });

    await client.untagResource({ resourceArn: RULE_ARN, tagKeys: ["team", "env"] });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/untagResource/${encodeURIComponent(RULE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["team", "env"]);
    expect(untagPath(RULE_ARN, [])).toBe(`/untagResource/${encodeURIComponent(RULE_ARN)}`);
  });

  test("subscribe and unsubscribe hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: RULE_ARN }));
    const client = new CodeStarNotificationsClient({ fetch });

    await client.subscribe({
      Arn: RULE_ARN,
      Target: { TargetType: "SNS", TargetAddress: TARGET_ARN },
    });
    await client.unsubscribe({ Arn: RULE_ARN, TargetAddress: TARGET_ARN });

    expect(callAt(calls, 0).url).toBe(`${BASE}/subscribe`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/unsubscribe`);
    expect(callAt(calls, 1).headers.get("X-Amz-Target")).toBe("Unsubscribe");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: { team: "core" } });
    });
    const client = new CodeStarNotificationsClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ Arn: RULE_ARN });

    expect(res.Tags?.team).toBe("core");
    expect(calls).toHaveLength(2);
  });

  test("throws CodeStarNotificationsApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new CodeStarNotificationsClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteNotificationRule({ Arn: RULE_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeStarNotificationsApiError);
    const apiError = caught as CodeStarNotificationsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeStarNotificationsClient({ fetch, maxRetries: 1 });

    await expect(client.deleteTarget({ TargetAddress: TARGET_ARN })).rejects.toBeInstanceOf(
      CodeStarNotificationsApiError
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
    const client = new CodeStarNotificationsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.updateNotificationRule({ Arn: RULE_ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeStarNotificationsClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.tagResource({ Arn: RULE_ARN, Tags: { a: "b" } })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listTargets")).toBe(`${BASE}/listTargets`);
    expect(fillPath("/untagResource/{resourceArn}", { resourceArn: "a b" })).toBe(
      "/untagResource/a%20b"
    );
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p#f", { a: "1" })).toBe("/p?a=1#f");
    expect(appendEntries("/p?x=0#f", [["a", "1"]])).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = fillPath(endpoint.path, { resourceArn: RULE_ARN });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(endpoint.path.includes("#") ? "#tagKeys" : "");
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
    }
    expect(SDK_ENDPOINTS.some((e) => e.path === UNTAG_RESOURCE_PATH)).toBe(true);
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
    expect(findTool("DeleteNotificationRule")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DeleteNotificationRule")?.inputSchema.safeParse({ Arn: RULE_ARN }).success
    ).toBe(true);
    expect(
      findTool("DeleteNotificationRule")?.inputSchema.safeParse({ Arn: "not-an-arn" }).success
    ).toBe(false);
    expect(findTool("ListTargets")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(findTool("TagResource")?.inputSchema.safeParse({ Arn: RULE_ARN, Tags: {} }).success).toBe(
      true
    );
    expect(findTool("CreateNotificationRule")?.inputSchema.safeParse({ Name: "demo" }).success).toBe(
      false
    );
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: RULE_ARN }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        EventTypes: [
          {
            EventTypeId: "codepipeline-pipeline-pipeline-execution-failed",
            ServiceName: "CodePipeline",
            ResourceType: "Pipeline",
          },
        ],
      })
    );
    const client = new CodeStarNotificationsClient({ fetch });

    const res = await callTool("ListEventTypes", { MaxResults: 10 }, client);

    const eventTypes = (res as { EventTypes?: Array<{ ServiceName?: string }> }).EventTypes;
    expect(eventTypes?.[0]?.ServiceName).toBe("CodePipeline");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/listEventTypes");
    expect(url.searchParams.get("MaxResults")).toBe("10");
    expect(call.method).toBe("POST");
  });

  test("UntagResource handler dispatches the encoded ARN and tag keys", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeStarNotificationsClient({ fetch });

    await callTool("UntagResource", { resourceArn: RULE_ARN, tagKeys: ["team"] }, client);

    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe(`/untagResource/${encodeURIComponent(RULE_ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["team"]);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeStarNotificationsClient({ fetch });

    await expect(callTool("UpdateNotificationRule", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("shared client is created lazily from the global fetch", async () => {
    resetSharedClient();
    const { fetch, calls } = mockFetch(() => json({ Targets: [] }));
    const original = globalThis.fetch;
    globalThis.fetch = fetch as typeof globalThis.fetch;
    try {
      await callTool("ListTargets", {});
      expect(calls).toHaveLength(1);
      expect(new URL(callAt(calls, 0).url).pathname).toBe("/listTargets");
    } finally {
      globalThis.fetch = original;
      resetSharedClient();
    }
  });
});
