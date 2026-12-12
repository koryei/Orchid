/**
 * Table-driven parity and dispatch coverage.
 *
 * Every route row is exercised end to end: the MCP tool of the row accepts a
 * minimal valid input built from its own Zod schema, and the handler dispatches
 * the SDK method with the expected HTTP method and origin-locked path. Error
 * responses and unknown operation ids are covered as well.
 */
import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { CodeGuruProfilerApiError, CodeGuruProfilerClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const BASE = "https://codeguru-profiler.us-east-1.amazonaws.com";
const GROUP = "my-profiling-group";
const RESOURCE_ARN = "arn:aws:codeguru-profiler:us-east-1:123456789012:profilingGroup:my-group";
const UUID = "11111111-2222-3333-4444-555555555555";

/** A valid value for every parameter name used by the tool catalogue. */
const SAMPLES: Readonly<Record<string, unknown>> = {
  profilingGroupName: GROUP,
  resourceArn: RESOURCE_ARN,
  channelId: UUID,
  anomalyInstanceId: UUID,
  revisionId: UUID,
  actionGroup: "agentPermissions",
  clientToken: "token-1",
  tagKeys: ["Stage", "Team"],
  endTime: "2020-06-02T13:15:02.001Z",
  startTime: "2020-06-01T13:15:02.001Z",
  period: "PT1H",
  maxResults: 10,
  maxDepth: 100,
  nextToken: "next-1",
  orderBy: "TimestampAscending",
  targetResolution: "PT5M",
  locale: "en-US",
  accept: "application/json",
  dailyReportsOnly: true,
  includeDescription: true,
  profileToken: "profile-1",
  type: "Positive",
  comment: "useful",
  channels: [{ eventPublishers: ["AnomalyDetection"], uri: "arn:aws:sns:us-east-1:1:topic" }],
  frameMetrics: [{ frameName: "main", threadStates: ["RUNNABLE"], type: "AggregatedRelativeTotalTime" }],
  fleetInstanceId: "fleet-1",
  metadata: { COMPUTE_PLATFORM: "Default" },
  agentOrchestrationConfig: { profilingEnabled: true },
  computePlatform: "Default",
  tags: { Stage: "prod" },
  agentProfile: "profile-data",
  principals: [RESOURCE_ARN],
};

interface RecordedCall {
  url: string;
  method: string;
}

function recordingFetch(status = 200): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, method: init?.method ?? "GET" });
    return new Response(JSON.stringify({ ok: true }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function sampleFor(name: string): unknown {
  const value = SAMPLES[name];
  if (value === undefined) {
    throw new Error(`no sample value for parameter ${name}`);
  }
  return value;
}

/** Minimal input accepted by a strict object schema: every required key only. */
function minimalInput(schema: z.ZodTypeAny): Record<string, unknown> {
  const object = schema as z.ZodObject<z.ZodRawShape>;
  const input: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(object.shape)) {
    if (field.isOptional()) {
      continue;
    }
    input[key] = sampleFor(key);
  }
  return input;
}

/** Expected request path: the template without its fragment, placeholders encoded. */
function expectedPath(template: string, input: Record<string, unknown>): string {
  const hashAt = template.indexOf("#");
  const path = hashAt < 0 ? template : template.slice(0, hashAt);
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) =>
    encodeURIComponent(String(input[name]))
  );
}

describe("route table dispatch parity", () => {
  test("every MCP tool builds one record per SDK endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (let i = 0; i < MCP_TOOLS.length; i += 1) {
      const tool = MCP_TOOLS[i];
      const endpoint = SDK_ENDPOINTS[i];
      expect(tool?.name).toBe(endpoint?.operationId);
      expect(tool?.method).toBe(endpoint?.method);
      expect(tool?.path).toBe(endpoint?.path);
    }
  });

  for (const tool of MCP_TOOLS) {
    test(`${tool.name} accepts its minimal input and dispatches ${tool.method} ${tool.path}`, async () => {
      const input = minimalInput(tool.inputSchema);
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
      const { fetch, calls } = recordingFetch();
      const client = new CodeGuruProfilerClient({ fetch });

      const result = await callTool(tool.name, input, client);

      expect(result).toEqual({ ok: true });
      expect(calls).toHaveLength(1);
      expect(calls[0]?.method).toBe(tool.method);
      const url = new URL(calls[0]?.url ?? "");
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(expectedPath(tool.path, input));
      expect(url.hash).toBe("");
    });
  }

  test("every schema rejects an unexpected extra field", () => {
    for (const tool of MCP_TOOLS) {
      const input = { ...minimalInput(tool.inputSchema), unexpectedField: true };
      expect(tool.inputSchema.safeParse(input).success).toBe(false);
    }
  });

  test("every schema rejects a missing required field", () => {
    for (const tool of MCP_TOOLS) {
      const input = minimalInput(tool.inputSchema);
      const keys = Object.keys(input);
      if (keys.length === 0) {
        continue;
      }
      const { [keys[0] as string]: _dropped, ...rest } = input;
      expect(tool.inputSchema.safeParse(rest).success).toBe(false);
    }
  });
});

describe("client dispatch", () => {
  test("call() resolves a route row by operation id", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new CodeGuruProfilerClient({ fetch });

    await client.call("GetPolicy", { profilingGroupName: GROUP });

    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/profilingGroups/${GROUP}/policy`);
  });

  test("call() rejects an unknown operation id", async () => {
    const client = new CodeGuruProfilerClient();
    await expect(client.call("NoSuchOperation")).rejects.toThrow(/Unknown operation/);
  });

  test("a failed MCP dispatch surfaces the typed API error", async () => {
    const { fetch } = recordingFetch(400);
    const client = new CodeGuruProfilerClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await callTool("DescribeProfilingGroup", { profilingGroupName: GROUP }, client);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(CodeGuruProfilerApiError);
    expect((caught as CodeGuruProfilerApiError).status).toBe(400);
  });
});
