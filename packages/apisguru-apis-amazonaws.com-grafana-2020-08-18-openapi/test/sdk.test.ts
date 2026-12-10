import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  GrafanaApiError,
  GrafanaClient,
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

const BASE = "https://grafana.us-east-1.amazonaws.com";
const WS = "g-0123456789";
const ARN = "arn:aws:grafana:us-east-1:123456789012:/workspaces/g-0123456789";

describe("GrafanaClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/workspaces")).toBe(`${BASE}/workspaces`);
    expect(new GrafanaClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://grafana.eu-west-1.amazonaws.com/"
    );
  });

  test("describeWorkspace GETs the workspace path without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ workspace: { id: WS } }));
    const client = new GrafanaClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeWorkspace(WS);

    expect(res.workspace.id).toBe(WS);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workspaces/${WS}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Target")).toBe("AMG.DescribeWorkspace");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("createWorkspace POSTs a JSON body and returns the created workspace", async () => {
    const { fetch, calls } = mockFetch(() => json({ workspace: { id: WS, status: "CREATING" } }));
    const client = new GrafanaClient({ fetch });

    const res = await client.createWorkspace({
      accountAccessType: "CURRENT_ACCOUNT",
      authenticationProviders: ["SAML"],
      permissionType: "CUSTOMER_MANAGED",
      workspaceName: "prod",
      tags: { env: "prod" },
    });

    expect(res.workspace.status).toBe("CREATING");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/workspaces`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.workspaceName).toBe("prod");
    expect(sent.tags).toEqual({ env: "prod" });
  });

  test("listWorkspaces keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ workspaces: [{ id: WS }], nextToken: "t2" }));
    const client = new GrafanaClient({ fetch });

    const res = await client.listWorkspaces({ maxResults: 5, nextToken: "t1" });

    expect(res.nextToken).toBe("t2");
    expect(res.workspaces[0]?.id).toBe(WS);
    expect(callAt(calls, 0).url).toBe(`${BASE}/workspaces?maxResults=5&nextToken=t1`);
  });

  test("associateLicense POSTs to the license path", async () => {
    const { fetch, calls } = mockFetch(() => json({ workspace: { id: WS } }, 202));
    const client = new GrafanaClient({ fetch });

    await client.associateLicense(WS, "ENTERPRISE");

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/workspaces/${WS}/licenses/ENTERPRISE`);
  });

  test("listPermissions passes workspace path and filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: [] }));
    const client = new GrafanaClient({ fetch });

    await client.listPermissions(WS, { maxResults: 10, userType: "SSO_USER" });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/workspaces/${WS}/permissions?maxResults=10&userType=SSO_USER`
    );
  });

  test("updatePermissions PATCHes the instruction batch", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [] }));
    const client = new GrafanaClient({ fetch });

    const res = await client.updatePermissions(WS, {
      updateInstructionBatch: [
        { action: "ADD", role: "ADMIN", users: [{ id: "u-1", type: "SSO_USER" }] },
      ],
    });

    expect(res.errors).toEqual([]);
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/workspaces/${WS}/permissions`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      updateInstructionBatch: [
        { action: "ADD", role: "ADMIN", users: [{ id: "u-1", type: "SSO_USER" }] },
      ],
    });
  });

  test("deleteWorkspace tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new GrafanaClient({ fetch });

    const res = await client.deleteWorkspace(WS);

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/workspaces/${WS}`);
  });

  test("untagResource repeats array query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GrafanaClient({ fetch });

    await client.untagResource(ARN, { tagKeys: ["a", "b"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("tagResource POSTs the tag map to the resource ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GrafanaClient({ fetch });

    await client.tagResource(ARN, { tags: { team: "obs" } });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ tags: { team: "obs" } });
  });

  test("listVersions maps the workspaceId option onto the workspace-id query", async () => {
    const { fetch, calls } = mockFetch(() => json({ grafanaVersions: ["9.4"] }));
    const client = new GrafanaClient({ fetch });

    const res = await client.listVersions({ workspaceId: WS, maxResults: 1 });

    expect(res.grafanaVersions).toEqual(["9.4"]);
    expect(callAt(calls, 0).url).toBe(`${BASE}/versions?maxResults=1&workspace-id=${WS}`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/workspaces", { a: undefined })).toBe("/workspaces");
    expect(appendQuery("/workspaces", { a: "1" })).toBe("/workspaces?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { keys: ["a", "b"] })).toBe("/p?keys=a&keys=b");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ workspace: { id: WS } });
    });
    const client = new GrafanaClient({ fetch, maxRetries: 2 });

    const res = await client.describeWorkspace(WS);

    expect(res.workspace.id).toBe(WS);
    expect(calls).toHaveLength(2);
  });

  test("throws GrafanaApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new GrafanaClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteWorkspace(WS);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GrafanaApiError);
    const apiError = caught as GrafanaApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new GrafanaClient({ fetch, maxRetries: 1 });

    await expect(client.listVersions()).rejects.toBeInstanceOf(GrafanaApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GrafanaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeWorkspaceConfiguration(WS)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GrafanaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.createWorkspaceApiKey(WS, { keyName: "k", keyRole: "ADMIN", secondsToLive: 60 })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/workspaces")).toBe(`${BASE}/workspaces`);
  });

  test("path parameters are encoded so they cannot escape their segment", () => {
    const client = createClient();
    const url = new URL(client.buildUrl(`/workspaces/${encodeURIComponent("../../admin")}/licenses`));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/workspaces/..%2F..%2Fadmin/licenses");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = endpoint.path.replace(/\{[^}]+\}/g, "x").replace(/#.*$/, "");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(concrete);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 19 unique operations covering all OpenAPI methods", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(19);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST", "PUT"]);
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

  test("tool names are unique and match their operationId", () => {
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    const operationIds = new Set<string>(SDK_ENDPOINTS.map((e) => e.operationId));
    for (const name of names) {
      expect(operationIds.has(name)).toBe(true);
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
    expect(findTool("DescribeWorkspace")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeWorkspace")?.inputSchema.safeParse({ workspaceId: WS }).success).toBe(
      true
    );
    expect(findTool("DescribeWorkspace")?.inputSchema.safeParse({ workspaceId: "bad" }).success).toBe(
      false
    );
    expect(findTool("ListWorkspaces")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: "arn", tagKeys: [] }).success
    ).toBe(false);
    expect(
      findTool("CreateWorkspace")?.inputSchema.safeParse({ accountAccessType: "CURRENT_ACCOUNT" })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "obs" } }));
    const client = new GrafanaClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.team).toBe("obs");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GrafanaClient({ fetch });

    await expect(callTool("DescribeWorkspace", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
