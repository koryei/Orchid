import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  body: string | undefined;
}

function recording(respond: () => Response = () => new Response("{}", { status: 200 })): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return respond();
  };
  return { fetch: fetchImpl, calls };
}

const ACCOUNT = { subscriptionId: "sub", resourceGroupName: "rg", integrationAccountName: "acc" };
const CHILD = { ...ACCOUNT, agreementName: "agr" };

function toolNamed(name: string): (typeof MCP_TOOLS)[number] {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`missing MCP tool ${name}`);
  }
  return tool;
}

describe("method surface", () => {
  test("every endpoint row is reachable as a camelCase client method", () => {
    const client = createClient();
    const names = new Set(SDK_ENDPOINTS.map((endpoint) => {
      const [group, action] = endpoint.operationId.split("_");
      const lower = `${(group ?? "").charAt(0).toLowerCase()}${(group ?? "").slice(1)}`;
      return `${lower}${(action ?? "").charAt(0).toUpperCase()}${(action ?? "").slice(1)}`;
    }));
    for (const name of names) {
      expect(typeof (client as unknown as Record<string, unknown>)[name]).toBe("function");
    }
  });

  test("operations resolve through the endpoint table", () => {
    const client = new OrchidClient();
    expect(client.operation("IntegrationAccountSchemas_Get")[0]).toBe("GET");
    expect(client.operations()).toHaveLength(27);
  });

  test("optional list parameters are omitted when absent", async () => {
    const { fetch, calls } = recording();
    const client = new OrchidClient({ fetch });
    await client.integrationAccountSchemasList(ACCOUNT);
    const url = calls[0]?.url;
    expect(url?.searchParams.has("$top")).toBe(false);
    expect(url?.searchParams.has("$filter")).toBe(false);
    expect(url?.searchParams.get("api-version")).toBe("2015-08-01-preview");
  });

  test("agreements get and delete hit the named child path", async () => {
    const { fetch, calls } = recording();
    const client = new OrchidClient({ fetch });
    await client.integrationAccountAgreementsGet(CHILD);
    await client.integrationAccountAgreementsDelete(CHILD);
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls[0]?.url.pathname.endsWith("/agreements/agr")).toBe(true);
  });

  test("certificate, partner and schema mutations issue their verbs", async () => {
    const { fetch, calls } = recording();
    const client = new OrchidClient({ fetch });
    await client.integrationAccountCertificatesCreateOrUpdate({ ...ACCOUNT, certificateName: "cert" }, {});
    await client.integrationAccountCertificatesGet({ ...ACCOUNT, certificateName: "cert" });
    await client.integrationAccountCertificatesDelete({ ...ACCOUNT, certificateName: "cert" });
    await client.integrationAccountPartnersCreateOrUpdate({ ...ACCOUNT, partnerName: "par" }, {});
    await client.integrationAccountSchemasGet({ ...ACCOUNT, schemaName: "sch" });
    await client.integrationAccountSchemasDelete({ ...ACCOUNT, schemaName: "sch" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "DELETE", "PUT", "GET", "DELETE"]);
    expect(calls[3]?.url.pathname.endsWith("/partners/par")).toBe(true);
    expect(calls[5]?.url.pathname.endsWith("/schemas/sch")).toBe(true);
  });

  test("an omitted body sends no payload", async () => {
    const { fetch, calls } = recording();
    const client = new OrchidClient({ fetch });
    await client.integrationAccountsUpdate(ACCOUNT);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("error responses surface the status and body", async () => {
    const { fetch } = recording(() => new Response("{}", { status: 400 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.integrationAccountsGet(ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as { status?: number }).status).toBe(400);
  });

  test("an unknown operationId rejects", async () => {
    const client = new OrchidClient({ fetch: recording().fetch });
    await expect(client.call("Nope_Nope")).rejects.toThrow("Unknown operationId");
  });
});

describe("MCP surface", () => {
  test("each tool name is snake_case and unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(name)).toBe(true);
    }
  });

  test("path parameters are required by the generated schemas", () => {
    const tool = toolNamed("integration_account_schemas_get");
    expect(tool.inputSchema.safeParse({ ...ACCOUNT, schemaName: "s1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse(ACCOUNT).success).toBe(false);
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
  });

  test("body tools accept a valid body and reject an unknown field", () => {
    const tool = toolNamed("integration_account_agreements_create_or_update");
    const ok = tool.inputSchema.safeParse({ ...CHILD, body: { properties: { agreementType: "X12" } } });
    expect(ok.success).toBe(true);
    const bad = tool.inputSchema.safeParse({ ...CHILD, body: { nope: true } });
    expect(bad.success).toBe(false);
  });

  test("list tools forward $filter and $top into the query", async () => {
    const { fetch, calls } = recording();
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("integration_account_partners_list", { ...ACCOUNT, top: 3, filter: "x eq 'y'" });
    expect(calls[0]?.url.searchParams.get("$top")).toBe("3");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("x eq 'y'");
  });

  test("a POST tool forwards its body", async () => {
    const { fetch, calls } = recording();
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "integration_accounts_list_callback_url");
    if (!tool) {
      throw new Error("callback tool missing");
    }
    await tool.handler({ ...ACCOUNT, body: { NotAfter: "2030-01-01T00:00:00Z" } });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ NotAfter: "2030-01-01T00:00:00Z" });
  });

  test("empty 204 responses serialize as null", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recording(() => new Response(null, { status: 204 })).fetch }));
    const result = await server.callTool("integration_account_schemas_delete", { ...ACCOUNT, schemaName: "s1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});
