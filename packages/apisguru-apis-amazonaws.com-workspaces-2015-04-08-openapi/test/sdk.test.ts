import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  WorkspacesApiError,
  WorkspacesClient,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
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
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://workspaces.us-east-1.amazonaws.com";
const WORKSPACE_ID = "ws-0123456789abcdef0";
const DIRECTORY_ID = "d-9067123456";

describe("WorkspacesClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=WorkspacesService.DescribeWorkspaces")).toBe(
      `${BASE}/#X-Amz-Target=WorkspacesService.DescribeWorkspaces`
    );
    expect(new WorkspacesClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://workspaces.eu-west-1.amazonaws.com/"
    );
  });

  test("createWorkspaces POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ PendingRequests: [{ WorkspaceId: WORKSPACE_ID }] }));
    const client = new WorkspacesClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createWorkspaces({
      Workspaces: [{ DirectoryId: DIRECTORY_ID, UserName: "alice", BundleId: "wsb-0123456789abcdef0" }],
    });

    expect(res.PendingRequests?.[0]?.WorkspaceId).toBe(WORKSPACE_ID);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=WorkspacesService.CreateWorkspaces`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("WorkspacesService.CreateWorkspaces");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Workspaces).toEqual([
      { DirectoryId: DIRECTORY_ID, UserName: "alice", BundleId: "wsb-0123456789abcdef0" },
    ]);
  });

  test("describeWorkspaces keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ NextToken: "tok-2", Workspaces: [] }));
    const client = new WorkspacesClient({ fetch });

    const res = await client.describeWorkspaces({ Limit: 5, NextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?Limit=5&NextToken=tok-1#X-Amz-Target=WorkspacesService.DescribeWorkspaces`
    );
    expect(call.headers.get("X-Amz-Target")).toBe("WorkspacesService.DescribeWorkspaces");
  });

  test("describeAccount sends the operation selector as a header", async () => {
    const { fetch, calls } = mockFetch(() => json({ DedicatedTenancySupport: "ENABLED" }));
    const client = new WorkspacesClient({ fetch });

    const res = await client.describeAccount();

    expect(res.DedicatedTenancySupport).toBe("ENABLED");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=WorkspacesService.DescribeAccount`);
    expect(call.headers.get("X-Amz-Target")).toBe("WorkspacesService.DescribeAccount");
    expect(JSON.parse(call.body ?? "{}")).toEqual({});
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ TagList: [{ Key: "team", Value: "platform" }] });
    });
    const client = new WorkspacesClient({ fetch, maxRetries: 2 });

    const res = await client.describeTags({ ResourceId: WORKSPACE_ID });

    expect(res.TagList?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws WorkspacesApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "InvalidParameterValuesException", message: "bad id" }, 400)
    );
    const client = new WorkspacesClient({ fetch });

    let caught: unknown;
    try {
      await client.describeWorkspaceSnapshots({ WorkspaceId: WORKSPACE_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(WorkspacesApiError);
    const apiError = caught as WorkspacesApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("InvalidParameterValuesException");
    expect((apiError.body as JsonObject).message).toBe("bad id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new WorkspacesClient({ fetch, maxRetries: 1 });

    await expect(client.restoreWorkspace({ WorkspaceId: WORKSPACE_ID })).rejects.toBeInstanceOf(
      WorkspacesApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new WorkspacesClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteIpGroup({ GroupId: "wsipg-0123456789abcdef0" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=WorkspacesService.DescribeAccount")).toBe(
      `${BASE}/#X-Amz-Target=WorkspacesService.DescribeAccount`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=WorkspacesService.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 65 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(65);
    expect(OPERATION_IDS).toHaveLength(65);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(65);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/#X-Amz-Target=WorkspacesService.")).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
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
    const createWorkspaces = findTool("CreateWorkspaces");
    expect(createWorkspaces).toBeDefined();
    expect(createWorkspaces?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      createWorkspaces?.inputSchema.safeParse({
        Workspaces: [{ DirectoryId: DIRECTORY_ID, UserName: "alice", BundleId: "wsb-1" }],
      }).success
    ).toBe(true);
    expect(findTool("RestoreWorkspace")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeWorkspaces")?.inputSchema.safeParse({ Limit: 5000 }).success).toBe(false);
    expect(
      findTool("ModifyWorkspaceState")?.inputSchema.safeParse({
        WorkspaceId: WORKSPACE_ID,
        WorkspaceState: "STOPPED",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Workspaces: [{ WorkspaceId: WORKSPACE_ID }] }));
    const client = new WorkspacesClient({ fetch });

    const res = await callTool("DescribeWorkspaces", { Limit: 2, DirectoryId: DIRECTORY_ID }, client);

    const workspaces = (res as { Workspaces?: Array<{ WorkspaceId?: string }> }).Workspaces ?? [];
    expect(workspaces[0]?.WorkspaceId).toBe(WORKSPACE_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/?Limit=2#X-Amz-Target=WorkspacesService.DescribeWorkspaces`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("WorkspacesService.DescribeWorkspaces");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).DirectoryId).toBe(DIRECTORY_ID);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorkspacesClient({ fetch });

    await expect(callTool("DescribeWorkspaceSnapshots", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
