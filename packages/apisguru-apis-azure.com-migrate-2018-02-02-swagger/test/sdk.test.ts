import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ASSESSED_MACHINE,
  ASSESSED_MACHINE_LIST,
  ASSESSED_MACHINE_NAME,
  ASSESSMENT,
  ASSESSMENT_LIST,
  ASSESSMENT_NAME,
  ASSESSMENT_OPTIONS,
  ASSESSMENT_PATH,
  DOWNLOAD_URL,
  GROUP,
  GROUP_LIST,
  GROUP_NAME,
  GROUP_PATH,
  LOCATION,
  MACHINE,
  MACHINE_LIST,
  MACHINE_NAME,
  NAME_CHECK,
  OPERATIONS,
  PROJECT,
  PROJECT_ARM_PATH,
  PROJECT_KEY,
  PROJECT_LIST,
  PROJECT_NAME,
  PROJECT_PATH,
  RESOURCE_GROUP,
  SUB_ID,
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

const PROJECT_PARAMS = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT_NAME } as const;
const GROUP_PARAMS = { ...PROJECT_PARAMS, groupName: GROUP_NAME } as const;
const ASSESSMENT_PARAMS = { ...GROUP_PARAMS, assessmentName: ASSESSMENT_NAME } as const;
const PROJECT_ARM =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Migrate/projects/{projectName}";
const PROJECTS_COLLECTION =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Migrate/projects";
const GROUP_TEMPLATE = `${PROJECT_ARM}/groups/{groupName}`;
const ASSESSMENT_TEMPLATE = `${GROUP_TEMPLATE}/assessments/{assessmentName}`;
const SUBSCRIPTION_PROVIDER = "/subscriptions/{subscriptionId}/providers/Microsoft.Migrate";

describe("SDK endpoint manifest", () => {
  test("covers all 24 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Migrate/operations",
      `GET ${SUBSCRIPTION_PROVIDER}/locations/{locationName}/assessmentOptions`,
      `POST ${SUBSCRIPTION_PROVIDER}/locations/{locationName}/checkNameAvailability`,
      `GET ${SUBSCRIPTION_PROVIDER}/projects`,
      `GET ${PROJECT_ARM}/assessments`,
      `GET ${PROJECT_ARM}/groups`,
      `DELETE ${GROUP_TEMPLATE}`,
      `GET ${GROUP_TEMPLATE}`,
      `PUT ${GROUP_TEMPLATE}`,
      `GET ${GROUP_TEMPLATE}/assessments`,
      `DELETE ${ASSESSMENT_TEMPLATE}`,
      `GET ${ASSESSMENT_TEMPLATE}`,
      `PUT ${ASSESSMENT_TEMPLATE}`,
      `GET ${ASSESSMENT_TEMPLATE}/assessedMachines`,
      `GET ${ASSESSMENT_TEMPLATE}/assessedMachines/{assessedMachineName}`,
      `POST ${ASSESSMENT_TEMPLATE}/downloadUrl`,
      `GET ${PROJECT_ARM}/machines`,
      `GET ${PROJECT_ARM}/machines/{machineName}`,
      `GET ${PROJECTS_COLLECTION}`,
      `DELETE ${PROJECTS_COLLECTION}/{projectName}`,
      `GET ${PROJECTS_COLLECTION}/{projectName}`,
      `PATCH ${PROJECTS_COLLECTION}/{projectName}`,
      `PUT ${PROJECTS_COLLECTION}/{projectName}`,
      `POST ${PROJECTS_COLLECTION}/{projectName}/keys`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(24);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Migrate/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-02-02");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getAssessmentOptions interpolates the location and forwards Accept-Language", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSESSMENT_OPTIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getAssessmentOptions({ locationName: LOCATION }, { acceptLanguage: "en-US" });
    expect(result.vmFamilies?.[0]?.familyName).toBe("Standard_A0_A7");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Migrate/locations/${LOCATION}/assessmentOptions`
    );
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
  });

  test("checkNameAvailability posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability(
      { locationName: LOCATION },
      { name: "existingprojectname", type: "Microsoft.Migrate/projects" }
    );
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "existingprojectname",
      type: "Microsoft.Migrate/projects",
    });
  });

  test("project CRUD uses GET, PUT, PATCH, DELETE and the keys POST", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/keys")) return json(PROJECT_KEY);
      return json(PROJECT);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    expect((await client.getProject(PROJECT_PARAMS)).name).toBe(PROJECT_NAME);
    expect((await client.createProject(PROJECT_PARAMS, { location: "West Us" })).location).toBe("West Us");
    expect((await client.updateProject(PROJECT_PARAMS, { tags: { a: "b" } })).type).toBe(
      "Microsoft.Migrate/projects"
    );
    expect(await client.deleteProject(PROJECT_PARAMS)).toBeUndefined();
    const keys = await client.getProjectKeys(PROJECT_PARAMS);
    expect(keys.workspaceId).toBe("migrationProjectId");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE", "POST"]);
    expect(
      calls.every((call) => call.url.pathname === PROJECT_PATH || call.url.pathname === `${PROJECT_PATH}/keys`)
    ).toBe(true);
  });

  test("group and assessment collection calls read the nested paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/groups")) return json(GROUP_LIST);
      if (url.pathname.endsWith("/assessments")) return json(ASSESSMENT_LIST);
      return json(GROUP);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    expect((await client.listGroupsByProject(PROJECT_PARAMS)).value).toHaveLength(1);
    expect((await client.getGroup(GROUP_PARAMS)).name).toBe(GROUP_NAME);
    expect((await client.listAssessmentsByGroup(GROUP_PARAMS)).value?.[0]?.name).toBe(ASSESSMENT_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${PROJECT_ARM_PATH}/groups`,
      GROUP_PATH,
      `${GROUP_PATH}/assessments`,
    ]);
  });

  test("createGroup and createAssessment send the PUT bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("assessments") ? ASSESSMENT : GROUP, 201)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const group = await client.createGroup(GROUP_PARAMS, { properties: { machines: ["m1"] } });
    expect(group.type).toBe("Microsoft.Migrate/projects/groups");
    const assessment = await client.createAssessment(ASSESSMENT_PARAMS, {
      properties: { stage: "InProgress", azureLocation: "WestUs", scalingFactor: 1.2 },
    });
    expect(assessment.name).toBe(ASSESSMENT_NAME);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { machines: ["m1"] } });
  });

  test("assessed machine and machine reads are typed and paginated", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(`/assessedMachines/${ASSESSED_MACHINE_NAME}`)) return json(ASSESSED_MACHINE);
      if (url.pathname.endsWith("/assessedMachines")) return json(ASSESSED_MACHINE_LIST);
      if (url.pathname.includes("/machines/")) return json(MACHINE);
      return json(MACHINE_LIST);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const assessed = await client.listAssessedMachines(ASSESSMENT_PARAMS);
    expect(assessed.value?.[0]?.properties?.recommendedSize).toBe("Standard_A0");
    const one = await client.getAssessedMachine({
      ...ASSESSMENT_PARAMS,
      assessedMachineName: ASSESSED_MACHINE_NAME,
    });
    expect(one.name).toBe(ASSESSED_MACHINE_NAME);
    const machines = await client.listMachinesByProject(PROJECT_PARAMS);
    expect(machines.value?.[0]?.name).toBe(MACHINE_NAME);
    const machine = await client.getMachine({ ...PROJECT_PARAMS, machineName: MACHINE_NAME });
    expect(machine.properties?.numberOfCores).toBe(4);
    expect(calls[1]?.url.pathname).toBe(`${ASSESSMENT_PATH}/assessedMachines/${ASSESSED_MACHINE_NAME}`);
  });

  test("getReportDownloadUrl posts to the downloadUrl sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(DOWNLOAD_URL));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const url = await client.getReportDownloadUrl(ASSESSMENT_PARAMS);
    expect(url.assessmentReportUrl).toBe("link-to-download-assessment-report");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${ASSESSMENT_PATH}/downloadUrl`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(PROJECT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProject(PROJECT_PARAMS)).resolves.toEqual(PROJECT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listProjectsBySubscription({}).catch((err: unknown) => err);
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
    await expect(client.getGroup(GROUP_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response and tolerates empty bodies", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("{not-json", { status: 200 }) : new Response("", { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listProjectsBySubscription({})).rejects.toThrow("Malformed JSON response");
    expect(await client.deleteProject(PROJECT_PARAMS)).toBeUndefined();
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
    expect(() => ftpClient.buildUrl("/projects")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection and aborts via the caller signal", async () => {
    const { fetch } = mockFetch(() => json(PROJECT));
    const injected = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.getProject(PROJECT_PARAMS)).rejects.toThrow("Invalid CRLF sequence");

    const controller = new AbortController();
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: hangingFetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.getProject(PROJECT_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getProject(PROJECT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("resource group projects and project assessments use their distinct collection paths", async () => {
    const { fetch, calls } = mockFetch(() => json(PROJECT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listProjectsByResourceGroup({ resourceGroupName: RESOURCE_GROUP });
    await client.listAssessmentsByProject(PROJECT_PARAMS);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Migrate/projects`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Migrate/projects/${PROJECT_NAME}/assessments`
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("projects_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(PROJECT));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "projects_get");
    if (!tool) {
      throw new Error("projects_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RESOURCE_GROUP, projectName: PROJECT_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PROJECT));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("groups_get", {
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT_NAME,
      groupName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("groups_get", {
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT_NAME,
      groupName: GROUP_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PROJECT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT_NAME };
    const created = await server.callTool("projects_create", {
      ...base,
      project: { location: "West Us", tags: { env: "test" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(PROJECT_NAME);
    const updated = await server.callTool("projects_update", { ...base, project: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("projects_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("keys, download url and machine tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/keys")) return json(PROJECT_KEY);
      if (url.pathname.endsWith("/downloadUrl")) return json(DOWNLOAD_URL);
      if (url.pathname.includes("/machines/")) return json(MACHINE);
      return json(MACHINE_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const projectBase = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT_NAME };
    const keys = await server.callTool("projects_get_keys", projectBase);
    expect(JSON.parse(keys.content[0]?.text ?? "{}").workspaceKey).toBe("migrationProjectKey");
    const url = await server.callTool("assessments_get_report_download_url", {
      ...projectBase,
      groupName: GROUP_NAME,
      assessmentName: ASSESSMENT_NAME,
    });
    expect(JSON.parse(url.content[0]?.text ?? "{}").assessmentReportUrl).toBe(
      "link-to-download-assessment-report"
    );
    const machine = await server.callTool("machines_get", { ...projectBase, machineName: MACHINE_NAME });
    expect(JSON.parse(machine.content[0]?.text ?? "{}").name).toBe(MACHINE_NAME);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "GET"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-migrate-2018-02-02-swagger");
  });
});
