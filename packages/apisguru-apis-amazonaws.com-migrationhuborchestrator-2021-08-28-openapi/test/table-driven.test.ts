/**
 * Table-driven coverage of the operations that the chaos suites do not touch.
 *
 * Each case drives one generated SDK method and asserts the exact method,
 * path and query string the endpoint table produces, so a wrong row in the
 * table fails here instead of silently shipping.
 */
import { describe, expect, test } from "bun:test";
import { MigrationHubOrchestratorClient, SDK_ENDPOINTS } from "../src/client";
import { callTool, findTool, MCP_TOOLS } from "../src/mcp";
import { ARN, BASE, STEP, STEP_GROUP, WORKFLOW, callAt, json, mockFetch } from "./support";

/** Runs one SDK call against a recording transport and returns the first call. */
async function record(
  run: (client: MigrationHubOrchestratorClient) => Promise<unknown>
): Promise<{ url: string; method: string; body: string | undefined }> {
  const { fetch, calls } = mockFetch(() => json({ id: WORKFLOW }));
  await run(new MigrationHubOrchestratorClient({ fetch }));
  return callAt(calls, 0);
}

describe("endpoint table dispatch", () => {
  test("createWorkflowStep POSTs the body to /workflowstep", async () => {
    const call = await record((client) =>
      client.createWorkflowStep({
        name: "step-1",
        stepGroupId: STEP_GROUP,
        workflowId: WORKFLOW,
        stepActionType: "MANUAL",
      })
    );
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/workflowstep`);
    expect(JSON.parse(call.body ?? "{}").stepActionType).toBe("MANUAL");
  });

  test("createWorkflowStepGroup POSTs the body to /workflowstepgroups", async () => {
    const call = await record((client) =>
      client.createWorkflowStepGroup({ workflowId: WORKFLOW, name: "group-1" })
    );
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/workflowstepgroups`);
    expect(JSON.parse(call.body ?? "{}").workflowId).toBe(WORKFLOW);
  });

  test("getWorkflowStepGroup sends workflowId as a query parameter", async () => {
    const call = await record((client) =>
      client.getWorkflowStepGroup(STEP_GROUP, { workflowId: WORKFLOW })
    );
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/workflowstepgroup/${STEP_GROUP}?workflowId=${WORKFLOW}`);
  });

  test("getTemplateStep keeps both required query parameters", async () => {
    const call = await record((client) =>
      client.getTemplateStep(STEP, { templateId: "tpl-1", stepGroupId: STEP_GROUP })
    );
    expect(call.url).toBe(
      `${BASE}/templatestep/${STEP}?templateId=tpl-1&stepGroupId=${STEP_GROUP}`
    );
  });

  test("getTemplateStepGroup fills two path parameters", async () => {
    const call = await record((client) => client.getTemplateStepGroup("tpl-1", STEP_GROUP));
    expect(call.url).toBe(`${BASE}/templates/tpl-1/stepgroups/${STEP_GROUP}`);
  });

  test("getWorkflowStep sends workflowId then stepGroupId", async () => {
    const call = await record((client) =>
      client.getWorkflowStep(STEP, { workflowId: WORKFLOW, stepGroupId: STEP_GROUP })
    );
    expect(call.url).toBe(
      `${BASE}/workflowstep/${STEP}?workflowId=${WORKFLOW}&stepGroupId=${STEP_GROUP}`
    );
  });

  test("listTemplateStepGroups paginates the template path", async () => {
    const call = await record((client) =>
      client.listTemplateStepGroups("tpl-1", { maxResults: 5, nextToken: "t2" })
    );
    expect(call.url).toBe(`${BASE}/templatestepgroups/tpl-1?maxResults=5&nextToken=t2`);
  });

  test("listTemplateSteps drops undefined pagination but keeps required filters", async () => {
    const call = await record((client) =>
      client.listTemplateSteps({ templateId: "tpl-1", stepGroupId: STEP_GROUP })
    );
    expect(call.url).toBe(
      `${BASE}/templatesteps?templateId=tpl-1&stepGroupId=${STEP_GROUP}`
    );
  });

  test("listWorkflowStepGroups sends the workflowId and the page token", async () => {
    const call = await record((client) =>
      client.listWorkflowStepGroups({ workflowId: WORKFLOW, nextToken: "t3" })
    );
    expect(call.url).toBe(`${BASE}/workflowstepgroups?workflowId=${WORKFLOW}&nextToken=t3`);
  });

  test("retryWorkflowStep POSTs with both query parameters", async () => {
    const call = await record((client) =>
      client.retryWorkflowStep(STEP, { workflowId: WORKFLOW, stepGroupId: STEP_GROUP })
    );
    expect(call.method).toBe("POST");
    expect(call.url).toBe(
      `${BASE}/retryworkflowstep/${STEP}?workflowId=${WORKFLOW}&stepGroupId=${STEP_GROUP}`
    );
    expect(call.body).toBeUndefined();
  });

  test("updateWorkflowStep POSTs a body next to the templated path", async () => {
    const call = await record((client) =>
      client.updateWorkflowStep(STEP, {
        stepGroupId: STEP_GROUP,
        workflowId: WORKFLOW,
        status: "COMPLETED",
      })
    );
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/workflowstep/${STEP}`);
    expect(JSON.parse(call.body ?? "{}").status).toBe("COMPLETED");
  });

  test("updateWorkflow POSTs an optional body to the workflow path", async () => {
    const call = await record((client) => client.updateWorkflow(WORKFLOW, { name: "renamed" }));
    expect(call.url).toBe(`${BASE}/migrationworkflow/${WORKFLOW}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ name: "renamed" });
  });

  test("stopWorkflow POSTs without a body", async () => {
    const call = await record((client) => client.stopWorkflow(WORKFLOW));
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/migrationworkflow/${WORKFLOW}/stop`);
    expect(call.body).toBeUndefined();
  });

  test("every endpoint row is backed by a callable SDK method", () => {
    const client = new MigrationHubOrchestratorClient({ fetch: mockFetch(() => json({})).fetch });
    const methods = client as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      const name = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
      expect(typeof methods[name]).toBe("function");
    }
  });
});

describe("generated MCP schemas", () => {
  test("required body fields are enforced, optional ones are not", () => {
    const tool = findTool("CreateWorkflowStep");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        name: "step-1",
        stepGroupId: STEP_GROUP,
        workflowId: WORKFLOW,
        stepActionType: "MANUAL",
      }).success
    ).toBe(true);
  });

  test("path and query parameters are typed per field", () => {
    const tool = findTool("ListTagsForResource");
    expect(tool?.inputSchema.safeParse({ resourceArn: ARN }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ resourceArn: "not-an-arn" }).success).toBe(false);
    const list = findTool("ListWorkflows");
    expect(list?.inputSchema.safeParse({ maxResults: 101 }).success).toBe(false);
    expect(list?.inputSchema.safeParse({ status: "NOT_A_STATUS" }).success).toBe(false);
    expect(list?.inputSchema.safeParse({ status: "PAUSED", maxResults: 10 }).success).toBe(true);
  });

  test("every tool declares a method, a path and a strict object schema", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.method.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
      expect(tool.inputSchema.safeParse({ extraField: true }).success).toBe(false);
    }
  });

  test("a handler with required query parameters reaches the transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: STEP }));
    const client = new MigrationHubOrchestratorClient({ fetch });

    await callTool(
      "RetryWorkflowStep",
      { id: STEP, workflowId: WORKFLOW, stepGroupId: STEP_GROUP },
      client
    );

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/retryworkflowstep/${STEP}?workflowId=${WORKFLOW}&stepGroupId=${STEP_GROUP}`
    );
  });
});
