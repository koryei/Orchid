import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  DetectiveApiError,
  DetectiveClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  expandPath,
  resolveSameOrigin,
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

const BASE = "https://api.detective.us-east-1.amazonaws.com";
const GRAPH_ARN = "arn:aws:detective:us-east-1:123456789012:graph:3512c2bf42d5e9b2ea1c3a8e5d0f7b61";

describe("DetectiveClient", () => {
  test("defaults to the regional base URL and resolves paths same-origin", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/graph")).toBe(`${BASE}/graph`);
    expect(resolveSameOrigin(BASE, "/graphs/list")).toBe(`${BASE}/graphs/list`);
  });

  test("createGraph POSTs the tag map to the graph path", async () => {
    const { fetch, calls } = mockFetch(() => json({ GraphArn: GRAPH_ARN }));
    const client = new DetectiveClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createGraph({ Tags: { env: "prod" } });

    expect(res.GraphArn).toBe(GRAPH_ARN);
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/graph`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ Tags: { env: "prod" } });
  });

  test("listMembers sends pagination fields in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ MemberDetails: [{ AccountId: "123456789012" }] }));
    const client = new DetectiveClient({ fetch });

    const res = await client.listMembers({ GraphArn: GRAPH_ARN, MaxResults: 5, NextToken: "n1" });

    expect(res.MemberDetails?.[0]?.AccountId).toBe("123456789012");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/graph/members/list`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      GraphArn: GRAPH_ARN,
      MaxResults: 5,
      NextToken: "n1",
    });
  });

  test("listTagsForResource expands the ARN path without escaping colons", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: { team: "sec" } }));
    const client = new DetectiveClient({ fetch });

    const res = await client.listTagsForResource(GRAPH_ARN);

    expect(res.Tags).toEqual({ team: "sec" });
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${GRAPH_ARN}`);
  });

  test("untagResource repeats the tagKeys query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new DetectiveClient({ fetch });

    const res = await client.untagResource(GRAPH_ARN, ["a", "b"]);

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/tags/${GRAPH_ARN}?tagKeys=a&tagKeys=b#tagKeys`);
    expect(call.body).toBeUndefined();
  });

  test("acceptInvitation issues a PUT with the graph ARN body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new DetectiveClient({ fetch });

    await client.acceptInvitation({ GraphArn: GRAPH_ARN });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/invitation`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ GraphArn: GRAPH_ARN });
  });

  test("disableOrganizationAdminAccount posts with no request body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new DetectiveClient({ fetch });

    await client.disableOrganizationAdminAccount();

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/orgs/disableAdminAccount`);
    expect(call.body).toBeUndefined();
    expect(call.headers.get("Content-Type")).toBeNull();
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ GraphList: [{ Arn: GRAPH_ARN }] });
    });
    const client = new DetectiveClient({ fetch, maxRetries: 2 });

    const res = await client.listGraphs();

    expect(res.GraphList?.[0]?.Arn).toBe(GRAPH_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws DetectiveApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad input" }, 400));
    const client = new DetectiveClient({ fetch });

    let caught: unknown;
    try {
      await client.getMembers({ GraphArn: GRAPH_ARN, AccountIds: ["123456789012"] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DetectiveApiError);
    expect((caught as DetectiveApiError).status).toBe(400);
    expect(((caught as DetectiveApiError).body as JsonObject).message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new DetectiveClient({ fetch, maxRetries: 1 });

    await expect(client.listInvitations()).rejects.toBeInstanceOf(DetectiveApiError);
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
    const client = new DetectiveClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listGraphs()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("every declared endpoint path stays on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const expanded = endpoint.path.replace(/\{[A-Za-z0-9_]+\}/g, "X1");
      const url = new URL(client.buildUrl(expanded));
      expect(url.origin).toBe(BASE);
    }
  });

  test("appendQuery and expandPath handle edge cases", () => {
    expect(appendQuery("/a", {})).toBe("/a");
    expect(appendQuery("/a", { b: undefined })).toBe("/a");
    expect(appendQuery("/a#H", { b: "1" })).toBe("/a?b=1#H");
    expect(appendQuery("/a?x=0#H", { b: "1" })).toBe("/a?x=0&b=1#H");
    expect(appendQuery("/a", { list: ["1", "2"] })).toBe("/a?list=1&list=2");
    expect(expandPath("/d/{Id}/c", { Id: "a b" })).toBe("/d/a%20b/c");
    expect(expandPath("/t/{Arn}", { Arn: "arn:aws:x" }, ":")).toBe("/t/arn:aws:x");
    expect(() => expandPath("/d/{Id}", {})).toThrow(/missing path parameter/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 24 unique operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(24);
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
    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);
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
    expect(findTool("GetMembers")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetMembers")?.inputSchema.safeParse({ GraphArn: GRAPH_ARN, AccountIds: ["123456789012"] })
        .success
    ).toBe(true);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ ResourceArn: "nope" }).success).toBe(
      false
    );
    expect(
      findTool("UpdateDatasourcePackages")?.inputSchema.safeParse({
        GraphArn: GRAPH_ARN,
        DatasourcePackages: ["NOT_A_PACKAGE"],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ GraphList: [{ Arn: GRAPH_ARN }] }));
    const client = new DetectiveClient({ fetch });

    const res = await callTool("ListGraphs", { MaxResults: 2 }, client);

    const graphs = (res as JsonObject).GraphList as JsonObject[];
    expect(graphs[0]?.Arn).toBe(GRAPH_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/graphs/list`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({ MaxResults: 2 });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DetectiveClient({ fetch });

    await expect(callTool("AcceptInvitation", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
