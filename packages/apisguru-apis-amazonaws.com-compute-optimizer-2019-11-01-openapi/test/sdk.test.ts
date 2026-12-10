import { describe, expect, test } from "bun:test";
import {
  ComputeOptimizerApiError,
  ComputeOptimizerClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  resolveSameOrigin,
  splitTarget,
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

const BASE = "https://compute-optimizer.us-east-1.amazonaws.com";
const INSTANCE_ARN = "arn:aws:ec2:us-east-1:123456789012:instance/i-0123456789abcdef0";

describe("URL helpers", () => {
  test("splitTarget separates the X-Amz-Target from the HTTP path", () => {
    expect(splitTarget("/#X-Amz-Target=ComputeOptimizerService.GetEnrollmentStatus")).toEqual({
      path: "/",
      target: "ComputeOptimizerService.GetEnrollmentStatus",
    });
    expect(splitTarget("/")).toEqual({ path: "/", target: undefined });
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/", { nextToken: undefined, maxResults: undefined })).toBe("/");
    expect(appendQuery("/", { maxResults: 5 })).toBe("/?maxResults=5");
    expect(appendQuery("/", { accountIds: ["1", "2"] })).toBe("/?accountIds=1&accountIds=2");
    expect(appendQuery("/p?x=0", { a: "1" })).toBe("/p?x=0&a=1");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("ComputeOptimizerClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new ComputeOptimizerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://compute-optimizer.eu-west-1.amazonaws.com/"
    );
  });

  test("getEnrollmentStatus POSTs with the X-Amz-Target header and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Active" }));
    const client = new ComputeOptimizerClient({ fetch, headers: { Authorization: "AWS4-HMAC" } });

    const res = await client.getEnrollmentStatus();

    expect(res.status).toBe("Active");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("ComputeOptimizerService.GetEnrollmentStatus");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC");
    expect(JSON.parse(call.body ?? "{}")).toEqual({});
  });

  test("getEC2InstanceRecommendations sends ARNs in the body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ instanceRecommendations: [{ instanceArn: INSTANCE_ARN }] })
    );
    const client = new ComputeOptimizerClient({ fetch });

    const res = await client.getEC2InstanceRecommendations({ instanceArns: [INSTANCE_ARN] });

    expect(res.instanceRecommendations).toHaveLength(1);
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.instanceArns).toEqual([INSTANCE_ARN]);
  });

  test("describeRecommendationExportJobs keeps pagination in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ recommendationExportJobs: [], nextToken: "t2" }));

    await new ComputeOptimizerClient({ fetch }).describeRecommendationExportJobs({
      maxResults: 10,
      nextToken: "t1",
      jobIds: ["j1"],
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?maxResults=10&nextToken=t1`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.maxResults).toBeUndefined();
    expect(sent.jobIds).toEqual(["j1"]);
  });

  test("exportEC2InstanceRecommendations returns the job destination", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ jobId: "job-1", s3Destination: { bucket: "b", key: "k" } })
    );

    const res = await new ComputeOptimizerClient({ fetch }).exportEC2InstanceRecommendations({
      s3DestinationConfig: { bucket: "b" },
    });

    expect(res.jobId).toBe("job-1");
    expect(res.s3Destination?.bucket).toBe("b");
    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.s3DestinationConfig).toEqual({ bucket: "b" });
  });

  test("putRecommendationPreferences forwards scope and preference fields", async () => {
    const { fetch, calls } = mockFetch(() => json({}));

    await new ComputeOptimizerClient({ fetch }).putRecommendationPreferences({
      resourceType: "Ec2Instance",
      scope: { name: "AccountId", value: "123456789012" },
      enhancedInfrastructureMetrics: "Active",
    });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(sent.resourceType).toBe("Ec2Instance");
    expect(sent.scope).toEqual({ name: "AccountId", value: "123456789012" });
    expect(sent.enhancedInfrastructureMetrics).toBe("Active");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ recommendationSummaries: [] });
    });

    const res = await new ComputeOptimizerClient({ fetch, maxRetries: 2 }).getRecommendationSummaries();

    expect(res.recommendationSummaries).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ComputeOptimizerApiError with the parsed body and code on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );

    let caught: unknown;
    try {
      await new ComputeOptimizerClient({ fetch }).updateEnrollmentStatus({ status: "Active" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ComputeOptimizerApiError);
    const apiError = caught as ComputeOptimizerApiError;
    expect(apiError.status).toBe(403);
    expect(apiError.code).toBe("AccessDeniedException");
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));

    await expect(
      new ComputeOptimizerClient({ fetch, maxRetries: 1 }).getEnrollmentStatus()
    ).rejects.toBeInstanceOf(ComputeOptimizerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );

    await expect(
      new ComputeOptimizerClient({ fetch, timeoutMs: 1, maxRetries: 0 }).getEnrollmentStatus()
    ).rejects.toThrow();
  });

  test("every endpoint resolves onto the service origin with a target header", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(client.targetFor(endpoint.path)).toContain("ComputeOptimizerService.");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 21 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(21);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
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
    expect(findTool("GetEffectiveRecommendationPreferences")?.inputSchema.safeParse({}).success).toBe(
      false
    );
    expect(
      findTool("GetEffectiveRecommendationPreferences")?.inputSchema.safeParse({
        resourceArn: INSTANCE_ARN,
      }).success
    ).toBe(true);
    expect(
      findTool("ExportEC2InstanceRecommendations")?.inputSchema.safeParse({}).success
    ).toBe(false);
    expect(findTool("GetEnrollmentStatus")?.inputSchema.safeParse({}).success).toBe(true);
    expect(
      findTool("UpdateEnrollmentStatus")?.inputSchema.safeParse({ status: "Bogus" }).success
    ).toBe(false);
    expect(
      findTool("GetEC2RecommendationProjectedMetrics")?.inputSchema.safeParse({
        instanceArn: INSTANCE_ARN,
        stat: "Maximum",
        period: 0,
        startTime: "2024-01-01T00:00:00Z",
        endTime: "2024-01-02T00:00:00Z",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Active", memberAccountsEnrolled: true }));
    const client = new ComputeOptimizerClient({ fetch });

    const res = await callTool("GetEnrollmentStatus", {}, client);

    expect((res as { memberAccountsEnrolled?: boolean }).memberAccountsEnrolled).toBe(true);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("ComputeOptimizerService.GetEnrollmentStatus");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ComputeOptimizerClient({ fetch });

    await expect(callTool("GetEffectiveRecommendationPreferences", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
