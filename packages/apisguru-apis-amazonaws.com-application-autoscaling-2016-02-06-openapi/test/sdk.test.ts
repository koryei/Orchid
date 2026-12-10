import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationAutoScalingClient,
  JSON_CONTENT_TYPE,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  targetPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": JSON_CONTENT_TYPE, ...headers },
  });
}

const targetArn =
  "arn:aws:application-autoscaling:us-east-1:123456789012:scalable-target/1234abcd56ab78cd901ef1234567890ab123";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "DeleteScalingPolicy",
      "DeleteScheduledAction",
      "DeregisterScalableTarget",
      "DescribeScalableTargets",
      "DescribeScalingActivities",
      "DescribeScalingPolicies",
      "DescribeScheduledActions",
      "ListTagsForResource",
      "PutScalingPolicy",
      "PutScheduledAction",
      "RegisterScalableTarget",
      "TagResource",
      "UntagResource",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("POST");
      expect(entry.path).toBe(`/#X-Amz-Target=${TARGET_PREFIX}.${entry.operationId}`);
    }
    expect(targetPath("TagResource")).toBe("/#X-Amz-Target=AnyScaleFrontendService.TagResource");
  });
});

describe("ApplicationAutoScalingClient", () => {
  test("registerScalableTarget posts the JSON body with the X-Amz-Target header", async () => {
    const payload = { ScalableTargetARN: targetArn };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ApplicationAutoScalingClient({ fetch });
    const result = await client.registerScalableTarget({
      ServiceNamespace: "ecs",
      ResourceId: "service/default/web-app",
      ScalableDimension: "ecs:service:DesiredCount",
      MinCapacity: 1,
      MaxCapacity: 10,
      Tags: { environment: "production" },
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://application-autoscaling.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AnyScaleFrontendService.RegisterScalableTarget"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ServiceNamespace: "ecs",
      ResourceId: "service/default/web-app",
      ScalableDimension: "ecs:service:DesiredCount",
      MinCapacity: 1,
      MaxCapacity: 10,
      Tags: { environment: "production" },
    });
  });

  test("describeScalableTargets forwards pagination as query and body", async () => {
    const payload = { ScalableTargets: [], NextToken: "next-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.describeScalableTargets({
      ServiceNamespace: "dynamodb",
      ResourceIds: ["table/my-table"],
      MaxResults: 25,
      NextToken: "token-1",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://application-autoscaling.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("MaxResults")).toBe("25");
    expect(url.searchParams.get("NextToken")).toBe("token-1");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.ServiceNamespace).toBe("dynamodb");
    expect(body.ResourceIds).toEqual(["table/my-table"]);
    expect(body.MaxResults).toBe(25);
  });

  test("describeScalingPolicies omits undefined optional fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScalingPolicies: [] }));
    const client = new ApplicationAutoScalingClient({ fetch });
    await client.describeScalingPolicies({ ServiceNamespace: "rds" });
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body).toEqual({ ServiceNamespace: "rds" });
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("putScalingPolicy returns the policy ARN and alarms", async () => {
    const payload = {
      PolicyARN: "arn:aws:autoscaling:us-west-2:012345678910:scalingPolicy:abc",
      Alarms: [
        { AlarmName: "cpu-high", AlarmARN: "arn:aws:cloudwatch:us-west-2:012345678910:alarm:cpu-high" },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ApplicationAutoScalingClient({ fetch });
    const result = await client.putScalingPolicy({
      PolicyName: "cpu75",
      ServiceNamespace: "ecs",
      ResourceId: "service/default/web-app",
      ScalableDimension: "ecs:service:DesiredCount",
      PolicyType: "TargetTrackingScaling",
      TargetTrackingScalingPolicyConfiguration: { TargetValue: 75 },
    });
    expect(result).toEqual(payload);
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.PolicyType).toBe("TargetTrackingScaling");
    expect(body.TargetTrackingScalingPolicyConfiguration).toEqual({ TargetValue: 75 });
    expect(body.StepScalingPolicyConfiguration).toBeUndefined();
  });

  test("tagResource and untagResource target the right operations", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApplicationAutoScalingClient({ fetch });
    await client.tagResource({ ResourceARN: targetArn, Tags: { team: "core" } });
    await client.untagResource({ ResourceARN: targetArn, TagKeys: ["team"] });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AnyScaleFrontendService.TagResource");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ResourceARN: targetArn,
      Tags: { team: "core" },
    });
    expect(calls[1]?.headers.get("X-Amz-Target")).toBe("AnyScaleFrontendService.UntagResource");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      ResourceARN: targetArn,
      TagKeys: ["team"],
    });
  });

  test("merges constructor and per-call SigV4 headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApplicationAutoScalingClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.deregisterScalableTarget({
      ServiceNamespace: "ecs",
      ResourceId: "service/default/web-app",
      ScalableDimension: "ecs:service:DesiredCount",
      headers: { "X-Amz-Security-Token": "session-token" },
    });
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new ApplicationAutoScalingClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl(targetPath("DescribeScheduledActions"), { NextToken: "abc" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.searchParams.get("NextToken")).toBe("abc");
  });

  test("rejects unsupported protocols", () => {
    const client = new ApplicationAutoScalingClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ApplicationAutoScalingClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(
      client.deleteScalingPolicy({
        PolicyName: "p",
        ServiceNamespace: "ecs",
        ResourceId: "service/default/web-app",
        ScalableDimension: "ecs:service:DesiredCount",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("validates parameters before sending anything", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApplicationAutoScalingClient({ fetch });
    await expect(
      client.deleteScalingPolicy({
        PolicyName: "",
        ServiceNamespace: "ecs",
        ResourceId: "service/default/web-app",
        ScalableDimension: "ecs:service:DesiredCount",
      })
    ).rejects.toThrow("PolicyName is required");
    await expect(
      client.describeScalableTargets({ ServiceNamespace: "ecs", MaxResults: 500 })
    ).rejects.toThrow("MaxResults");
    await expect(client.listTagsForResource({ ResourceARN: "not-an-arn" })).rejects.toThrow(
      "ResourceARN"
    );
    await expect(client.untagResource({ ResourceARN: targetArn, TagKeys: [] })).rejects.toThrow(
      "TagKeys must contain at least one tag key"
    );
    expect(calls).toHaveLength(0);
  });

  test("call() dispatches by operation id and rejects unknown ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { a: "b" } }));
    const client = new ApplicationAutoScalingClient({ fetch });
    const result = await client.call<{ Tags: Record<string, string> }>("ListTagsForResource", {
      ResourceARN: targetArn,
    });
    expect(result).toEqual({ Tags: { a: "b" } });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AnyScaleFrontendService.ListTagsForResource"
    );
    await expect(client.call("NoSuchOperation")).rejects.toThrow(
      "Unknown operation: NoSuchOperation"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({})
    );
    const client = new ApplicationAutoScalingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.deleteScheduledAction({
        ServiceNamespace: "dynamodb",
        ScheduledActionName: "nightly",
        ResourceId: "table/my-table",
        ScalableDimension: "dynamodb:table:WriteCapacityUnits",
      })
    ).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ApplicationAutoScalingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .describeScalingActivities({ ServiceNamespace: "ecs" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 481));
    const client = new ApplicationAutoScalingClient({ fetch, maxRetries: 3 });
    const error = await client
      .describeScheduledActions({ ServiceNamespace: "ecs" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
      expect(error.message).toBe("not found");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApplicationAutoScalingClient({ fetch, maxRetries: 0 });
    await expect(client.describeScalableTargets({ ServiceNamespace: "ecs" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApplicationAutoScalingClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.describeScalableTargets({ ServiceNamespace: "ecs", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("register_scalable_target handler executes the SDK call", async () => {
    const payload = { ScalableTargetARN: targetArn };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new ApplicationAutoScalingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "register_scalable_target");
    if (!tool) {
      throw new Error("register_scalable_target tool missing");
    }
    const result = await tool.handler({
      ServiceNamespace: "ecs",
      ResourceId: "service/default/web-app",
      ScalableDimension: "ecs:service:DesiredCount",
      MinCapacity: 1,
      MaxCapacity: 4,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(calls).toHaveLength(1);
  });

  test("describe_scaling_policies handler forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScalingPolicies: [] }));
    const tools = createMcpTools(new ApplicationAutoScalingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "describe_scaling_policies");
    if (!tool) {
      throw new Error("describe_scaling_policies tool missing");
    }
    const result = await tool.handler({
      ServiceNamespace: "ecs",
      PolicyNames: ["cpu75"],
      MaxResults: 5,
    });
    expect(result.isError).toBeUndefined();
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.PolicyNames).toEqual(["cpu75"]);
    expect(body.MaxResults).toBe(5);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("MaxResults")).toBe("5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 482));
    const server = createMcpServer(new ApplicationAutoScalingClient({ fetch }));
    const invalid = await server.callTool("delete_scaling_policy", { PolicyName: "p" });
    expect(invalid.isError).toBe(true);
    const unknownField = await server.callTool("list_tags_for_resource", {
      ResourceARN: targetArn,
      extra: true,
    });
    expect(unknownField.isError).toBe(true);
    const failure = await server.callTool("list_tags_for_resource", { ResourceARN: targetArn });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("482:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(
      new ApplicationAutoScalingClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
    expect(server.name).toBe(
      "apisguru-apis-amazonaws.com-application-autoscaling-2016-02-06-openapi"
    );
    expect(server.version).toBe("2016-02-06");
  });
});
