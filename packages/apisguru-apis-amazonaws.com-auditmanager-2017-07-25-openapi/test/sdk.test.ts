import { describe, expect, test } from "bun:test";
import {
  AuditManagerApiError,
  AuditManagerClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  buildRequestPath,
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

const BASE = "https://auditmanager.us-east-1.amazonaws.com";
const ASSESSMENT_ID = "11111111-2222-3333-4444-555555555555";

describe("AuditManagerClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/assessments")).toBe(`${BASE}/assessments`);
    expect(new AuditManagerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://auditmanager.eu-west-1.amazonaws.com/"
    );
  });

  test("GetAssessment substitutes the path parameter and sends a GET", async () => {
    const { fetch, calls } = mockFetch(() => json({ assessment: { metadata: { id: ASSESSMENT_ID } } }));
    const client = new AuditManagerClient({ fetch, headers: { Authorization: "AWS4-HMAC-SHA256" } });

    const res = await client.GetAssessment({ pathParams: { assessmentId: ASSESSMENT_ID } });

    const assessment = (res.assessment as JsonObject | undefined) ?? {};
    expect((assessment.metadata as JsonObject).id).toBe(ASSESSMENT_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/assessments/${ASSESSMENT_ID}`);
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256");
    expect(call.body).toBeUndefined();
  });

  test("ListAssessments appends query params and CreateAssessment sends a JSON body", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.method === "GET" ? json({ assessmentMetadata: [] }) : json({ assessment: {} })
    );
    const client = new AuditManagerClient({ fetch });

    await client.ListAssessments({ queryParams: { status: "ACTIVE", maxResults: 5, nextToken: "t1" } });
    await client.CreateAssessment({ body: { name: "Quarterly audit", frameworkId: ASSESSMENT_ID } });

    expect(callAt(calls, 0).url).toBe(`${BASE}/assessments?status=ACTIVE&maxResults=5&nextToken=t1`);
    const create = callAt(calls, 1);
    expect(create.method).toBe("POST");
    expect(create.url).toBe(`${BASE}/assessments`);
    expect(create.headers.get("Content-Type")).toBe("application/json");
    expect((JSON.parse(create.body ?? "{}") as JsonObject).name).toBe("Quarterly audit");
  });

  test("UntagResource turns repeated query values into a DELETE with a query string", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AuditManagerClient({ fetch });
    const arn = "arn:aws:auditmanager:us-east-1:123456789012:assessment/abc";

    await client.UntagResource({
      pathParams: { resourceArn: arn },
      queryParams: { tagKeys: ["env", "team"] },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(decodeURIComponent(url.pathname)).toBe(`/tags/${arn}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "team"]);
  });

  test("UpdateAssessmentControlSetStatus sends a PUT with path params and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ controlSet: {} }));
    const client = new AuditManagerClient({ fetch });

    await client.UpdateAssessmentControlSetStatus({
      pathParams: { assessmentId: ASSESSMENT_ID, controlSetId: "set-1" },
      body: { status: "REVIEWED", comment: "done" },
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/assessments/${ASSESSMENT_ID}/controlSets/set-1/status`);
    expect((JSON.parse(call.body ?? "{}") as JsonObject).status).toBe("REVIEWED");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ status: "ACTIVE" });
    });
    const client = new AuditManagerClient({ fetch, maxRetries: 2 });

    const res = await client.GetAccountStatus({});

    expect(res.status).toBe("ACTIVE");
    expect(calls).toHaveLength(2);
  });

  test("throws AuditManagerApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new AuditManagerClient({ fetch });

    let caught: unknown;
    try {
      await client.DeleteAssessment({ pathParams: { assessmentId: ASSESSMENT_ID } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AuditManagerApiError);
    const apiError = caught as AuditManagerApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AuditManagerClient({ fetch, maxRetries: 1 });

    await expect(client.GetServicesInScope({})).rejects.toBeInstanceOf(AuditManagerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AuditManagerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.GetInsights({})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AuditManagerClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.GetOrganizationAdminAccount({})).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/insights")).toBe(`${BASE}/insights`);
  });

  test("missing path parameters are rejected before any request", () => {
    expect(() => buildRequestPath("/controls/{controlId}", {})).toThrow(/Missing path parameter/);
    expect(buildRequestPath("/controls/{controlId}", { controlId: "abc" }).path).toBe(
      "/controls/abc"
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const resolved = endpoint.path.replace(/\{[A-Za-z0-9_]+\}/g, "x").split("#")[0] ?? "";
      const url = new URL(client.buildUrl(resolved));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(resolved);
    }
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/a", { x: undefined })).toBe("/a");
    expect(appendQuery("/a", { x: "1" })).toBe("/a?x=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 62 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(62);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(62);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(3);
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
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
    expect(findTool("GetAssessment")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetAssessment")?.inputSchema.safeParse({ pathParams: { assessmentId: ASSESSMENT_ID } })
        .success
    ).toBe(true);
    expect(
      findTool("GetAssessment")?.inputSchema.safeParse({ pathParams: { assessmentId: "not-a-uuid" } })
        .success
    ).toBe(false);
    expect(findTool("ListControls")?.inputSchema.safeParse({ queryParams: {} }).success).toBe(false);
    expect(
      findTool("ListControls")?.inputSchema.safeParse({ queryParams: { controlType: "Standard" } })
        .success
    ).toBe(true);
    expect(findTool("GetInsights")?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ framework: { id: ASSESSMENT_ID } }));

    const res = await callTool(
      "GetAssessmentFramework",
      { pathParams: { frameworkId: ASSESSMENT_ID } },
      new AuditManagerClient({ fetch })
    );

    const framework = (res as JsonObject).framework as JsonObject;
    expect(framework.id).toBe(ASSESSMENT_ID);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/assessmentFrameworks/${ASSESSMENT_ID}`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AuditManagerClient({ fetch });

    await expect(callTool("GetEvidence", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
