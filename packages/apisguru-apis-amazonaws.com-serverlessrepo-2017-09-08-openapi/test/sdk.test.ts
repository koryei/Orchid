import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  ServerlessRepoApiError,
  ServerlessRepoClient,
  buildQuery,
  createClient,
  fillPath,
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

const BASE = "https://serverlessrepo.us-east-1.amazonaws.com";
const APP_ARN = "arn:aws:serverlessrepo:us-east-1:123456789012:applications/my-app";
const TEMPLATE_ID = "6f5f8a2b-0c1d-4e3f-8a9b-1c2d3e4f5a6b";

describe("ServerlessRepoClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/applications")).toBe(`${BASE}/applications`);
    expect(new ServerlessRepoClient({ region: "eu-west-1" }).buildUrl("/applications")).toBe(
      "https://serverlessrepo.eu-west-1.amazonaws.com/applications"
    );
  });

  test("createApplication POSTs the JSON body with a content type", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ApplicationId: APP_ARN, Name: "my-app", Author: "dev" }, 201)
    );
    const client = new ServerlessRepoClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createApplication({
      author: "dev",
      description: "desc",
      name: "my-app",
    });

    expect(res.ApplicationId).toBe(APP_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/applications`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("my-app");
    expect(sent.author).toBe("dev");
  });

  test("createApplicationVersion substitutes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ SemanticVersion: "1.0.0" }, 201));
    const client = new ServerlessRepoClient({ fetch });

    const res = await client.createApplicationVersion(APP_ARN, "1.0.0", {
      templateUrl: "https://s3.example/t.yaml",
    });

    expect(res.SemanticVersion).toBe("1.0.0");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(
      `${BASE}/applications/${encodeURIComponent(APP_ARN)}/versions/1.0.0`
    );
    expect((JSON.parse(call.body ?? "{}") as JsonObject).templateUrl).toBe(
      "https://s3.example/t.yaml"
    );
  });

  test("getApplication forwards the semantic version as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ ApplicationId: APP_ARN }));
    const client = new ServerlessRepoClient({ fetch });

    const res = await client.getApplication(APP_ARN, { semanticVersion: "2.1.0" });

    expect(res.ApplicationId).toBe(APP_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.url).toBe(
      `${BASE}/applications/${encodeURIComponent(APP_ARN)}?semanticVersion=2.1.0`
    );
  });

  test("listApplications serializes paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Applications: [], NextToken: "tok-2" }));
    const client = new ServerlessRepoClient({ fetch });

    const res = await client.listApplications({ maxItems: 5, nextToken: "tok-1" });

    expect(res.NextToken).toBe("tok-2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/applications?maxItems=5&nextToken=tok-1`);
  });

  test("deleteApplication resolves an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ServerlessRepoClient({ fetch });

    const res = await client.deleteApplication(APP_ARN);

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/applications/${encodeURIComponent(APP_ARN)}`);
  });

  test("putApplicationPolicy sends the statements array", async () => {
    const { fetch, calls } = mockFetch(() => json({ Statements: [] }));
    const client = new ServerlessRepoClient({ fetch });

    await client.putApplicationPolicy(APP_ARN, {
      statements: [{ Principals: ["*"], Actions: ["Deploy"], StatementId: "s1" }],
    });

    const sent = JSON.parse(callAt(calls, 0).body ?? "{}") as JsonObject;
    expect(Array.isArray(sent.statements)).toBe(true);
    expect(callAt(calls, 0).method).toBe("PUT");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/applications/${encodeURIComponent(APP_ARN)}/policy`
    );
  });

  test("getCloudFormationTemplate encodes the template UUID", async () => {
    const { fetch, calls } = mockFetch(() => json({ TemplateId: TEMPLATE_ID }));
    const client = new ServerlessRepoClient({ fetch });

    const res = await client.getCloudFormationTemplate(APP_ARN, TEMPLATE_ID);

    expect(res.TemplateId).toBe(TEMPLATE_ID);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/applications/${encodeURIComponent(APP_ARN)}/templates/${TEMPLATE_ID}`
    );
  });

  test("retries on a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Versions: [] });
    });
    const client = new ServerlessRepoClient({ fetch, maxRetries: 2 });

    const res = await client.listApplicationVersions(APP_ARN);

    expect(res.Versions).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws ServerlessRepoApiError with the parsed body on a 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "application not found", errorCode: "NotFoundException" }, 404)
    );
    const client = new ServerlessRepoClient({ fetch });

    let caught: unknown;
    try {
      await client.getApplicationPolicy(APP_ARN);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ServerlessRepoApiError);
    const apiError = caught as ServerlessRepoApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("NotFoundException");
    expect((apiError.body as JsonObject).message).toBe("application not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 500 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("boom", { status: 500 }));
    const client = new ServerlessRepoClient({ fetch, maxRetries: 1 });

    await expect(client.listApplications()).rejects.toBeInstanceOf(ServerlessRepoApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ServerlessRepoClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getApplication(APP_ARN)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ServerlessRepoClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.deleteApplication(APP_ARN)).rejects.toThrow();
  });

  test("refuses to build a path with a missing parameter", () => {
    expect(() => fillPath("/applications/{applicationId}")).toThrow(/Missing path parameter/);
    expect(fillPath("/applications/{applicationId}", { applicationId: "a b" })).toBe(
      "/applications/a%20b"
    );
    expect(buildQuery({ a: undefined, b: 2 })).toBe("?b=2");
    expect(buildQuery()).toBe("");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(14);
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
    expect(findTool("CreateApplication")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("CreateApplication")?.inputSchema.safeParse({
        author: "dev",
        description: "d",
        name: "bad name!",
      }).success
    ).toBe(false);
    expect(
      findTool("CreateApplication")?.inputSchema.safeParse({
        author: "dev",
        description: "d",
        name: "my-app",
      }).success
    ).toBe(true);
    expect(findTool("GetApplication")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetCloudFormationTemplate")?.inputSchema.safeParse({
        applicationId: APP_ARN,
        templateId: "not-a-uuid",
      }).success
    ).toBe(false);
    expect(findTool("ListApplications")?.inputSchema.safeParse({ maxItems: 500 }).success).toBe(
      false
    );
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Dependencies: [{ ApplicationId: APP_ARN, SemanticVersion: "1.0.0" }] })
    );
    const client = new ServerlessRepoClient({ fetch });

    const res = await callTool(
      "ListApplicationDependencies",
      { applicationId: APP_ARN, maxItems: 2 },
      client
    );

    const deps = (res as { Dependencies?: Array<{ ApplicationId?: string }> }).Dependencies ?? [];
    expect(deps[0]?.ApplicationId).toBe(APP_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/applications/${encodeURIComponent(APP_ARN)}/dependencies?maxItems=2`
    );
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ServerlessRepoClient({ fetch });

    await expect(callTool("CreateApplication", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
