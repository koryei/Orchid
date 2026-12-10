import { describe, expect, test } from "bun:test";
import {
  AutoScalingPlansApiError,
  AutoScalingPlansClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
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

const BASE = "https://autoscaling-plans.us-east-1.amazonaws.com";

const TARGET_PATH = (operationId: string): string =>
  `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

const INSTRUCTION = {
  ServiceNamespace: "autoscaling" as const,
  ResourceId: "autoScalingGroup/my-asg",
  ScalableDimension: "autoscaling:autoScalingGroup:DesiredCapacity" as const,
  MinCapacity: 1,
  MaxCapacity: 10,
  TargetTrackingConfigurations: [{ TargetValue: 70 }],
};

describe("AutoScalingPlansClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new AutoScalingPlansClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://autoscaling-plans.eu-west-1.amazonaws.com/"
    );
  });

  test("createScalingPlan POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScalingPlanVersion: 1 }));
    const client = new AutoScalingPlansClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createScalingPlan({
      ScalingPlanName: "plan-a",
      ApplicationSource: { TagFilters: [{ Key: "env", Values: ["prod"] }] },
      ScalingInstructions: [INSTRUCTION],
    });

    expect(res.ScalingPlanVersion).toBe(1);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET_PATH("CreateScalingPlan")}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(
      `${TARGET_PREFIX}.CreateScalingPlan`
    );
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ScalingPlanName).toBe("plan-a");
  });

  test("describeScalingPlans forwards pagination and returns scaling plans", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        ScalingPlans: [
          {
            ScalingPlanName: "plan-a",
            ScalingPlanVersion: 1,
            ApplicationSource: {},
            ScalingInstructions: [],
            StatusCode: "Active",
          },
        ],
        NextToken: "t2",
      })
    );
    const client = new AutoScalingPlansClient({ fetch });

    const res = await client.describeScalingPlans({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.ScalingPlans?.[0]?.StatusCode).toBe("Active");
    const call = callAt(calls, 0);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.MaxResults).toBe(5);
    expect(sent.NextToken).toBe("t1");
    expect(call.url).toBe(`${BASE}${TARGET_PATH("DescribeScalingPlans")}`);
  });

  test("describeScalingPlanResources returns resources and next token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        ScalingPlanResources: [
          {
            ScalingPlanName: "plan-a",
            ScalingPlanVersion: 1,
            ServiceNamespace: "autoscaling",
            ResourceId: "autoScalingGroup/my-asg",
            ScalableDimension: "autoscaling:autoScalingGroup:DesiredCapacity",
            ScalingStatusCode: "Active",
          },
        ],
        NextToken: "next",
      })
    );
    const client = new AutoScalingPlansClient({ fetch });

    const res = await client.describeScalingPlanResources({
      ScalingPlanName: "plan-a",
      ScalingPlanVersion: 1,
    });

    expect(res.ScalingPlanResources?.[0]?.ScalingStatusCode).toBe("Active");
    expect(res.NextToken).toBe("next");
    expect(callAt(calls, 0).url).toBe(`${BASE}${TARGET_PATH("DescribeScalingPlanResources")}`);
  });

  test("getScalingPlanResourceForecastData returns datapoints", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Datapoints: [{ Timestamp: "2024-01-01T00:00:00Z", Value: 3.5 }] })
    );
    const client = new AutoScalingPlansClient({ fetch });

    const res = await client.getScalingPlanResourceForecastData({
      ScalingPlanName: "plan-a",
      ScalingPlanVersion: 1,
      ServiceNamespace: "autoscaling",
      ResourceId: "autoScalingGroup/my-asg",
      ScalableDimension: "autoscaling:autoScalingGroup:DesiredCapacity",
      ForecastDataType: "CapacityForecast",
      StartTime: "2024-01-01T00:00:00Z",
      EndTime: "2024-01-02T00:00:00Z",
    });

    expect(res.Datapoints).toHaveLength(1);
    expect(res.Datapoints[0]?.Value).toBe(3.5);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}${TARGET_PATH("GetScalingPlanResourceForecastData")}`
    );
  });

  test("deleteScalingPlan and updateScalingPlan resolve empty responses", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AutoScalingPlansClient({ fetch });

    const deleted = await client.deleteScalingPlan({
      ScalingPlanName: "plan-a",
      ScalingPlanVersion: 1,
    });
    const updated = await client.updateScalingPlan({
      ScalingPlanName: "plan-a",
      ScalingPlanVersion: 1,
      ScalingInstructions: [INSTRUCTION],
    });

    expect(deleted).toEqual({});
    expect(updated).toEqual({});
    expect(calls).toHaveLength(2);
    expect(callAt(calls, 0).url).toBe(`${BASE}${TARGET_PATH("DeleteScalingPlan")}`);
    expect(callAt(calls, 1).url).toBe(`${BASE}${TARGET_PATH("UpdateScalingPlan")}`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ScalingPlanVersion: 1 });
    });
    const client = new AutoScalingPlansClient({ fetch, maxRetries: 2 });

    const res = await client.createScalingPlan({
      ScalingPlanName: "plan-a",
      ApplicationSource: {},
      ScalingInstructions: [INSTRUCTION],
    });

    expect(res.ScalingPlanVersion).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("throws AutoScalingPlansApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new AutoScalingPlansClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteScalingPlan({ ScalingPlanName: "plan-a", ScalingPlanVersion: 1 });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AutoScalingPlansApiError);
    const apiError = caught as AutoScalingPlansApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AutoScalingPlansClient({ fetch, maxRetries: 1 });

    await expect(
      client.describeScalingPlans({ MaxResults: 1 })
    ).rejects.toBeInstanceOf(AutoScalingPlansApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AutoScalingPlansClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeScalingPlans({})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AutoScalingPlansClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.updateScalingPlan({ ScalingPlanName: "plan-a", ScalingPlanVersion: 1 })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(`${url.pathname}${url.hash}`).toBe(endpoint.path);
    }
  });

  test("appendQuery drops empty values", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 6 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=")).toBe(true);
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
    const create = findTool("CreateScalingPlan");
    expect(create?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      create?.inputSchema.safeParse({
        ScalingPlanName: "bad/name",
        ApplicationSource: {},
        ScalingInstructions: [INSTRUCTION],
      }).success
    ).toBe(false);
    expect(
      create?.inputSchema.safeParse({
        ScalingPlanName: "plan-a",
        ApplicationSource: {},
        ScalingInstructions: [INSTRUCTION],
      }).success
    ).toBe(true);
    expect(
      findTool("DescribeScalingPlans")?.inputSchema.safeParse({ MaxResults: 500 }).success
    ).toBe(false);
    expect(
      findTool("GetScalingPlanResourceForecastData")?.inputSchema.safeParse({
        ScalingPlanName: "plan-a",
        ScalingPlanVersion: 1,
        ServiceNamespace: "autoscaling",
        ResourceId: "autoScalingGroup/my-asg",
        ScalableDimension: "autoscaling:autoScalingGroup:DesiredCapacity",
        ForecastDataType: "NotAForecast",
        StartTime: "2024-01-01T00:00:00Z",
        EndTime: "2024-01-02T00:00:00Z",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScalingPlanVersion: 1 }));
    const client = new AutoScalingPlansClient({ fetch });

    const res = await callTool(
      "CreateScalingPlan",
      {
        ScalingPlanName: "plan-a",
        ApplicationSource: { CloudFormationStackARN: "arn:aws:cloudformation:us-east-1:1:stack/s" },
        ScalingInstructions: [INSTRUCTION],
      },
      client
    );

    expect((res as { ScalingPlanVersion?: number }).ScalingPlanVersion).toBe(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET_PATH("CreateScalingPlan")}`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET_PREFIX}.CreateScalingPlan`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AutoScalingPlansClient({ fetch });

    await expect(callTool("DeleteScalingPlan", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
