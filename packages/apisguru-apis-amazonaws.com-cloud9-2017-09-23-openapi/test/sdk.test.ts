import { describe, expect, test } from "bun:test";
import {
  Cloud9ApiError,
  Cloud9Client,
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

const BASE = "https://cloud9.us-east-1.amazonaws.com";
const ENV_ID = "8d9967e2f0624182b74e7690ad69ebEX";
const ENV_ARN = `arn:aws:cloud9:us-east-1:123456789012:environment:${ENV_ID}`;
const TARGET = (operationId: string): string => `${TARGET_PREFIX}.${operationId}`;

describe("Cloud9Client", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listEnvironments")).toBe(`${BASE}/listEnvironments`);
    expect(new Cloud9Client({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://cloud9.eu-west-1.amazonaws.com/"
    );
  });

  test("createEnvironmentEC2 POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ environmentId: ENV_ID }));
    const client = new Cloud9Client({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createEnvironmentEC2({
      name: "demo",
      instanceType: "t3.micro",
      automaticStopTimeMinutes: 30,
    });

    expect(res.environmentId).toBe(ENV_ID);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET("CreateEnvironmentEC2")}`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe(TARGET("CreateEnvironmentEC2"));
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.instanceType).toBe("t3.micro");
    expect(sent.automaticStopTimeMinutes).toBe(30);
  });

  test("describeEnvironmentStatus returns the parsed status payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "ready", message: "Environment is ready to use" })
    );
    const client = new Cloud9Client({ fetch });

    const res = await client.describeEnvironmentStatus({ environmentId: ENV_ID });

    expect(res.status).toBe("ready");
    expect(res.message).toBe("Environment is ready to use");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET("DescribeEnvironmentStatus")}`);
    expect(call.headers.get("X-Amz-Target")).toBe(TARGET("DescribeEnvironmentStatus"));
  });

  test("listEnvironments keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ environmentIds: ["349c86d4579e4e7298d500ff57a6b2EX"], nextToken: "t2" })
    );
    const client = new Cloud9Client({ fetch });

    const res = await client.listEnvironments({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.environmentIds?.[0]).toBe("349c86d4579e4e7298d500ff57a6b2EX");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(url.hash).toBe(`#X-Amz-Target=${TARGET("ListEnvironments")}`);
  });

  test("describeEnvironmentMemberships forwards filters and pagination", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        memberships: [{ environmentId: ENV_ID, permissions: "owner" }],
      })
    );
    const client = new Cloud9Client({ fetch });

    const res = await client.describeEnvironmentMemberships({ maxResults: 25, nextToken: "abc" });

    expect(res.memberships).toHaveLength(1);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.searchParams.get("maxResults")).toBe("25");
    expect(url.searchParams.get("nextToken")).toBe("abc");
    expect(url.hash).toBe(`#X-Amz-Target=${TARGET("DescribeEnvironmentMemberships")}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ maxResults: 25, nextToken: "abc" });
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/listEnvironments", { a: undefined })).toBe("/listEnvironments");
    expect(appendQuery("/listEnvironments", { a: "1" })).toBe("/listEnvironments?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: [{ Key: "team", Value: "core" }] });
    });
    const client = new Cloud9Client({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ ResourceARN: ENV_ARN });

    expect(res.Tags?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws Cloud9ApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ForbiddenException", message: "denied" }, 403)
    );
    const client = new Cloud9Client({ fetch });

    let caught: unknown;
    try {
      await client.deleteEnvironment({ environmentId: ENV_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Cloud9ApiError);
    const apiError = caught as Cloud9ApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new Cloud9Client({ fetch, maxRetries: 1 });

    await expect(
      client.tagResource({ ResourceARN: ENV_ARN, Tags: [{ Key: "a", Value: "b" }] })
    ).rejects.toBeInstanceOf(Cloud9ApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Cloud9Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.updateEnvironment({ environmentId: ENV_ID })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Cloud9Client({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.createEnvironmentMembership({
        environmentId: ENV_ID,
        userArn: "arn:aws:iam::123456789012:user/AnotherDemoUser",
        permissions: "read-only",
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/listEnvironments")).toBe(`${BASE}/listEnvironments`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#X-Amz-Target=${TARGET_PREFIX}.${endpoint.operationId}`);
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
    expect(findTool("DeleteEnvironment")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DeleteEnvironment")?.inputSchema.safeParse({ environmentId: ENV_ID }).success
    ).toBe(true);
    expect(
      findTool("DeleteEnvironment")?.inputSchema.safeParse({ environmentId: "bad id!" }).success
    ).toBe(false);
    expect(findTool("ListEnvironments")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ ResourceARN: "not-an-arn", Tags: [] }).success
    ).toBe(false);
    expect(findTool("CreateEnvironmentEC2")?.inputSchema.safeParse({ name: "demo" }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        environments: [
          {
            id: ENV_ID,
            type: "ec2",
            arn: ENV_ARN,
            ownerArn: "arn:aws:iam::123456789012:user/MyDemoUser",
          },
        ],
      })
    );
    const client = new Cloud9Client({ fetch });

    const res = await callTool("DescribeEnvironments", { environmentIds: [ENV_ID] }, client);

    const environments = (res as { environments?: Array<{ type?: string }> }).environments;
    expect(environments?.[0]?.type).toBe("ec2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=${TARGET("DescribeEnvironments")}`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Cloud9Client({ fetch });

    await expect(callTool("UpdateEnvironment", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
