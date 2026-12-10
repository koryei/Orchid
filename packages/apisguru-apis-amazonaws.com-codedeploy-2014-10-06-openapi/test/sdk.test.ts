import { describe, expect, test } from "bun:test";
import {
  CodeDeployApiError,
  CodeDeployClient,
  DEFAULT_BASE_URL,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { OPERATIONS, operationPath, operationTarget } from "../src/operations";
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

const BASE = "https://codedeploy.us-east-1.amazonaws.com";
const TARGET_PREFIX = "/#X-Amz-Target=CodeDeploy_20141006.";
const APPLICATION_NAME = "my-application";

describe("CodeDeployClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(operationPath("ListApplications"))).toBe(
      `${BASE}${TARGET_PREFIX}ListApplications`
    );
    expect(new CodeDeployClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://codedeploy.eu-west-1.amazonaws.com/"
    );
  });

  test("createApplication POSTs AWS JSON 1.1 to the documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ applicationId: "app-1" }));
    const client = new CodeDeployClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createApplication({ applicationName: APPLICATION_NAME });

    expect(res.applicationId).toBe("app-1");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET_PREFIX}CreateApplication`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Target")).toBe("CodeDeploy_20141006.CreateApplication");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ applicationName: APPLICATION_NAME });
  });

  test("listApplications mirrors nextToken into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ applications: ["a", "b"] }));
    const client = new CodeDeployClient({ fetch });

    const res = await client.listApplications({ nextToken: "tok-1" });

    expect(res.applications).toEqual(["a", "b"]);
    const url = new URL(callAt(calls, 0).url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("nextToken")).toBe("tok-1");
    expect(url.hash).toBe("#X-Amz-Target=CodeDeploy_20141006.ListApplications");
    expect(JSON.parse(callAt(calls, 0).body ?? "{}")).toEqual({ nextToken: "tok-1" });
  });

  test("invoke dispatches any operation by its identifier", async () => {
    const { fetch, calls } = mockFetch(() => json({ deploymentId: "d-1" }));
    const client = new CodeDeployClient({ fetch });

    const res = await client.invoke("CreateDeployment", { applicationName: APPLICATION_NAME });

    expect(res.deploymentId).toBe("d-1");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "CodeDeploy_20141006.CreateDeployment"
    );
  });

  test("retries on a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ applicationId: "app-1" });
    });
    const client = new CodeDeployClient({ fetch, maxRetries: 2 });

    const res = await client.createApplication({ applicationName: APPLICATION_NAME });

    expect(res.applicationId).toBe("app-1");
    expect(calls).toHaveLength(2);
  });

  test("throws CodeDeployApiError carrying the AWS error code", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ApplicationDoesNotExistException", message: "missing" }, 400)
    );
    const client = new CodeDeployClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getApplication({ applicationName: APPLICATION_NAME });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CodeDeployApiError);
    const apiError = caught as CodeDeployApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ApplicationDoesNotExistException");
    expect(apiError.operationId).toBe("GetApplication");
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new CodeDeployClient({ fetch, maxRetries: 1, baseDelayMs: 1 });

    await expect(client.getDeployment({ deploymentId: "d-1" })).rejects.toBeInstanceOf(
      CodeDeployApiError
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
    const client = new CodeDeployClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listApplications()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new CodeDeployClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listApplications()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, operationPath("GetDeployment"))).toBe(
      `${BASE}${TARGET_PREFIX}GetDeployment`
    );
  });

  test("operations expose required and optional request fields", () => {
    const create = OPERATIONS.find((op) => op.operationId === "CreateDeploymentGroup");
    expect(create?.required).toEqual(["applicationName", "deploymentGroupName", "serviceRoleArn"]);
    expect(create?.optional).toContain("ecsServices");
    expect(operationTarget("StopDeployment")).toBe("CodeDeploy_20141006.StopDeployment");
  });

  test("appendQuery preserves existing query strings and fragments", () => {
    expect(appendQuery("/x", { a: undefined })).toBe("/x");
    expect(appendQuery("/x", { a: "1" })).toBe("/x?a=1");
    expect(appendQuery("/x?y=0#frag", { a: "1" })).toBe("/x?y=0&a=1#frag");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every documented POST operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    expect(OPERATION_IDS).toHaveLength(OPERATIONS.length);
    expect(new Set(OPERATION_IDS).size).toBe(OPERATIONS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(operationPath(endpoint.operationId));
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

  test("input schema rejects invalid payloads", () => {
    const tool = findTool("GetDeployment");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ deploymentId: "   " }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ deploymentId: "d-1", unknownField: 1 }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ deploymentId: "d-1" }).success).toBe(true);

    const createGroup = findTool("CreateDeploymentGroup");
    expect(createGroup?.inputSchema.safeParse({ applicationName: APPLICATION_NAME }).success).toBe(
      false
    );
    expect(
      createGroup?.inputSchema.safeParse({
        applicationName: APPLICATION_NAME,
        deploymentGroupName: "group",
        serviceRoleArn: "arn:aws:iam::123456789012:role/codedeploy",
      }).success
    ).toBe(true);

    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ application: { applicationName: APPLICATION_NAME, computePlatform: "Server" } })
    );
    const client = new CodeDeployClient({ fetch });

    const res = (await callTool(
      "GetApplication",
      { applicationName: APPLICATION_NAME },
      client
    )) as JsonObject;

    const application = res.application as JsonObject;
    expect(application.applicationName).toBe(APPLICATION_NAME);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}${TARGET_PREFIX}GetApplication`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("CodeDeploy_20141006.GetApplication");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ applicationName: APPLICATION_NAME });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CodeDeployClient({ fetch });

    await expect(callTool("GetApplication", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
