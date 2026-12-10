import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  EmrServerlessApiError,
  EmrServerlessClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { buildUrl, fillPath, sanitizeHeaderValue, wirePath } from "../src/http";
import { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "../src/mcp";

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

const BASE = "https://emr-serverless.us-east-1.amazonaws.com";
const APP = "00f1abcd2efg3hij";
const RUN = "00f2abcd2efg3hij";
const APP_ARN = `arn:aws:emr-serverless:us-east-1:123456789012:/applications/${APP}`;
const ROLE = "arn:aws:iam::123456789012:role/EMRServerlessRole";

describe("EmrServerlessClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/applications")).toBe(`${BASE}/applications`);
    expect(new EmrServerlessClient({ region: "eu-west-1" }).buildUrl("/applications")).toBe(
      "https://emr-serverless.eu-west-1.amazonaws.com/applications"
    );
  });

  test("createApplication POSTs the JSON body to the collection path", async () => {
    const { fetch, calls } = mockFetch(() => json({ applicationId: APP, arn: APP_ARN }));
    const client = new EmrServerlessClient({ fetch });

    const res = await client.createApplication({
      name: "analytics",
      releaseLabel: "emr-6.9.0",
      type: "Spark",
      clientToken: "token-1",
      tags: { team: "data" },
      autoStopConfiguration: { enabled: true, idleTimeoutMinutes: 15 },
    });

    expect(res.applicationId).toBe(APP);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/applications`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      name: "analytics",
      releaseLabel: "emr-6.9.0",
      type: "Spark",
      clientToken: "token-1",
      tags: { team: "data" },
      autoStopConfiguration: { enabled: true, idleTimeoutMinutes: 15 },
    });
  });

  test("listJobRuns encodes path params and repeats array query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobRuns: [], nextToken: "tok-2" }));
    const client = new EmrServerlessClient({ fetch });

    const res = await client.listJobRuns({
      applicationId: APP,
      states: ["RUNNING", "SUCCESS"],
      maxResults: 5,
      nextToken: "tok-1",
      createdAtAfter: "2024-01-01T00:00:00Z",
    });

    expect(res.nextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/applications/${APP}/jobruns`);
    expect(url.searchParams.getAll("states")).toEqual(["RUNNING", "SUCCESS"]);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
    expect(url.searchParams.get("createdAtAfter")).toBe("2024-01-01T00:00:00Z");
    expect(call.body).toBeUndefined();
  });

  test("cancelJobRun issues a DELETE against the job run resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ applicationId: APP, jobRunId: RUN }));
    const client = new EmrServerlessClient({ fetch });

    const res = await client.cancelJobRun({ applicationId: APP, jobRunId: RUN });

    expect(res.jobRunId).toBe(RUN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/applications/${APP}/jobruns/${RUN}`);
  });

  test("updateApplication PATCHes the resource path with the body minus the id", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ application: { applicationId: APP, state: "STARTED" } })
    );
    const client = new EmrServerlessClient({ fetch });

    const res = await client.updateApplication({
      applicationId: APP,
      clientToken: "token-2",
      releaseLabel: "emr-7.0.0",
    });

    expect(res.application.state).toBe("STARTED");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.url).toBe(`${BASE}/applications/${APP}`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      clientToken: "token-2",
      releaseLabel: "emr-7.0.0",
    });
  });

  test("startJobRun posts to the job runs collection with the path id", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applicationId: APP, jobRunId: RUN, arn: `${APP_ARN}/jobruns/${RUN}` })
    );
    const client = new EmrServerlessClient({ fetch });

    const res = await client.startJobRun({
      applicationId: APP,
      clientToken: "token-3",
      executionRoleArn: ROLE,
    });

    expect(res.jobRunId).toBe(RUN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/applications/${APP}/jobruns`);
    expect(JSON.parse(call.body ?? "{}") as JsonObject).toEqual({
      clientToken: "token-3",
      executionRoleArn: ROLE,
    });
  });

  test("startApplication and stopApplication post to their action paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EmrServerlessClient({ fetch });

    await client.startApplication({ applicationId: APP });
    await client.stopApplication({ applicationId: APP });

    expect(callAt(calls, 0).url).toBe(`${BASE}/applications/${APP}/start`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/applications/${APP}/stop`);
    expect(callAt(calls, 0).method).toBe("POST");
    expect(callAt(calls, 1).method).toBe("POST");
  });

  test("untagResource drops the converter selector and sends tagKeys as query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EmrServerlessClient({ fetch });

    await client.untagResource({ resourceArn: APP_ARN, tagKeys: ["team", "env"] });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(APP_ARN)}`);
    expect(url.hash).toBe("");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["team", "env"]);
  });

  test("getDashboardForJobRun returns the presigned url", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ url: "https://example.com/dashboard/abc" })
    );
    const client = new EmrServerlessClient({ fetch });

    const res = await client.getDashboardForJobRun({ applicationId: APP, jobRunId: RUN });

    expect(res.url).toBe("https://example.com/dashboard/abc");
    expect(callAt(calls, 0).url).toBe(`${BASE}/applications/${APP}/jobruns/${RUN}/dashboard`);
  });

  test("retries a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ tags: { team: "data" } });
    });
    const client = new EmrServerlessClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForResource({ resourceArn: APP_ARN });

    expect(res.tags?.["team"]).toBe("data");
    expect(calls).toHaveLength(2);
  });

  test("throws EmrServerlessApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "bad id", code: "ValidationException" }, 400)
    );
    const client = new EmrServerlessClient({ fetch });

    let caught: unknown;
    try {
      await client.getApplication({ applicationId: APP });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EmrServerlessApiError);
    const apiError = caught as EmrServerlessApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ValidationException");
    expect((apiError.body as JsonObject).message).toBe("bad id");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new EmrServerlessClient({ fetch, maxRetries: 1 });

    await expect(client.deleteApplication({ applicationId: APP })).rejects.toBeInstanceOf(
      EmrServerlessApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the request exceeds the configured timeout", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EmrServerlessClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getJobRun({ applicationId: APP, jobRunId: RUN })).rejects.toThrow();
  });

  test("respects an externally aborted signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EmrServerlessClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.startApplication({ applicationId: APP })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() =>
      client.buildUrl("/applications/{applicationId}", { applicationId: "..%2f.." })
    ).toThrow(/Unsafe path parameter/);
    expect(() => client.buildUrl("/applications/{applicationId}")).toThrow(
      /Missing required path parameter/
    );
  });

  test("every SDK endpoint resolves on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(
        client.buildUrl(endpoint.path, {
          applicationId: APP,
          jobRunId: RUN,
          resourceArn: APP_ARN,
        })
      );
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("http helpers", () => {
  test("wirePath strips the converter selector", () => {
    expect(wirePath("/tags/{resourceArn}#tagKeys")).toBe("/tags/{resourceArn}");
    expect(wirePath("/applications")).toBe("/applications");
  });

  test("fillPath percent-encodes path values", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: APP_ARN })).toBe(
      `/tags/${encodeURIComponent(APP_ARN)}`
    );
  });

  test("buildUrl appends query values and rejects unsupported protocols", () => {
    expect(buildUrl(BASE, "/applications", {}, { maxResults: 2, nextToken: undefined })).toBe(
      `${BASE}/applications?maxResults=2`
    );
    expect(() => buildUrl("ftp://example.com", "/x")).toThrow(/Unsupported protocol/);
  });

  test("sanitizeHeaderValue blocks CRLF injection", () => {
    expect(sanitizeHeaderValue("Authorization", "Bearer abc")).toBe("Bearer abc");
    expect(() => sanitizeHeaderValue("Authorization", "abc\r\nX-Evil: 1")).toThrow(/CRLF/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 15 operations of the specification exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(15);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "PATCH", "POST"]);
  });

  test("every endpoint has a non-empty operation id and leading-slash path", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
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
    expect(findTool("GetApplication")?.inputSchema.safeParse({ applicationId: APP }).success).toBe(
      true
    );
    expect(
      findTool("GetApplication")?.inputSchema.safeParse({ applicationId: "../etc" }).success
    ).toBe(false);
    expect(
      findTool("StartJobRun")?.inputSchema.safeParse({ applicationId: APP, clientToken: "t1" })
        .success
    ).toBe(false);
    expect(
      findTool("StartJobRun")?.inputSchema.safeParse({
        applicationId: APP,
        clientToken: "t1",
        executionRoleArn: ROLE,
      }).success
    ).toBe(true);
    expect(findTool("ListApplications")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(
      false
    );
    expect(findTool("TagResource")?.inputSchema.safeParse({ resourceArn: APP_ARN }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ applications: [{ id: APP, state: "STARTED" }], nextToken: "n1" })
    );
    const client = new EmrServerlessClient({ fetch });

    const res = await callTool(
      "ListApplications",
      { maxResults: 3, states: ["STARTED"] },
      client
    );

    const apps = (res as { applications?: Array<{ id?: string }> }).applications ?? [];
    expect(apps[0]?.id).toBe(APP);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe("/applications");
    expect(url.searchParams.get("maxResults")).toBe("3");
    expect(url.searchParams.get("states")).toBe("STARTED");
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EmrServerlessClient({ fetch });

    await expect(callTool("GetJobRun", { applicationId: APP }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names and exposes a shared client", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
    expect(getSharedClient()).toBe(getSharedClient());
  });
});
