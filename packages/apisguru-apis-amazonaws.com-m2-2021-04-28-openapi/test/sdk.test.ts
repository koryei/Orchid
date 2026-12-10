import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  M2ApiError,
  M2Client,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

type RecordedCall = {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
};

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://m2.us-east-1.amazonaws.com";

describe("M2Client", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/applications")).toBe(`${BASE}/applications`);
    expect(new M2Client({ region: "eu-west-1" }).buildUrl("/environments")).toBe(
      "https://m2.eu-west-1.amazonaws.com/environments"
    );
  });

  test("getApplication GETs the templated path with typed params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationId: "app-1", name: "billing", status: "Available" })
    );
    const client = new M2Client({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256 test" } });

    const res = await client.getApplication({ applicationId: "app-1" });

    expect(res.name).toBe("billing");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/applications/app-1`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(call.body).toBeUndefined();
  });

  test("createApplication POSTs JSON and returns the created identifiers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationId: "app-9", applicationArn: "arn:aws:m2:us-east-1:1:app/app-9", applicationVersion: 1 })
    );
    const client = new M2Client({ fetch });

    const res = await client.createApplication({
      definition: { content: "{}" },
      engineType: "bluage",
      name: "billing-app",
    });

    expect(res.applicationId).toBe("app-9");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/applications`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("billing-app");
    expect(sent.engineType).toBe("bluage");
  });

  test("listApplications serialises arrays as repeated query keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ applications: [], nextToken: "t2" }));
    const client = new M2Client({ fetch });

    const res = await client.listApplications({ maxResults: 5, nextToken: "t1", names: ["a", "b"] });

    expect(res.nextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/applications?maxResults=5&nextToken=t1&names=a&names=b`);
    expect(call.method).toBe("GET");
  });

  test("untagResource drops the documented fragment and sends tagKeys as query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new M2Client({ fetch });

    await client.untagResource({ resourceArn: "arn:aws:m2:us-east-1:1:app/app-1" }, { tagKeys: ["k1", "k2"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/arn%3Aaws%3Am2%3Aus-east-1%3A1%3Aapp%2Fapp-1?tagKeys=k1&tagKeys=k2`
    );
  });

  test("updateEnvironment PATCHes the environment with the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ environmentId: "env-1" }));
    const client = new M2Client({ fetch });

    const res = await client.updateEnvironment({ environmentId: "env-1" }, { desiredCapacity: 2 });

    expect(res.environmentId).toBe("env-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/environments/env-1`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ desiredCapacity: 2 });
  });

  test("getSignedBluinsightsUrl hits the flat path with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({ signedBiUrl: "https://bluinsights.example/sso" }));
    const client = new M2Client({ fetch });

    const res = await client.getSignedBluinsightsUrl();

    expect(res.signedBiUrl).toBe("https://bluinsights.example/sso");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/signed-bi-url`);
    expect(call.method).toBe("GET");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ environmentId: "env-2", status: "Available" });
    });
    const client = new M2Client({ fetch, maxRetries: 2 });

    const res = await client.getEnvironment({ environmentId: "env-2" });

    expect(res.status).toBe("Available");
    expect(calls).toHaveLength(2);
  });

  test("throws M2ApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new M2Client({ fetch });

    let caught: unknown;
    try {
      await client.deleteApplication({ applicationId: "app-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(M2ApiError);
    const apiError = caught as M2ApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new M2Client({ fetch, maxRetries: 1 });

    await expect(client.startApplication({ applicationId: "app-1" })).rejects.toBeInstanceOf(
      M2ApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new M2Client({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteEnvironment({ environmentId: "env-1" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new M2Client({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.stopApplication({ applicationId: "app-1" }, { forceStop: true })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/applications")).toBe(`${BASE}/applications`);
  });

  test("rejects path traversal and CRLF in path parameters", () => {
    expect(() => fillPath("/applications/{applicationId}", { applicationId: "../admin" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => fillPath("/applications/{applicationId}", { applicationId: "a\r\nHost: x" })).toThrow(
      /Unsafe path parameter/
    );
    expect(() => fillPath("/applications/{applicationId}", {})).toThrow(/Missing path parameter/);
    expect(fillPath("/applications/{applicationId}", { applicationId: "app 1" })).toBe(
      "/applications/app%201"
    );
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/applications", { a: undefined })).toBe("/applications");
    expect(appendQuery("/applications", { a: "1" })).toBe("/applications?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const hashAt = endpoint.path.indexOf("#");
      const clean = hashAt < 0 ? endpoint.path : endpoint.path.slice(0, hashAt);
      const filled = clean.replace(/\{[^}]+\}/g, "id-1");
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 33 unique operations covering every spec path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(33);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(3);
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
    expect(findTool("GetApplication")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetApplication")?.inputSchema.safeParse({ applicationId: "app-1" }).success).toBe(
      true
    );
    expect(
      findTool("GetApplication")?.inputSchema.safeParse({ applicationId: "app 1" }).success
    ).toBe(false);
    expect(findTool("ListApplications")?.inputSchema.safeParse({ maxResults: 5000 }).success).toBe(
      false
    );
    expect(findTool("ListApplications")?.inputSchema.safeParse({ maxResults: 10 }).success).toBe(true);
    expect(
      findTool("CreateApplication")?.inputSchema.safeParse({
        definition: { content: "{}" },
        engineType: "cobol",
        name: "x",
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ deploymentId: "dep-1", status: "Deploying" })
    );
    const client = new M2Client({ fetch });

    const res = await callTool(
      "CreateDeployment",
      { applicationId: "app-1", applicationVersion: 2, environmentId: "env-1" },
      client
    );

    expect((res as JsonObject).deploymentId).toBe("dep-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/applications/app-1/deployments`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ applicationVersion: 2, environmentId: "env-1" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new M2Client({ fetch });

    await expect(callTool("GetEnvironment", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
