import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ASSESSED_MACHINE,
  ASSESSED_MACHINE_LIST,
  ASSESSMENT,
  ASSESSMENT_LIST,
  ASSESSMENT_OPTIONS,
  ASSESSMENT_OPTIONS_LIST,
  ASSESSMENT_OPTIONS_RESOURCE,
  ASSESSMENT_PATH,
  ASSESSMENT_RESOURCE,
  DOWNLOAD_URL,
  GROUP,
  GROUP_LIST,
  GROUP_PATH,
  GROUP_RESOURCE,
  HYPERV_COLLECTOR,
  HYPERV_COLLECTOR_LIST,
  HYPERV_COLLECTOR_RESOURCE,
  LOW_PROJECT_PATH,
  MACHINE,
  MACHINE_LIST,
  MACHINE_RESOURCE,
  OPERATIONS,
  PROJECT,
  PROJECT_LIST,
  PROJECT_PATH,
  PROJECT_RESOURCE,
  RESOURCE_GROUP,
  SUB_ID,
  VMWARE_COLLECTOR,
  VMWARE_COLLECTOR_LIST,
  VMWARE_COLLECTOR_RESOURCE,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const PROJECT_PARAMS = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT } as const;
const GROUP_PARAMS = { ...PROJECT_PARAMS, groupName: GROUP } as const;
const ASSESSMENT_PARAMS = { ...GROUP_PARAMS, assessmentName: ASSESSMENT } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(32);
    expect(new Set(keys).size).toBe(32);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/groups/{groupName}/assessments/{assessmentName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/assessmentProjects/{projectName}/assessmentOptions/{assessmentOptionsName}"
    );
    expect(keys).toContain("GET /providers/Microsoft.Migrate/operations");
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(32);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Migrate/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listProjects and listProjectsBySubscription interpolate the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listProjects({ resourceGroupName: RESOURCE_GROUP });
    await client.listProjectsBySubscription();
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Migrate/assessmentProjects`
    );
    expect(calls[1]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Migrate/assessmentProjects`);
  });

  test("getProject, createProject and updateProject use GET, PUT and PATCH on the same path", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getProject(PROJECT_PARAMS);
    expect(fetched.name).toBe(PROJECT);
    await client.createProject(PROJECT_PARAMS, { location: "westeurope" });
    await client.updateProject(PROJECT_PARAMS, { tags: { env: "test" } });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    expect(calls.every((call) => call.url.pathname === LOW_PROJECT_PATH)).toBe(true);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("deleteProject tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deleteProject(PROJECT_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(LOW_PROJECT_PATH);
  });

  test("group helpers target the project group collection and one group", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/groups")) return json(GROUP_LIST);
      return json(GROUP_RESOURCE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listGroups(PROJECT_PARAMS);
    expect(listed.value?.[0]?.name).toBe(GROUP);
    await client.getGroup(GROUP_PARAMS);
    await client.createGroup(GROUP_PARAMS, GROUP_RESOURCE);
    await client.updateGroupMachines(GROUP_PARAMS, {
      properties: { machines: [`${PROJECT_PATH}/machines/${MACHINE}`], operationType: "Add" },
    });
    await client.deleteGroup(GROUP_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PROJECT_PATH}/groups`,
      GROUP_PATH,
      GROUP_PATH,
      `${GROUP_PATH}/updateMachines`,
      GROUP_PATH,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "POST", "DELETE"]);
  });

  test("assessment helpers cover list, get, create, delete, assessed machines and download URL", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/downloadUrl")) return json(DOWNLOAD_URL);
      if (url.pathname.endsWith("/assessedMachines")) return json(ASSESSED_MACHINE_LIST);
      if (url.pathname.includes("/assessedMachines/")) return json(ASSESSED_MACHINE_LIST.value[0]);
      if (url.pathname.endsWith("/assessments")) return json(ASSESSMENT_LIST);
      if (url.pathname.endsWith(`/assessments/${ASSESSMENT}`)) return json(ASSESSMENT_RESOURCE);
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const byProject = await client.listAssessmentsByProject(PROJECT_PARAMS);
    expect(byProject.value?.[0]?.name).toBe(ASSESSMENT);
    const byGroup = await client.listAssessmentsByGroup(GROUP_PARAMS);
    expect(byGroup.value).toHaveLength(1);
    await client.getAssessment(ASSESSMENT_PARAMS);
    await client.createAssessment(ASSESSMENT_PARAMS, ASSESSMENT_RESOURCE);
    const assessed = await client.listAssessedMachines(ASSESSMENT_PARAMS);
    expect(assessed.value?.[0]?.name).toBe(ASSESSED_MACHINE);
    const one = await client.getAssessedMachine({ ...ASSESSMENT_PARAMS, assessedMachineName: ASSESSED_MACHINE });
    expect(one.name).toBe(ASSESSED_MACHINE);
    const download = await client.getAssessmentReportDownloadUrl(ASSESSMENT_PARAMS);
    expect(download.assessmentReportUrl).toBe("link-to-download-assessment-report");
    await client.deleteAssessment(ASSESSMENT_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "GET", "PUT", "GET", "GET", "POST", "DELETE"]);
    expect(calls[6]?.url.pathname).toBe(`${ASSESSMENT_PATH}/downloadUrl`);
    expect(calls[4]?.url.pathname).toBe(`${ASSESSMENT_PATH}/assessedMachines`);
    expect(calls[5]?.url.pathname).toBe(`${ASSESSMENT_PATH}/assessedMachines/${ASSESSED_MACHINE}`);
  });

  test("Hyper-V collector helpers use the lower-case collector segment", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith(`/${HYPERV_COLLECTOR}`)) return json(HYPERV_COLLECTOR_RESOURCE);
      return json(HYPERV_COLLECTOR_LIST);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { ...PROJECT_PARAMS, hyperVCollectorName: HYPERV_COLLECTOR } as const;
    await client.listHyperVCollectors(PROJECT_PARAMS);
    await client.getHyperVCollector(params);
    await client.createHyperVCollector(params, HYPERV_COLLECTOR_RESOURCE);
    await client.deleteHyperVCollector(params);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PROJECT_PATH}/hypervcollectors`,
      `GET ${PROJECT_PATH}/hypervcollectors/${HYPERV_COLLECTOR}`,
      `PUT ${PROJECT_PATH}/hypervcollectors/${HYPERV_COLLECTOR}`,
      `DELETE ${PROJECT_PATH}/hypervcollectors/${HYPERV_COLLECTOR}`,
    ]);
  });

  test("VMware collector helpers use the lower-case collector segment", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith(`/${VMWARE_COLLECTOR}`)) return json(VMWARE_COLLECTOR_RESOURCE);
      return json(VMWARE_COLLECTOR_LIST);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { ...PROJECT_PARAMS, vmWareCollectorName: VMWARE_COLLECTOR } as const;
    await client.listVMwareCollectors(PROJECT_PARAMS);
    await client.getVMwareCollector(params);
    await client.createVMwareCollector(params, VMWARE_COLLECTOR_RESOURCE);
    await client.deleteVMwareCollector(params);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PROJECT_PATH}/vmwarecollectors`,
      `GET ${PROJECT_PATH}/vmwarecollectors/${VMWARE_COLLECTOR}`,
      `PUT ${PROJECT_PATH}/vmwarecollectors/${VMWARE_COLLECTOR}`,
      `DELETE ${PROJECT_PATH}/vmwarecollectors/${VMWARE_COLLECTOR}`,
    ]);
  });

  test("machine and assessment-options helpers read the nested resources", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("assessmentOptions")
        ? json(url.pathname.endsWith(`/${ASSESSMENT_OPTIONS}`) ? ASSESSMENT_OPTIONS_RESOURCE : ASSESSMENT_OPTIONS_LIST)
        : json(url.pathname.endsWith(`/${MACHINE}`) ? MACHINE_RESOURCE : MACHINE_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const machines = await client.listMachines(PROJECT_PARAMS);
    expect(machines.value?.[0]?.name).toBe(MACHINE);
    const machine = await client.getMachine({ ...PROJECT_PARAMS, machineName: MACHINE });
    expect(machine.properties?.displayName).toBe("ShubhamFirstAndThird");
    const options = await client.listAssessmentOptions(PROJECT_PARAMS);
    expect(options.value?.[0]?.name).toBe(ASSESSMENT_OPTIONS);
    const option = await client.getAssessmentOptions({ ...PROJECT_PARAMS, assessmentOptionsName: ASSESSMENT_OPTIONS });
    expect(option.properties?.reservedInstanceSupportedOffers).toEqual(["MSAZR0003P"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PROJECT_PATH}/machines`,
      `${PROJECT_PATH}/machines/${MACHINE}`,
      `${LOW_PROJECT_PATH}/assessmentOptions`,
      `${LOW_PROJECT_PATH}/assessmentOptions/${ASSESSMENT_OPTIONS}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(PROJECT_RESOURCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProject(PROJECT_PARAMS)).resolves.toEqual(PROJECT_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getProject(PROJECT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("sends Accept-Language and resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_RESOURCE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getProject(PROJECT_PARAMS, { acceptLanguage: "en-US" });
    await client.getProject(PROJECT_PARAMS);
    expect(refreshes).toBe(2);
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    expect(calls[1]?.headers.get("Accept-Language")).toBeNull();
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation with an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
  });

  test("operations_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Migrate/operations");
  });

  test("projects_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("projects_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("projects_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("projects_create, projects_update and projects_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PROJECT_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, projectName: PROJECT };
    const created = await server.callTool("projects_create", { ...base, project: { location: "westeurope" } });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(PROJECT);
    const updated = await server.callTool("projects_update", { ...base, project: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("projects_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("group and assessment tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/assessments")) return json(ASSESSMENT_LIST);
      if (url.pathname.endsWith("/updateMachines")) return json(GROUP_RESOURCE);
      if (url.pathname.includes("/assessments/")) return json(ASSESSMENT_RESOURCE);
      return json(GROUP_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const project = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, projectName: PROJECT };
    await server.callTool("groups_list_by_project", project);
    await server.callTool("groups_get", { ...project, groupName: GROUP });
    await server.callTool("groups_update_machines", {
      ...project,
      groupName: GROUP,
      updateGroupBody: { properties: { machines: [MACHINE], operationType: "Remove" } },
    });
    await server.callTool("assessments_list_by_group", { ...project, groupName: GROUP });
    const assessment = await server.callTool("assessments_get", {
      ...project,
      groupName: GROUP,
      assessmentName: ASSESSMENT,
    });
    expect(assessment.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PROJECT_PATH}/groups`,
      `GET ${GROUP_PATH}`,
      `POST ${GROUP_PATH}/updateMachines`,
      `GET ${GROUP_PATH}/assessments`,
      `GET ${ASSESSMENT_PATH}`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      properties: { machines: [MACHINE], operationType: "Remove" },
    });
  });

  test("collector, machine, assessed machine and assessment-option tools dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/hypervcollectors")) return json(HYPERV_COLLECTOR_LIST);
      if (url.pathname.endsWith("/vmwarecollectors")) return json(VMWARE_COLLECTOR_LIST);
      if (url.pathname.endsWith("/machines")) return json(MACHINE_LIST);
      if (url.pathname.endsWith("/assessedMachines")) return json(ASSESSED_MACHINE_LIST);
      if (url.pathname.endsWith("/downloadUrl")) return json(DOWNLOAD_URL);
      if (url.pathname.endsWith("/assessmentOptions")) return json(ASSESSMENT_OPTIONS_LIST);
      if (url.pathname.includes("/assessmentOptions/")) return json(ASSESSMENT_OPTIONS_RESOURCE);
      if (url.pathname.includes("/machines/")) return json(MACHINE_RESOURCE);
      if (url.pathname.includes("/hypervcollectors/")) return json(HYPERV_COLLECTOR_RESOURCE);
      if (url.pathname.includes("/vmwarecollectors/")) return json(VMWARE_COLLECTOR_RESOURCE);
      return json(ASSESSED_MACHINE_LIST.value[0]);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const project = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, projectName: PROJECT };
    const assessment = { ...project, groupName: GROUP, assessmentName: ASSESSMENT };
    const hyperv = await server.callTool("hyper_v_collectors_list_by_project", project);
    expect(hyperv.isError).toBeUndefined();
    await server.callTool("hyper_v_collectors_get", { ...project, hyperVCollectorName: HYPERV_COLLECTOR });
    await server.callTool("vmware_collectors_list_by_project", project);
    await server.callTool("vmware_collectors_get", { ...project, vmWareCollectorName: VMWARE_COLLECTOR });
    await server.callTool("machines_list_by_project", project);
    await server.callTool("machines_get", { ...project, machineName: MACHINE });
    await server.callTool("assessed_machines_list_by_assessment", assessment);
    const one = await server.callTool("assessed_machines_get", {
      ...assessment,
      assessedMachineName: ASSESSED_MACHINE,
    });
    expect(one.isError).toBeUndefined();
    await server.callTool("assessments_get_report_download_url", assessment);
    await server.callTool("project_assessment_options_list", project);
    await server.callTool("project_assessment_options", { ...project, assessmentOptionsName: ASSESSMENT_OPTIONS });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PROJECT_PATH}/hypervcollectors`,
      `GET ${PROJECT_PATH}/hypervcollectors/${HYPERV_COLLECTOR}`,
      `GET ${PROJECT_PATH}/vmwarecollectors`,
      `GET ${PROJECT_PATH}/vmwarecollectors/${VMWARE_COLLECTOR}`,
      `GET ${PROJECT_PATH}/machines`,
      `GET ${PROJECT_PATH}/machines/${MACHINE}`,
      `GET ${ASSESSMENT_PATH}/assessedMachines`,
      `GET ${ASSESSMENT_PATH}/assessedMachines/${ASSESSED_MACHINE}`,
      `POST ${ASSESSMENT_PATH}/downloadUrl`,
      `GET ${LOW_PROJECT_PATH}/assessmentOptions`,
      `GET ${LOW_PROJECT_PATH}/assessmentOptions/${ASSESSMENT_OPTIONS}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
