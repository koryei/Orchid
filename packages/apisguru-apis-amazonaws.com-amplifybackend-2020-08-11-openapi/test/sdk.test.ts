import { describe, expect, test } from "bun:test";
import {
  AmplifyBackendApiError,
  AmplifyBackendClient,
  SDK_ENDPOINTS,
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

const BASE = "https://amplifybackend.us-east-1.amazonaws.com";
const APP = "d1abcdefghijkl";
const ENV = "dev";

describe("AmplifyBackendClient", () => {
  test("createBackend POSTs JSON to /backend", async () => {
    const { fetch, calls } = mockFetch(() => json({ AppId: APP, JobId: "job-1" }));
    const client = new AmplifyBackendClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 test" } });

    const res = await client.createBackend({ appId: APP, appName: "myapp", backendEnvironmentName: ENV });

    expect(res.AppId).toBe(APP);
    expect(res.JobId).toBe("job-1");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/backend`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.appId).toBe(APP);
    expect(sent.appName).toBe("myapp");
  });

  test("cloneBackend interpolates and URL-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ BackendEnvironmentName: "prod" }));
    const client = new AmplifyBackendClient({ fetch });

    const res = await client.cloneBackend("app/1", "env 2", { targetEnvironmentName: "prod" });

    expect(res.BackendEnvironmentName).toBe("prod");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/backend/app%2F1/environments/env%202/clone`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).targetEnvironmentName).toBe("prod");
  });

  test("getBackendJob uses GET with all three path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "job-9", Status: "SUCCEED" }));
    const client = new AmplifyBackendClient({ fetch });

    const res = await client.getBackendJob(APP, ENV, "job-9");

    expect(res.Status).toBe("SUCCEED");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/backend/${APP}/job/${ENV}/job-9`);
  });

  test("listBackendJobs forwards MaxResults and NextToken as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Jobs: [], NextToken: "t2" }));
    const client = new AmplifyBackendClient({ fetch });

    const res = await client.listBackendJobs(APP, ENV, { maxResults: 5 }, { MaxResults: "5", NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe(`/backend/${APP}/job/${ENV}`);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
  });

  test("getToken sends GET without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ChallengeCode: "123456", SessionId: "s1" }));
    const client = new AmplifyBackendClient({ fetch });

    const res = await client.getToken(APP, "s1");

    expect(res.ChallengeCode).toBe("123456");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(`${BASE}/backend/${APP}/challenge/s1`);
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ IsSuccess: true });
    });
    const client = new AmplifyBackendClient({ fetch, maxRetries: 2 });

    const res = await client.deleteToken(APP, "s1");

    expect(res.IsSuccess).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("throws AmplifyBackendApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "Bad request", __type: "BadRequestException" }, 400)
    );
    const client = new AmplifyBackendClient({ fetch });

    let caught: unknown;
    try {
      await client.getBackend(APP);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AmplifyBackendApiError);
    const apiError = caught as AmplifyBackendApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).__type).toBe("BadRequestException");
    expect(calls).toHaveLength(1);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (_call: RecordedCall): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = new AmplifyBackendClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getBackendJob(APP, ENV, "job-1")).rejects.toThrow();
  });

  test("buildUrl rejects a missing path parameter and a foreign protocol", () => {
    const client = new AmplifyBackendClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/backend/{appId}", { appId: "x" })).toBe("https://example.test/api/backend/x");
    expect(() => client.buildUrl("/backend/{appId}")).toThrow(/Missing required path parameter/);
    const fileClient = new AmplifyBackendClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/backend")).toThrow(/Unsupported protocol/);
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AmplifyBackendClient({ fetch });

    await expect(client.getBackend(APP, {}, { headers: { "X-Evil": "a\r\nInjected: 1" } })).rejects.toThrow(
      /CRLF/
    );
    expect(calls).toHaveLength(0);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 31 unique operations matching the OpenAPI surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(31);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(keys.has("POST /backend")).toBe(true);
    expect(keys.has("GET /backend/{appId}/job/{backendEnvironmentName}/{jobId}")).toBe(true);
    expect(keys.has("POST /backend/{appId}/job/{backendEnvironmentName}/{jobId}")).toBe(true);
  });

  test("every declared endpoint has a corresponding client method", () => {
    const client = new AmplifyBackendClient();
    const methodNames = new Set(
      Object.getOwnPropertyNames(Object.getPrototypeOf(client)).filter(
        (name) => name !== "constructor" && !name.startsWith("_")
      )
    );
    for (const endpoint of SDK_ENDPOINTS) {
      const camel = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
      expect(methodNames.has(camel)).toBe(true);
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
    expect(findTool("getBackend")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getBackend")?.inputSchema.safeParse({ appId: APP }).success).toBe(true);
    expect(findTool("deleteBackendStorage")?.inputSchema.safeParse({ appId: APP, backendEnvironmentName: ENV, resourceName: "r", serviceName: "S4" }).success).toBe(false);
    expect(findTool("deleteBackendStorage")?.inputSchema.safeParse({ appId: APP, backendEnvironmentName: ENV, resourceName: "r", serviceName: "S3" }).success).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ AppName: "myapp", BackendEnvironmentList: ["dev"] }));
    const client = new AmplifyBackendClient({ fetch });

    const res = await callTool("getBackend", { appId: APP }, client);

    expect((res as JsonObject).AppName).toBe("myapp");
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/backend/${APP}/details`);
    expect(call.method).toBe("POST");
  });

  test("handler posts the validated body for a mutating tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ JobId: "job-2" }));
    const client = new AmplifyBackendClient({ fetch });

    await callTool("cloneBackend", { appId: APP, backendEnvironmentName: ENV, targetEnvironmentName: "prod" }, client);

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/backend/${APP}/environments/${ENV}/clone`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.targetEnvironmentName).toBe("prod");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AmplifyBackendClient({ fetch });

    await expect(callTool("getBackend", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
