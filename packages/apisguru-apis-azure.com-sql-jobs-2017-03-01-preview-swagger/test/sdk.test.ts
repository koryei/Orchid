import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlJobsClient,
  createClient,
  type FetchLike,
  type JobAgent,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "group1";
const SERVER = "server1";
const AGENT = "agent1";
const JOB = "job1";
const EXECUTION_ID = "55556666-7777-8888-9999-999999999999";
const TARGET_ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const AGENT_ROOT = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/jobAgents`;
const AGENT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/jobAgents";
const JOB_TEMPLATE = `${AGENT_TEMPLATE}/{jobAgentName}/jobs/{jobName}`;
const EXECUTION_TEMPLATE = `${JOB_TEMPLATE}/executions/{jobExecutionId}`;
const STEP_EXECUTION_TEMPLATE = `${EXECUTION_TEMPLATE}/steps/{stepName}`;
const AGENT_PATH = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER,
  jobAgentName: AGENT,
};
const JOB_PATH = { ...AGENT_PATH, jobName: JOB };
const EXECUTION_PATH = { ...JOB_PATH, jobExecutionId: EXECUTION_ID };

const EXPECTED_ENDPOINTS: readonly string[] = [
  `GET ${AGENT_TEMPLATE}`,
  `DELETE ${AGENT_TEMPLATE}/{jobAgentName}`,
  `GET ${AGENT_TEMPLATE}/{jobAgentName}`,
  `PATCH ${AGENT_TEMPLATE}/{jobAgentName}`,
  `PUT ${AGENT_TEMPLATE}/{jobAgentName}`,
  `GET ${AGENT_TEMPLATE}/{jobAgentName}/credentials`,
  `DELETE ${AGENT_TEMPLATE}/{jobAgentName}/credentials/{credentialName}`,
  `GET ${AGENT_TEMPLATE}/{jobAgentName}/credentials/{credentialName}`,
  `PUT ${AGENT_TEMPLATE}/{jobAgentName}/credentials/{credentialName}`,
  `GET ${AGENT_TEMPLATE}/{jobAgentName}/executions`,
  `GET ${AGENT_TEMPLATE}/{jobAgentName}/jobs`,
  `DELETE ${JOB_TEMPLATE}`,
  `GET ${JOB_TEMPLATE}`,
  `PUT ${JOB_TEMPLATE}`,
  `GET ${JOB_TEMPLATE}/executions`,
  `GET ${EXECUTION_TEMPLATE}`,
  `PUT ${EXECUTION_TEMPLATE}`,
  `POST ${EXECUTION_TEMPLATE}/cancel`,
  `GET ${EXECUTION_TEMPLATE}/steps`,
  `GET ${STEP_EXECUTION_TEMPLATE}`,
  `GET ${STEP_EXECUTION_TEMPLATE}/targets`,
  `GET ${STEP_EXECUTION_TEMPLATE}/targets/{targetId}`,
  `GET ${EXECUTION_TEMPLATE}/targets`,
  `POST ${JOB_TEMPLATE}/start`,
  `GET ${JOB_TEMPLATE}/steps`,
  `DELETE ${JOB_TEMPLATE}/steps/{stepName}`,
  `GET ${JOB_TEMPLATE}/steps/{stepName}`,
  `PUT ${JOB_TEMPLATE}/steps/{stepName}`,
  `GET ${JOB_TEMPLATE}/versions`,
  `GET ${JOB_TEMPLATE}/versions/{jobVersion}`,
  `GET ${JOB_TEMPLATE}/versions/{jobVersion}/steps`,
  `GET ${JOB_TEMPLATE}/versions/{jobVersion}/steps/{stepName}`,
  `GET ${AGENT_TEMPLATE}/{jobAgentName}/targetGroups`,
  `DELETE ${AGENT_TEMPLATE}/{jobAgentName}/targetGroups/{targetGroupName}`,
  `GET ${AGENT_TEMPLATE}/{jobAgentName}/targetGroups/{targetGroupName}`,
  `PUT ${AGENT_TEMPLATE}/{jobAgentName}/targetGroups/{targetGroupName}`,
];

function sorted(values: readonly string[]): string[] {
  return [...values].sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    expect(sorted(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))).toEqual(
      sorted(EXPECTED_ENDPOINTS)
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SqlJobsClient", () => {
  test("listJobAgents targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "agent1" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SqlJobsClient({ fetch, token: "secret-token" });
    const result = await client.listJobAgents({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(AGENT_ROOT);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getJobAgent and createOrUpdateJobAgent hit the agent item path", async () => {
    const agent: JobAgent = { name: AGENT, location: "southeastasia", properties: { databaseId: "db1" } };
    const { fetch, calls } = mockFetch(() => json(agent));
    const client = createClient({ fetch });
    await expect(client.getJobAgent(AGENT_PATH)).resolves.toEqual(agent);
    await expect(client.createOrUpdateJobAgent(AGENT_PATH, agent)).resolves.toEqual(agent);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${AGENT_ROOT}/${AGENT}`);
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(agent);
  });

  test("listJobExecutions forwards every execution filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listJobExecutions(JOB_PATH, {
      createTimeMin: "2017-03-21T19:00:00Z",
      createTimeMax: "2017-03-21T19:05:00Z",
      endTimeMin: "2017-03-21T19:20:00Z",
      endTimeMax: "2017-03-21T19:25:00Z",
      isActive: false,
      skip: 2,
      top: 10,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${AGENT_ROOT}/${AGENT}/jobs/${JOB}/executions`);
    expect(url.searchParams.get("createTimeMin")).toBe("2017-03-21T19:00:00Z");
    expect(url.searchParams.get("createTimeMax")).toBe("2017-03-21T19:05:00Z");
    expect(url.searchParams.get("endTimeMin")).toBe("2017-03-21T19:20:00Z");
    expect(url.searchParams.get("endTimeMax")).toBe("2017-03-21T19:25:00Z");
    expect(url.searchParams.get("isActive")).toBe("false");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("startJobExecution posts to the start sub-resource and getExecution reads the execution", async () => {
    const execution = { name: EXECUTION_ID, properties: { lifecycle: "Created" } };
    const { fetch, calls } = mockFetch(() => json(execution));
    const client = createClient({ fetch });
    await expect(client.startJobExecution(JOB_PATH)).resolves.toEqual(execution);
    await expect(client.getExecution(EXECUTION_PATH)).resolves.toEqual(execution);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${AGENT_ROOT}/${AGENT}/jobs/${JOB}/start`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${AGENT_ROOT}/${AGENT}/jobs/${JOB}/executions/${EXECUTION_ID}`
    );
  });

  test("createOrUpdateJobStep sends a JSON body and deleteJobStep resolves on 204", async () => {
    const step = { properties: { stepId: 1, targetGroup: "tg", credential: "cred", action: { value: "select 1" } } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(step) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    const path = { ...JOB_PATH, stepName: "step1" };
    await expect(client.createOrUpdateJobStep(path, step)).resolves.toEqual(step);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(step);
    await expect(client.deleteJobStep(path)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("getJobVersion and getJobStepByVersion encode the integer version in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "1" }));
    const client = createClient({ fetch });
    await client.getJobVersion({ ...JOB_PATH, jobVersion: 1 });
    await client.getJobStepByVersion({ ...JOB_PATH, jobVersion: 2, stepName: "step1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${AGENT_ROOT}/${AGENT}/jobs/${JOB}/versions/1`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${AGENT_ROOT}/${AGENT}/jobs/${JOB}/versions/2/steps/step1`
    );
  });

  test("target execution helpers build the nested step and target paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listTargetExecutionsByStep({ ...EXECUTION_PATH, stepName: "step1" });
    await client.getTargetExecution({ ...EXECUTION_PATH, stepName: "step1", targetId: TARGET_ID });
    await client.listTargetExecutionsByJobExecution(EXECUTION_PATH);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${AGENT_ROOT}/${AGENT}/jobs/${JOB}/executions/${EXECUTION_ID}/steps/step1/targets`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${AGENT_ROOT}/${AGENT}/jobs/${JOB}/executions/${EXECUTION_ID}/steps/step1/targets/${TARGET_ID}`
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `${AGENT_ROOT}/${AGENT}/jobs/${JOB}/executions/${EXECUTION_ID}/targets`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const groups = { value: [{ name: "targetGroup1" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(groups)
    );
    const client = new SqlJobsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTargetGroups(AGENT_PATH)).resolves.toEqual(groups);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlJobsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listTargetGroups(AGENT_PATH).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SqlJobsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getJobAgent({ ...AGENT_PATH, jobAgentName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SqlJobsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listJobs(AGENT_PATH)).rejects.toThrow("Malformed JSON response");

    expect(() => new SqlJobsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(sorted(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(
      sorted(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("job_agents_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: AGENT }] }));
    const tools = createMcpTools(new SqlJobsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "job_agents_list_by_server");
    if (!tool) {
      throw new Error("job_agents_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"agent1\"}]}");
  });

  test("job_executions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlJobsClient({ fetch }));
    const invalid = await server.callTool("job_executions_get", { ...EXECUTION_PATH, jobExecutionId: "bad" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("job_executions_get", EXECUTION_PATH);
    expect(failure.isError).toBe(true);
    const text = failure.content[0]?.text ?? "";
    expect(text.startsWith("403:")).toBe(true);
  });

  test("job_agents_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const agent: JobAgent = { location: "southeastasia", properties: { databaseId: "db1" } };
    const { fetch, calls } = mockFetch(() => json(agent));
    const server = createMcpServer(new SqlJobsClient({ fetch }));
    const result = await server.callTool("job_agents_create_or_update", { ...AGENT_PATH, body: agent });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(agent);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(36);
  });

  test("job_target_groups_create_or_update validates member types strictly", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "tg1", properties: { members: [{ type: "SqlServer", serverName: "server1" }] } })
    );
    const server = createMcpServer(new SqlJobsClient({ fetch }));
    const invalid = await server.callTool("job_target_groups_create_or_update", {
      ...AGENT_PATH,
      targetGroupName: "tg1",
      body: { properties: { members: [{ type: "NotAType" }] } },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("job_target_groups_create_or_update", {
      ...AGENT_PATH,
      targetGroupName: "tg1",
      body: { properties: { members: [{ type: "SqlServer", serverName: "server1" }] } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${AGENT_ROOT}/${AGENT}/targetGroups/tg1`);
  });
});
