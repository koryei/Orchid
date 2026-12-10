import { describe, expect, test } from "bun:test";
import {
  CodeGuruProfilerApiError,
  CodeGuruProfilerClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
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

function pathOf(url: string): string {
  return new URL(url).pathname;
}

function searchOf(url: string): string {
  return new URL(url).search;
}

const BASE = "https://codeguru-profiler.us-east-1.amazonaws.com";
const GROUP = "my-profiling-group";
const RESOURCE_ARN = "arn:aws:codeguru-profiler:us-east-1:123456789012:profilingGroup:my-group";
const CHANNEL_ID = "11111111-2222-3333-4444-555555555555";
const REVISION_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

describe("URL helpers", () => {
  test("resolveSameOrigin locks every URL to the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/profilingGroups")).toBe(`${BASE}/profilingGroups`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("encodePathParam rejects traversal, separators and CRLF", () => {
    expect(encodePathParam("my-group")).toBe("my-group");
    expect(encodePathParam("a b")).toBe("a%20b");
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a/b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nX-Injected: 1")).toThrow(/CRLF/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("fillPath expands placeholders and demands every parameter", () => {
    expect(fillPath("/profilingGroups/{profilingGroupName}", { profilingGroupName: "g1" })).toBe(
      "/profilingGroups/g1"
    );
    expect(() => fillPath("/profilingGroups/{profilingGroupName}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("appendQuery drops empty values, repeats arrays and keeps fragments", () => {
    expect(appendQuery("/profilingGroups", {})).toBe("/profilingGroups");
    expect(appendQuery("/profilingGroups", { maxResults: undefined, nextToken: "" })).toBe(
      "/profilingGroups"
    );
    expect(appendQuery("/tags/{a}", { tagKeys: ["Stage", "Team"] })).toBe(
      "/tags/{a}?tagKeys=Stage&tagKeys=Team"
    );
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("CodeGuruProfilerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/profilingGroups")).toBe(`${BASE}/profilingGroups`);
    expect(new CodeGuruProfilerClient({ region: "eu-west-1" }).buildUrl("/profilingGroups")).toBe(
      "https://codeguru-profiler.eu-west-1.amazonaws.com/profilingGroups"
    );
  });

  test("addNotificationChannels POSTs channels to the notification configuration path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ notificationConfiguration: { channels: [] } })
    );
    const client = new CodeGuruProfilerClient({ fetch, headers: { "X-Custom": "1" } });

    const res = await client.addNotificationChannels(GROUP, {
      channels: [
        {
          eventPublishers: ["AnomalyDetection"],
          uri: "arn:aws:sns:us-east-1:123456789012:topic",
        },
      ],
    });

    expect(res.notificationConfiguration).toEqual({ channels: [] });
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(pathOf(call.url)).toBe(`/profilingGroups/${GROUP}/notificationConfiguration`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Custom")).toBe("1");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.channels as unknown[]).length).toBe(1);
  });

  test("createProfilingGroup sends clientToken as query and drops the spec fragment", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ profilingGroup: { name: GROUP } }, 201)
    );
    const client = new CodeGuruProfilerClient({ fetch });

    const res = await client.createProfilingGroup("token-1", {
      profilingGroupName: GROUP,
      computePlatform: "AWSLambda",
      tags: { Stage: "prod" },
    });

    expect(res.profilingGroup.name).toBe(GROUP);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(pathOf(call.url)).toBe("/profilingGroups");
    expect(call.url).not.toContain("#");
    expect(searchOf(call.url)).toBe("?clientToken=token-1");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.profilingGroupName).toBe(GROUP);
    expect(sent.computePlatform).toBe("AWSLambda");
  });

  test("describeProfilingGroup interpolates and escapes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ profilingGroup: { name: GROUP } }));
    const client = new CodeGuruProfilerClient({ fetch });

    const res = await client.describeProfilingGroup(GROUP);

    expect(res.profilingGroup.name).toBe(GROUP);
    expect(pathOf(callAt(calls, 0).url)).toBe(`/profilingGroups/${GROUP}`);
    expect(() => client.describeProfilingGroup("../../admin")).toThrow(/Unsafe path parameter/);
  });

  test("delete and update share the profiling group path with DELETE and PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ profilingGroup: { name: GROUP } }));
    const client = new CodeGuruProfilerClient({ fetch });

    await client.deleteProfilingGroup(GROUP);
    await client.updateProfilingGroup(GROUP, { agentOrchestrationConfig: { profilingEnabled: true } });

    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 1).method).toBe("PUT");
    expect(pathOf(callAt(calls, 0).url)).toBe(`/profilingGroups/${GROUP}`);
    expect(pathOf(callAt(calls, 1).url)).toBe(`/profilingGroups/${GROUP}`);
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({
      agentOrchestrationConfig: { profilingEnabled: true },
    });
  });

  test("getProfile forwards the Accept header override and query window", async () => {
    const { fetch, calls } = mockFetch(() => json({ profile: "base64data" }));
    const client = new CodeGuruProfilerClient({ fetch });

    const res = await client.getProfile(GROUP, {
      accept: "application/x-amzn-ion",
      period: "PT1H",
      maxDepth: 100,
    });

    expect(res.profile).toBe("base64data");
    const call = callAt(calls, 0);
    expect(call.headers.get("Accept")).toBe("application/x-amzn-ion");
    expect(pathOf(call.url)).toBe(`/profilingGroups/${GROUP}/profile`);
    expect(searchOf(call.url)).toBe("?maxDepth=100&period=PT1H");
  });

  test("getRecommendations requires start and end time query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ recommendations: [], anomalies: [] }));
    const client = new CodeGuruProfilerClient({ fetch });

    await client.getRecommendations(GROUP, {
      startTime: "2020-06-01T13:15:02.001Z",
      endTime: "2020-06-02T13:15:02.001Z",
      locale: "en-US",
    });

    const call = callAt(calls, 0);
    expect(pathOf(call.url)).toBe(`/internal/profilingGroups/${GROUP}/recommendations`);
    expect(call.url).not.toContain("#");
    expect(searchOf(call.url)).toBe(
      "?endTime=2020-06-02T13%3A15%3A02.001Z&locale=en-US&startTime=2020-06-01T13%3A15%3A02.001Z"
    );
  });

  test("listProfileTimes serialises period, order and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ profileTimes: [] }));
    const client = new CodeGuruProfilerClient({ fetch });

    await client.listProfileTimes(GROUP, {
      startTime: "2020-06-01T00:00:00.000Z",
      endTime: "2020-06-02T00:00:00.000Z",
      period: "PT5M",
      orderBy: "TimestampAscending",
      maxResults: 5,
    });

    expect(pathOf(callAt(calls, 0).url)).toBe(`/profilingGroups/${GROUP}/profileTimes`);
    expect(searchOf(callAt(calls, 0).url)).toBe(
      "?endTime=2020-06-02T00%3A00%3A00.000Z&maxResults=5&orderBy=TimestampAscending&period=PT5M&startTime=2020-06-01T00%3A00%3A00.000Z"
    );
  });

  test("listProfilingGroups passes boolean filters through the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ profilingGroupNames: [GROUP] }));
    const client = new CodeGuruProfilerClient({ fetch });

    const res = await client.listProfilingGroups({ includeDescription: true, maxResults: 1 });

    expect(res.profilingGroupNames).toEqual([GROUP]);
    expect(searchOf(callAt(calls, 0).url)).toBe("?includeDescription=true&maxResults=1");
  });

  test("tag lifecycle: list, tag and untag a resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { Stage: "prod" } }));
    const client = new CodeGuruProfilerClient({ fetch });

    await client.listTagsForResource(RESOURCE_ARN);
    await client.tagResource(RESOURCE_ARN, { tags: { Stage: "prod" } });
    await client.untagResource(RESOURCE_ARN, ["Stage", "Team"]);

    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 1).method).toBe("POST");
    expect(callAt(calls, 2).method).toBe("DELETE");
    expect(pathOf(callAt(calls, 0).url)).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(pathOf(callAt(calls, 1).url)).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
    expect(callAt(calls, 2).url).not.toContain("#");
    expect(searchOf(callAt(calls, 2).url)).toBe("?tagKeys=Stage&tagKeys=Team");
  });

  test("putPermission and removePermission share a path with PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ policy: "{}", revisionId: REVISION_ID })
    );
    const client = new CodeGuruProfilerClient({ fetch });

    await client.putPermission(GROUP, "agentPermissions", { principals: [RESOURCE_ARN] });
    await client.removePermission(GROUP, "agentPermissions", { revisionId: REVISION_ID });

    expect(callAt(calls, 0).method).toBe("PUT");
    expect(callAt(calls, 1).method).toBe("DELETE");
    expect(pathOf(callAt(calls, 0).url)).toBe(`/profilingGroups/${GROUP}/policy/agentPermissions`);
    expect(pathOf(callAt(calls, 1).url)).toBe(`/profilingGroups/${GROUP}/policy/agentPermissions`);
    expect(searchOf(callAt(calls, 1).url)).toBe(`?revisionId=${REVISION_ID}`);
  });

  test("removeNotificationChannel targets the channel id path", async () => {
    const { fetch, calls } = mockFetch(() => json({ notificationConfiguration: {} }));
    const client = new CodeGuruProfilerClient({ fetch });

    await client.removeNotificationChannel(GROUP, CHANNEL_ID);

    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(pathOf(callAt(calls, 0).url)).toBe(
      `/profilingGroups/${GROUP}/notificationConfiguration/${CHANNEL_ID}`
    );
  });

  test("submitFeedback POSTs the feedback body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new CodeGuruProfilerClient({ fetch });

    await client.submitFeedback(GROUP, CHANNEL_ID, { type: "Positive", comment: "useful" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(pathOf(call.url)).toBe(
      `/internal/profilingGroups/${GROUP}/anomalies/${CHANNEL_ID}/feedback`
    );
    expect(JSON.parse(call.body ?? "{}")).toEqual({ type: "Positive", comment: "useful" });
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ profilingGroup: { name: GROUP } });
    });
    const client = new CodeGuruProfilerClient({ fetch, maxRetries: 2, baseDelayMs: 1 });

    const res = await client.describeProfilingGroup(GROUP);

    expect(res.profilingGroup.name).toBe(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeGuruProfilerClient({ fetch, maxRetries: 1, baseDelayMs: 1 });

    await expect(client.listProfilingGroups()).rejects.toBeInstanceOf(CodeGuruProfilerApiError);
    expect(calls).toHaveLength(2);
  });

  test("throws CodeGuruProfilerApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new CodeGuruProfilerClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteProfilingGroup(GROUP);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeGuruProfilerApiError);
    const apiError = caught as CodeGuruProfilerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeGuruProfilerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getPolicy(GROUP)).rejects.toThrow();
  });

  test("attaches an Authorization header from getAuthHeader", async () => {
    const { fetch, calls } = mockFetch(() => json({ profilingGroupNames: [] }));
    const client = new CodeGuruProfilerClient({
      fetch,
      getAuthHeader: async () => "AWS4-HMAC-SHA256 Credential=abc",
    });

    await client.listProfilingGroups();

    expect(callAt(calls, 0).headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=abc");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares all 23 operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(23);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "AddNotificationChannels",
      "GetNotificationConfiguration",
      "BatchGetFrameMetricData",
      "ConfigureAgent",
      "CreateProfilingGroup",
      "DeleteProfilingGroup",
      "DescribeProfilingGroup",
      "UpdateProfilingGroup",
      "GetFindingsReportAccountSummary",
      "GetPolicy",
      "GetProfile",
      "GetRecommendations",
      "ListFindingsReports",
      "ListProfileTimes",
      "ListProfilingGroups",
      "ListTagsForResource",
      "TagResource",
      "PostAgentProfile",
      "PutPermission",
      "RemoveNotificationChannel",
      "RemovePermission",
      "SubmitFeedback",
      "UntagResource",
    ]);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        params[match[1] ?? ""] = "abc-123";
      }
      const url = new URL(client.buildUrl(endpoint.path, params));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe("");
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

  test("input schemas accept valid payloads and reject invalid ones", () => {
    expect(
      findTool("DescribeProfilingGroup")?.inputSchema.safeParse({ profilingGroupName: GROUP })
        .success
    ).toBe(true);
    expect(
      findTool("DescribeProfilingGroup")?.inputSchema.safeParse({ profilingGroupName: "bad name!" })
        .success
    ).toBe(false);
    expect(findTool("ListProfileTimes")?.inputSchema.safeParse({ profilingGroupName: GROUP }).success)
      .toBe(false);
    expect(
      findTool("ListProfileTimes")?.inputSchema.safeParse({
        profilingGroupName: GROUP,
        startTime: "2020-06-01T00:00:00.000Z",
        endTime: "2020-06-02T00:00:00.000Z",
        period: "PT5M",
        maxResults: 5000,
      }).success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ resourceArn: RESOURCE_ARN, tags: {} }).success
    ).toBe(false);
    expect(
      findTool("RemoveNotificationChannel")?.inputSchema.safeParse({
        profilingGroupName: GROUP,
        channelId: "not-a-uuid",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ profilingGroup: { name: GROUP, computePlatform: "Default" } })
    );
    const client = new CodeGuruProfilerClient({ fetch });

    const res = await callTool("DescribeProfilingGroup", { profilingGroupName: GROUP }, client);

    const described = (res as { profilingGroup?: { computePlatform?: string } }).profilingGroup;
    expect(described?.computePlatform).toBe("Default");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(pathOf(call.url)).toBe(`/profilingGroups/${GROUP}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeGuruProfilerClient({ fetch });

    await expect(callTool("DescribeProfilingGroup", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
