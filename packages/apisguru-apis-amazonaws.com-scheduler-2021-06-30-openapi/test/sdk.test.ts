import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SchedulerApiError,
  SchedulerClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://scheduler.us-east-1.amazonaws.com";
const GROUP_ARN = "arn:aws:scheduler:us-east-1:123456789012:schedule-group/default";
const SCHEDULE_ARN = "arn:aws:scheduler:us-east-1:123456789012:schedule/default/my-schedule";

const scheduleBody = {
  FlexibleTimeWindow: { Mode: "OFF" as const },
  ScheduleExpression: "rate(5 minutes)",
  Target: {
    Arn: "arn:aws:lambda:us-east-1:123456789012:function:worker",
    RoleArn: "arn:aws:iam::123456789012:role/scheduler-role",
  },
};

describe("SchedulerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/schedules")).toBe(`${BASE}/schedules`);
    expect(new SchedulerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://scheduler.eu-west-1.amazonaws.com/"
    );
  });

  test("createSchedule POSTs JSON and returns the schedule ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScheduleArn: SCHEDULE_ARN }));
    const client = new SchedulerClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createSchedule("my-schedule", scheduleBody);

    expect(res.ScheduleArn).toBe(SCHEDULE_ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/schedules/my-schedule`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ScheduleExpression).toBe("rate(5 minutes)");
  });

  test("getSchedule interpolates the name and appends the groupName query", async () => {
    const { fetch, calls } = mockFetch(() => json({ Name: "my-schedule", State: "ENABLED" }));
    const client = new SchedulerClient({ fetch });

    const res = await client.getSchedule("my-schedule", { groupName: "default" });

    expect(res.State).toBe("ENABLED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/schedules/my-schedule?groupName=default`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
  });

  test("deleteSchedule sends DELETE with the client token in the query", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SchedulerClient({ fetch });

    const res = await client.deleteSchedule("my-schedule", { clientToken: "tok-1" });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/schedules/my-schedule?clientToken=tok-1`);
  });

  test("updateSchedule PUTs the full schedule body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScheduleArn: SCHEDULE_ARN }));
    const client = new SchedulerClient({ fetch });

    await client.updateSchedule("my-schedule", { ...scheduleBody, State: "DISABLED" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/schedules/my-schedule`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).State).toBe("DISABLED");
  });

  test("schedule group endpoints hit the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ Arn: GROUP_ARN, Name: "default" }));
    const client = new SchedulerClient({ fetch });

    await client.createScheduleGroup("default", { Tags: [{ Key: "env", Value: "prod" }] });
    await client.getScheduleGroup("default");
    await client.deleteScheduleGroup("default", { clientToken: "tok-2" });

    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 0).url).toBe(`${BASE}/schedule-groups/default`);
    expect(callAt(calls, 1).method).toBe("GET");
    expect(callAt(calls, 1).url).toBe(`${BASE}/schedule-groups/default`);
    expect(callAt(calls, 2).method).toBe("DELETE");
    expect(callAt(calls, 2).url).toBe(`${BASE}/schedule-groups/default?clientToken=tok-2`);
  });

  test("listScheduleGroups and listSchedules keep pagination in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScheduleGroups: [], Schedules: [] }));
    const client = new SchedulerClient({ fetch });

    await client.listScheduleGroups({ MaxResults: 5, NamePrefix: "def", NextToken: "t1" });
    await client.listSchedules({ ScheduleGroup: "default", MaxResults: 10, State: "ENABLED" });

    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/schedule-groups?MaxResults=5&NamePrefix=def&NextToken=t1`
    );
    expect(callAt(calls, 1).url).toBe(
      `${BASE}/schedules?ScheduleGroup=default&MaxResults=10&State=ENABLED`
    );
  });

  test("tag endpoints hit /tags/{ResourceArn}", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "env", Value: "prod" }] }));
    const client = new SchedulerClient({ fetch });

    const listed = await client.listTagsForResource(GROUP_ARN);
    await client.tagResource(GROUP_ARN, { Tags: [{ Key: "env", Value: "prod" }] });

    expect(listed.Tags?.[0]?.Key).toBe("env");
    expect(callAt(calls, 0).method).toBe("GET");
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags/${encodeURIComponent(GROUP_ARN)}`);
    expect(callAt(calls, 1).method).toBe("POST");
    expect(callAt(calls, 1).url).toBe(`${BASE}/tags/${encodeURIComponent(GROUP_ARN)}`);
  });

  test("untagResource repeats TagKeys query params and strips the fragment", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SchedulerClient({ fetch });

    await client.untagResource(GROUP_ARN, ["env", "owner"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/${encodeURIComponent(GROUP_ARN)}?TagKeys=env&TagKeys=owner`
    );
    expect(call.url.includes("#")).toBe(false);
  });

  test("appendQuery handles arrays, fragments and empty params", () => {
    expect(appendQuery("/schedules", { a: undefined })).toBe("/schedules");
    expect(appendQuery("/schedules", { a: "1" })).toBe("/schedules?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { k: ["a", "b"] })).toBe("/p?k=a&k=b");
  });

  test("fillPath encodes values and rejects missing params", () => {
    expect(fillPath("/schedules/{Name}", { Name: "a b" })).toBe("/schedules/a%20b");
    expect(() => fillPath("/schedules/{Name}", {})).toThrow(/Missing path parameter/);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Name: "my-schedule", State: "ENABLED" });
    });
    const client = new SchedulerClient({ fetch, maxRetries: 2 });

    const res = await client.getSchedule("my-schedule");

    expect(res.State).toBe("ENABLED");
    expect(calls).toHaveLength(2);
  });

  test("throws SchedulerApiError with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 404)
    );
    const client = new SchedulerClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteSchedule("my-schedule");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SchedulerApiError);
    const apiError = caught as SchedulerApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SchedulerClient({ fetch, maxRetries: 1 });

    await expect(client.listSchedules()).rejects.toBeInstanceOf(SchedulerApiError);
    expect(calls).toHaveLength(2);
  });

  test("returns raw text for a malformed JSON success body", async () => {
    const { fetch } = mockFetch(() => new Response("{not json", { status: 200 }));
    const client = new SchedulerClient({ fetch });

    const res = await client.getSchedule("my-schedule");

    expect(res as unknown as string).toBe("{not json");
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new SchedulerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getSchedule("my-schedule")).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 10);
        })
    );
    const client = new SchedulerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.createSchedule("my-schedule", scheduleBody)).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/schedules")).toBe(`${BASE}/schedules`);
  });

  test("path traversal in a path parameter stays on the service origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SchedulerClient({ fetch });

    await client.getSchedule("../../admin");

    const call = callAt(calls, 0);
    expect(new URL(call.url).origin).toBe(BASE);
    expect(call.url).toBe(`${BASE}/schedules/..%2F..%2Fadmin`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    const pathnames = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      const withoutFragment = endpoint.path.split("#")[0] ?? endpoint.path;
      const filled = fillPath(withoutFragment, {
        Name: "my-schedule",
        ResourceArn: GROUP_ARN,
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.length).toBeGreaterThan(1);
      pathnames.add(`${endpoint.method} ${url.pathname}`);
    }
    expect(pathnames.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 12 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(12);
    expect(keys.has("DELETE /tags/{ResourceArn}#TagKeys")).toBe(true);
    expect(keys.has("PUT /schedules/{Name}")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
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
    expect(findTool("GetSchedule")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetSchedule")?.inputSchema.safeParse({ Name: "bad name!" }).success).toBe(
      false
    );
    expect(findTool("GetSchedule")?.inputSchema.safeParse({ Name: "my-schedule" }).success).toBe(
      true
    );
    expect(findTool("ListSchedules")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("ListSchedules")?.inputSchema.safeParse({ MaxResults: 5 }).success).toBe(true);
    expect(findTool("CreateSchedule")?.inputSchema.safeParse({ Name: "my-schedule" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Name: "my-schedule", State: "ENABLED" }));
    const client = new SchedulerClient({ fetch });

    const res = await callTool("GetSchedule", { Name: "my-schedule" }, client);

    expect((res as { State?: string }).State).toBe("ENABLED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/schedules/my-schedule`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SchedulerClient({ fetch });

    await expect(callTool("GetSchedule", { Name: "bad name!" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
