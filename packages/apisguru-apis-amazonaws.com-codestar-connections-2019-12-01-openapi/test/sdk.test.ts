import { describe, expect, test } from "bun:test";
import {
  CodeStarConnectionsApiError,
  CodeStarConnectionsClient,
  DEFAULT_BASE_URL,
  OPERATIONS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
  operationPath,
  targetFor,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools, missingOperations } from "../src/mcp";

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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://codestar-connections.us-east-1.amazonaws.com";
const CONNECTION_ARN = "arn:aws:codestar-connections:us-east-1:123456789012:connection/abc";
const HOST_ARN = "arn:aws:codestar-connections:us-east-1:123456789012:host/xyz";

describe("CodeStarConnectionsClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new CodeStarConnectionsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://codestar-connections.eu-west-1.amazonaws.com/"
    );
  });

  test("listConnections POSTs JSON 1.1 with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Connections: [
          { ConnectionName: "gh", ConnectionArn: CONNECTION_ARN, ProviderType: "GitHub" },
        ],
        NextToken: "t2",
      })
    );
    const client = new CodeStarConnectionsClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.listConnections({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.Connections?.[0]?.ProviderType).toBe("GitHub");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/?MaxResults=5&NextToken=t1`);
    expect(call.headers.get("X-Amz-Target")).toBe(
      `${SERVICE_TARGET_PREFIX}.ListConnections`
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.MaxResults).toBe(5);
  });

  test("createConnection sends the provider type, name and tags", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ConnectionArn: CONNECTION_ARN, Tags: [{ Key: "env", Value: "prod" }] })
    );
    const client = new CodeStarConnectionsClient({ fetch });

    const res = await client.createConnection({
      ConnectionName: "gh",
      ProviderType: "GitHub",
      Tags: [{ Key: "env", Value: "prod" }],
    });

    expect(res.ConnectionArn).toBe(CONNECTION_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.CreateConnection`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ConnectionName).toBe("gh");
    expect(sent.ProviderType).toBe("GitHub");
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Name: "gh-host", Status: "AVAILABLE" });
    });
    const client = new CodeStarConnectionsClient({ fetch, maxRetries: 2 });

    const res = await client.getHost({ HostArn: HOST_ARN });

    expect(res.Status).toBe("AVAILABLE");
    expect(calls).toHaveLength(2);
  });

  test("throws CodeStarConnectionsApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing" }, 400)
    );
    const client = new CodeStarConnectionsClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteConnection({ ConnectionArn: CONNECTION_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeStarConnectionsApiError);
    const apiError = caught as CodeStarConnectionsApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeStarConnectionsClient({ fetch, maxRetries: 1 });

    await expect(client.listHosts({})).rejects.toBeInstanceOf(CodeStarConnectionsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeStarConnectionsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getConnection({ ConnectionArn: CONNECTION_ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeStarConnectionsClient({ fetch, maxRetries: 0 });
    controller.abort();

    await expect(
      client.tagResource(
        { ResourceArn: CONNECTION_ARN, Tags: [{ Key: "k", Value: "v" }] },
        { signal: controller.signal }
      )
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("handles an empty 200 body as undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new CodeStarConnectionsClient({ fetch });

    const res = await client.untagResource({ ResourceArn: CONNECTION_ARN, TagKeys: ["env"] });

    expect(res).toBeUndefined();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 12 unique POST operations matching the OpenAPI paths", () => {
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(OPERATIONS).toHaveLength(12);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(12);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(operationPath(endpoint.operationId));
      expect(endpoint.path).toBe(`/#X-Amz-Target=${targetFor(endpoint.operationId)}`);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
      expect(url.hash).toBe(`#X-Amz-Target=${targetFor(endpoint.operationId)}`);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(missingOperations()).toEqual([]);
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
    expect(findTool("GetConnection")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetConnection")?.inputSchema.safeParse({ ConnectionArn: CONNECTION_ARN }).success
    ).toBe(true);
    expect(findTool("ListConnections")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(
      false
    );
    expect(
      findTool("CreateConnection")?.inputSchema.safeParse({
        ConnectionName: "gh",
        ProviderType: "Subversion",
      }).success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({
        ResourceArn: CONNECTION_ARN,
        Tags: [{ Key: "env" }],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Connection: { ConnectionName: "gh", ConnectionStatus: "AVAILABLE" } })
    );
    const client = new CodeStarConnectionsClient({ fetch });

    const res = await callTool("GetConnection", { ConnectionArn: CONNECTION_ARN }, client);

    const connection = (res as { Connection?: { ConnectionName?: string } }).Connection;
    expect(connection?.ConnectionName).toBe("gh");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe(`${SERVICE_TARGET_PREFIX}.GetConnection`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeStarConnectionsClient({ fetch });

    await expect(callTool("GetHost", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
