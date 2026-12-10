import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MigrationHubApiError,
  MigrationHubClient,
  OPERATION_PATHS,
  SDK_ENDPOINTS,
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

const BASE = "https://mgh.us-east-1.amazonaws.com";

describe("MigrationHubClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/ping")).toBe(`${BASE}/ping`);
    expect(new MigrationHubClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://mgh.eu-west-1.amazonaws.com/"
    );
  });

  test("describeMigrationTask POSTs JSON with the AWS JSON protocol target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ MigrationTask: { MigrationTaskName: "task-1", Task: { Status: "IN_PROGRESS" } } })
    );
    const client = new MigrationHubClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeMigrationTask({
      ProgressUpdateStream: "stream-1",
      MigrationTaskName: "task-1",
    });

    expect(res.MigrationTask?.Task?.Status).toBe("IN_PROGRESS");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSMigrationHub.DescribeMigrationTask`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Target")).toBe("AWSMigrationHub.DescribeMigrationTask");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ProgressUpdateStream).toBe("stream-1");
    expect(sent.MigrationTaskName).toBe("task-1");
  });

  test("list operations keep pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ProgressUpdateStreamSummaryList: [{ ProgressUpdateStreamName: "stream-1" }] })
    );
    const client = new MigrationHubClient({ fetch });

    const res = await client.listProgressUpdateStreams({ MaxResults: 5, NextToken: "t1" });

    expect(res.ProgressUpdateStreamSummaryList?.[0]?.ProgressUpdateStreamName).toBe("stream-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=AWSMigrationHub.ListProgressUpdateStreams`
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ ApplicationStatus: "IN_PROGRESS" });
    });
    const client = new MigrationHubClient({ fetch, maxRetries: 2 });

    const res = await client.describeApplicationState({ ApplicationId: "app-1" });

    expect(res.ApplicationStatus).toBe("IN_PROGRESS");
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and gives up after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MigrationHubClient({ fetch, maxRetries: 1 });

    await expect(
      client.importMigrationTask({ ProgressUpdateStream: "s", MigrationTaskName: "t" })
    ).rejects.toBeInstanceOf(MigrationHubApiError);
    expect(calls).toHaveLength(2);
  });

  test("throws MigrationHubApiError carrying the AWS error code and parsed body", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "HomeRegionNotSetException", message: "set the home region" }, 400)
    );
    const client = new MigrationHubClient({ fetch });

    let caught: unknown;
    try {
      await client.createProgressUpdateStream({ ProgressUpdateStreamName: "stream-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MigrationHubApiError);
    const apiError = caught as MigrationHubApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("HomeRegionNotSetException");
    expect((apiError.body as JsonObject).message).toBe("set the home region");
  });

  test("aborts when the request timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MigrationHubClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.putResourceAttributes({
        ProgressUpdateStream: "s",
        MigrationTaskName: "t",
        ResourceAttributeList: [{ Type: "FQDN", Value: "host.example.com" }],
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/x")).toBe(`${BASE}/x`);
  });

  test("appendQuery drops empty values and preserves the fragment", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 17 unique POST operations locked to the spec paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    expect(Object.keys(OPERATION_PATHS)).toHaveLength(17);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(17);
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=AWSMigrationHub.")).toBe(true);
      expect(new URL(client.buildUrl(endpoint.path)).origin).toBe(BASE);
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
    expect(findTool("DescribeApplicationState")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeApplicationState")?.inputSchema.safeParse({ ApplicationId: "app-1" })
        .success
    ).toBe(true);
    expect(
      findTool("ListCreatedArtifacts")?.inputSchema.safeParse({
        ProgressUpdateStream: "s",
        MigrationTaskName: "t",
        MaxResults: 50,
      }).success
    ).toBe(false);
    expect(
      findTool("NotifyMigrationTaskState")?.inputSchema.safeParse({
        ProgressUpdateStream: "s",
        MigrationTaskName: "t",
        Task: { Status: "BOGUS" },
        UpdateDateTime: "2024-01-31T12:00:00Z",
        NextUpdateSeconds: 60,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ProgressUpdateStreamSummaryList: [], NextToken: "next" })
    );
    const client = new MigrationHubClient({ fetch });

    const res = await callTool("ListProgressUpdateStreams", { MaxResults: 2 }, client);

    expect((res as { NextToken?: string }).NextToken).toBe("next");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/?MaxResults=2#X-Amz-Target=AWSMigrationHub.ListProgressUpdateStreams`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationHubClient({ fetch });

    await expect(callTool("DescribeMigrationTask", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
