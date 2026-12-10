import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MigrationHubOrchestratorApiError,
  MigrationHubOrchestratorClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin, stripFragment } from "../src/url";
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

const BASE = "https://migrationhub-orchestrator.us-east-1.amazonaws.com";
const WORKFLOW = "wf-1234abcd";
const STEP_GROUP = "sg-1234abcd";
const STEP = "st-1234abcd";
const ARN = "arn:aws:migrationhub-orchestrator:us-east-1:123456789012:workflow/wf-1234abcd";

describe("MigrationHubOrchestratorClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/migrationworkflows")).toBe(`${BASE}/migrationworkflows`);
    expect(new MigrationHubOrchestratorClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://migrationhub-orchestrator.eu-west-1.amazonaws.com/"
    );
  });

  test("getWorkflow GETs the templated workflow path without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: WORKFLOW, status: "IN_PROGRESS" }));
    const client = new MigrationHubOrchestratorClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.getWorkflow(WORKFLOW);

    expect(res.status).toBe("IN_PROGRESS");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/migrationworkflow/${WORKFLOW}`);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    expect(call.headers.get("X-Amz-Target")).toBe("MigrationHubOrchestrator.GetWorkflow");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
  });

  test("createWorkflow POSTs the JSON body to the trailing-slash path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: WORKFLOW, arn: ARN }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    const res = await client.createWorkflow({
      name: "migrate-prod",
      templateId: "tpl-1",
      applicationConfigurationId: "app-1",
      inputParameters: { bucket: { stringValue: "my-bucket" } },
      tags: { env: "prod" },
    });

    expect(res.id).toBe(WORKFLOW);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/migrationworkflow/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.name).toBe("migrate-prod");
    expect(sent.tags).toEqual({ env: "prod" });
  });

  test("listWorkflows keeps every filter in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ migrationWorkflowSummary: [{ id: WORKFLOW }], nextToken: "t2" })
    );
    const client = new MigrationHubOrchestratorClient({ fetch });

    const res = await client.listWorkflows({
      maxResults: 5,
      nextToken: "t1",
      templateId: "tpl-1",
      adsApplicationConfigurationName: "app-1",
      status: "PAUSED",
      name: "migrate-prod",
    });

    expect(res.nextToken).toBe("t2");
    expect(res.migrationWorkflowSummary[0]?.id).toBe(WORKFLOW);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/migrationworkflows?maxResults=5&nextToken=t1&templateId=tpl-1` +
        "&adsApplicationConfigurationName=app-1&status=PAUSED&name=migrate-prod"
    );
  });

  test("deleteWorkflowStep sends the stepGroupId and workflowId query params", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await client.deleteWorkflowStep(STEP, { stepGroupId: STEP_GROUP, workflowId: WORKFLOW });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/workflowstep/${STEP}?stepGroupId=${STEP_GROUP}&workflowId=${WORKFLOW}`
    );
  });

  test("updateWorkflowStepGroup POSTs a body alongside the workflowId query", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: STEP_GROUP }, 202));
    const client = new MigrationHubOrchestratorClient({ fetch });

    const res = await client.updateWorkflowStepGroup(
      STEP_GROUP,
      { workflowId: WORKFLOW },
      { name: "renamed" }
    );

    expect(res.id).toBe(STEP_GROUP);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/workflowstepgroup/${STEP_GROUP}?workflowId=${WORKFLOW}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ name: "renamed" });
  });

  test("untagResource repeats array query values and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    const res = await client.untagResource(ARN, { tagKeys: ["a", "b"] });

    expect(res).toBeUndefined();
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(ARN)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("listWorkflowSteps fills both path parameters and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ workflowStepsSummary: [] }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await client.listWorkflowSteps(WORKFLOW, STEP_GROUP, { maxResults: 10 });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/workflow/${WORKFLOW}/workflowstepgroups/${STEP_GROUP}/workflowsteps?maxResults=10`
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ id: WORKFLOW, status: "STARTING" });
    });
    const client = new MigrationHubOrchestratorClient({ fetch, maxRetries: 2 });

    const res = await client.startWorkflow(WORKFLOW);

    expect(res.status).toBe("STARTING");
    expect(calls).toHaveLength(2);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new MigrationHubOrchestratorClient({ fetch, maxRetries: 1 });

    await expect(client.listPlugins()).rejects.toBeInstanceOf(MigrationHubOrchestratorApiError);
    expect(calls).toHaveLength(2);
  });

  test("throws MigrationHubOrchestratorApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new MigrationHubOrchestratorClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteWorkflow(WORKFLOW);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MigrationHubOrchestratorApiError);
    const apiError = caught as MigrationHubOrchestratorApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new MigrationHubOrchestratorClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getTemplate("tpl-1")).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/migrationworkflows")).toBe(`${BASE}/migrationworkflows`);
  });

  test("path parameters are encoded so they cannot escape their segment", () => {
    const client = createClient();
    const url = new URL(client.buildUrl(`/migrationworkflow/${encodeURIComponent("../../admin")}`));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/migrationworkflow/..%2F..%2Fadmin");
  });

  test("appendQuery and stripFragment handle fragments and empty values", () => {
    expect(appendQuery("/plugins", { a: undefined })).toBe("/plugins");
    expect(appendQuery("/plugins", { a: "1" })).toBe("/plugins?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/p", { keys: ["a", "b"] })).toBe("/p?keys=a&keys=b");
    expect(stripFragment("/workflowstep/{id}#workflowId")).toBe("/workflowstep/{id}");
    expect(stripFragment("/plugins")).toBe("/plugins");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = stripFragment(endpoint.path).replace(/\{[^}]+\}/g, "x");
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe(concrete);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 28 unique operations covering all OpenAPI methods", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(28);
    const methods = new Set(SDK_ENDPOINTS.map((e) => e.method));
    expect([...methods].sort()).toEqual(["DELETE", "GET", "POST"]);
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
    expect(findTool("GetWorkflow")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetWorkflow")?.inputSchema.safeParse({ id: WORKFLOW }).success).toBe(true);
    expect(findTool("GetWorkflow")?.inputSchema.safeParse({ id: "bad id!" }).success).toBe(false);
    expect(findTool("ListWorkflows")?.inputSchema.safeParse({ maxResults: 500 }).success).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ resourceArn: ARN, tagKeys: [] }).success
    ).toBe(false);
    expect(
      findTool("CreateWorkflow")?.inputSchema.safeParse({ name: "w", templateId: "t" }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { team: "migration" } }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    const res = await callTool("ListTagsForResource", { resourceArn: ARN }, client);

    expect((res as { tags?: Record<string, string> }).tags?.team).toBe("migration");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await expect(callTool("GetWorkflow", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
