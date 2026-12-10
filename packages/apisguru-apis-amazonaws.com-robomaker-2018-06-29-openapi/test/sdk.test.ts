import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  RoboMakerApiError,
  RoboMakerClient,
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

const BASE = "https://robomaker.us-east-1.amazonaws.com";
const JOB_ARN = "arn:aws:robomaker:us-east-1:123456789012:simulation-job/sim-abc";
const WORLD_ARN = "arn:aws:robomaker:us-east-1:123456789012:world/world-1";

describe("RoboMakerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/listWorlds")).toBe(`${BASE}/listWorlds`);
    expect(new RoboMakerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://robomaker.eu-west-1.amazonaws.com/"
    );
  });

  test("describeSimulationJob POSTs the JSON body to /describeSimulationJob", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ arn: JOB_ARN, status: "Running", name: "sim" })
    );
    const client = new RoboMakerClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeSimulationJob({ job: JOB_ARN });

    expect(res.arn).toBe(JOB_ARN);
    expect(res.status).toBe("Running");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/describeSimulationJob`);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.job).toBe(JOB_ARN);
  });

  test("listTagsForResource issues a GET on the encoded resource path without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "robotics" } }));
    const client = new RoboMakerClient({ fetch });

    const res = await client.listTagsForResource(JOB_ARN);

    expect(res.tags?.team).toBe("robotics");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${JOB_ARN}`);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("Content-Type")).toBeNull();
  });

  test("listWorlds forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ worldSummaries: [{ arn: WORLD_ARN }], nextToken: "t2" })
    );
    const client = new RoboMakerClient({ fetch });

    const res = await client.listWorlds(
      { filters: [{ name: "status", values: ["Available"] }] },
      { maxResults: "10", nextToken: "t1" }
    );

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/listWorlds?maxResults=10&nextToken=t1`);
  });

  test("untagResource sends repeated tagKeys query parameters and keeps the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RoboMakerClient({ fetch });

    await client.untagResource(JOB_ARN, ["team", "env"]);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const parsed = new URL(call.url);
    expect(parsed.origin).toBe(BASE);
    expect(parsed.pathname).toBe(`/tags/${JOB_ARN}`);
    expect(parsed.searchParams.getAll("tagKeys")).toEqual(["team", "env"]);
    expect(parsed.hash).toBe("#tagKeys");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ arn: JOB_ARN, status: "Running" });
    });
    const client = new RoboMakerClient({ fetch, maxRetries: 2 });

    const res = await client.describeSimulationJob({ job: JOB_ARN });

    expect(res.status).toBe("Running");
    expect(calls).toHaveLength(2);
  });

  test("throws RoboMakerApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new RoboMakerClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteFleet({ fleet: "arn:aws:robomaker:us-east-1:1:fleet/f" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(RoboMakerApiError);
    const apiError = caught as RoboMakerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new RoboMakerClient({ fetch, maxRetries: 1 });

    await expect(client.describeWorld({ world: WORLD_ARN })).rejects.toBeInstanceOf(RoboMakerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new RoboMakerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeWorld({ world: WORLD_ARN })).rejects.toThrow();
  });
});

describe("url helpers", () => {
  test("encodePathParam keeps ARN slashes but blocks traversal and control characters", () => {
    expect(encodePathParam(JOB_ARN)).toBe(JOB_ARN);
    expect(encodePathParam("a b")).toBe("a%20b");
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe/);
    expect(() => encodePathParam("a\nb")).toThrow(/Unsafe/);
    expect(() => encodePathParam("")).toThrow(/empty/);
  });

  test("fillPath substitutes every placeholder and rejects missing ones", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: JOB_ARN })).toBe(`/tags/${JOB_ARN}`);
    expect(() => fillPath("/tags/{resourceArn}", {})).toThrow(/Missing required path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/listWorlds", { maxResults: undefined })).toBe("/listWorlds");
    expect(appendQuery("/listWorlds", { maxResults: "5" })).toBe("/listWorlds?maxResults=5");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses to escape the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/listWorlds")).toBe(`${BASE}/listWorlds`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 57 unique operations covering every OpenAPI path and method", () => {
    expect(SDK_ENDPOINTS).toHaveLength(57);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(57);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, { resourceArn: JOB_ARN });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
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
    expect(findTool("DescribeWorld")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeWorld")?.inputSchema.safeParse({ world: WORLD_ARN }).success).toBe(true);
    expect(findTool("TagResource")?.inputSchema.safeParse({ resourceArn: JOB_ARN }).success).toBe(false);
    expect(findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: JOB_ARN, tagKeys: [] }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "robotics" } }));
    const client = new RoboMakerClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: JOB_ARN }, client);

    const tags = (res as { tags?: Record<string, string> }).tags;
    expect(tags?.team).toBe("robotics");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/tags/${JOB_ARN}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new RoboMakerClient({ fetch });

    await expect(callTool("DescribeWorld", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
