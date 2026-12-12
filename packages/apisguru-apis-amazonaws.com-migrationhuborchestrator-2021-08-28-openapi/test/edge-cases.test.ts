/**
 * Edge cases of the generated surface: empty inputs, optional parameters and
 * error responses of every shape the service documents.
 */
import { describe, expect, test } from "bun:test";
import { MigrationHubOrchestratorApiError, MigrationHubOrchestratorClient } from "../src/client";
import { callTool } from "../src/mcp";
import { ARN, BASE, STEP_GROUP, WORKFLOW, callAt, json, mockFetch, text } from "./support";

describe("optional parameters and empty input", () => {
  test("a list operation with no query sends no question mark", async () => {
    const { fetch, calls } = mockFetch(() => json({ plugins: [] }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await client.listPlugins();

    expect(callAt(calls, 0).url).toBe(`${BASE}/plugins`);
  });

  test("undefined and empty query values are dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ migrationWorkflowSummary: [] }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await client.listWorkflows({ nextToken: undefined, name: "", maxResults: 0 });

    expect(callAt(calls, 0).url).toBe(`${BASE}/migrationworkflows?maxResults=0`);
  });

  test("an empty update body is still sent as an empty object", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: WORKFLOW }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await client.updateWorkflow(WORKFLOW, {});

    expect(callAt(calls, 0).body).toBe("{}");
  });

  test("per-call headers travel with a generated method", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: WORKFLOW }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await client.getWorkflow(WORKFLOW, { headers: { "X-Trace-Id": "trace-1" } });

    expect(callAt(calls, 0).headers.get("X-Trace-Id")).toBe("trace-1");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("MigrationHubOrchestrator.GetWorkflow");
  });

  test("a tag map round-trips through TagResource", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    const res = await client.tagResource(ARN, { tags: { team: "migration", env: "prod" } });

    expect(res).toBeUndefined();
    expect(callAt(calls, 0).url).toBe(`${BASE}/tags/${encodeURIComponent(ARN)}`);
    expect(JSON.parse(callAt(calls, 0).body ?? "{}").tags).toEqual({
      team: "migration",
      env: "prod",
    });
  });
});

describe("error responses", () => {
  test("a documented 4xx surfaces as an API error carrying the parsed body", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "ValidationException", message: "bad id" }, 400)
    );
    const client = new MigrationHubOrchestratorClient({ fetch });

    let caught: unknown;
    try {
      await client.getWorkflowStepGroup(STEP_GROUP, { workflowId: WORKFLOW });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MigrationHubOrchestratorApiError);
    expect((caught as MigrationHubOrchestratorApiError).status).toBe(400);
  });

  test("a plain-text error body is kept verbatim", async () => {
    const { fetch } = mockFetch(() => text("boom", 500));
    const client = new MigrationHubOrchestratorClient({ fetch, maxRetries: 0 });

    await expect(client.listTemplates()).rejects.toThrow(/HTTP 500 for ListTemplates/);
  });

  test("an MCP handler propagates the API error unchanged", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await expect(
      callTool("TagResource", { resourceArn: ARN, tags: { team: "migration" } }, client)
    ).rejects.toBeInstanceOf(MigrationHubOrchestratorApiError);
  });
});
