import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { DATABASE_NAME, DATABASE_PATH, PRINCIPAL_ID, SCHEMA_NAME, TABLE_NAME } from "./fixtures";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function createServer(handler: (call: Recorded, index: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const record: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(record);
    return handler(record, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function empty(status = 200): Response {
  return new Response(null, { status });
}

describe("catalogue coverage", () => {
  test("every endpoint row is reachable from both the SDK and the MCP catalogue", () => {
    const sdkRows = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    const mcpRows = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(mcpRows).toEqual(sdkRows);
    expect(sdkRows).toHaveLength(49);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
  });

  test("catalogGetView and catalogListTypes interpolate their nested paths", async () => {
    const server = createServer(() => json({ value: [] }));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.catalogGetView(DATABASE_NAME, SCHEMA_NAME, "v1");
    await client.catalogListTypes(DATABASE_NAME, SCHEMA_NAME, { top: 2, orderby: "name" });
    expect(server.calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/schemas/${SCHEMA_NAME}/views/v1`);
    expect(server.calls[1]?.url.pathname).toBe(`${DATABASE_PATH}/schemas/${SCHEMA_NAME}/types`);
    expect(server.calls[1]?.url.searchParams.get("$top")).toBe("2");
    expect(server.calls[1]?.url.searchParams.get("$orderby")).toBe("name");
    expect(server.calls[1]?.url.searchParams.get("api-version")).toBe("2016-11-01");
  });

  test("catalogDeleteSecret issues DELETE and tolerates an empty body", async () => {
    const server = createServer(() => empty(204));
    const client = createClient({ fetch: server.fetch });
    await expect(client.catalogDeleteSecret(DATABASE_NAME, "s1")).resolves.toBeUndefined();
    expect(server.calls[0]?.method).toBe("DELETE");
    expect(server.calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/secrets/s1`);
    expect(server.calls[0]?.body).toBeNull();
  });

  test("catalogRevokeAcl posts the body with op=REVOKEACE and no path parameters", async () => {
    const server = createServer(() => empty(200));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.catalogRevokeAcl({ aceType: "Group", principalId: PRINCIPAL_ID });
    expect(server.calls[0]?.method).toBe("POST");
    expect(server.calls[0]?.url.pathname).toBe("/catalog/usql/acl");
    expect(server.calls[0]?.url.searchParams.get("op")).toBe("REVOKEACE");
    expect(JSON.parse(server.calls[0]?.body ?? "{}")).toEqual({
      aceType: "Group",
      principalId: PRINCIPAL_ID,
    });
  });

  test("catalogUpdateCredential sends PATCH with the partial credential body", async () => {
    const server = createServer(() => empty(200));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.catalogUpdateCredential(DATABASE_NAME, "cred", { newPassword: "n" });
    expect(server.calls[0]?.method).toBe("PATCH");
    expect(server.calls[0]?.url.pathname).toBe(`${DATABASE_PATH}/credentials/cred`);
    expect(JSON.parse(server.calls[0]?.body ?? "{}")).toEqual({ newPassword: "n" });
  });

  test("an apiVersion override reaches the query string", async () => {
    const server = createServer(() => json({}));
    const client = new OrchidClient({ fetch: server.fetch });
    await client.catalogGetTable(DATABASE_NAME, SCHEMA_NAME, TABLE_NAME, { apiVersion: "2020-01-01" });
    expect(server.calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("MCP schemas require every path parameter of the row", () => {
    const packageTool = MCP_TOOLS.find((tool) => tool.name === "catalog_get_package");
    if (!packageTool) {
      throw new Error("catalog_get_package tool missing");
    }
    expect(packageTool.inputSchema.safeParse({ databaseName: DATABASE_NAME }).success).toBe(false);
    expect(
      packageTool.inputSchema.safeParse({
        databaseName: DATABASE_NAME,
        schemaName: SCHEMA_NAME,
        packageName: "p1",
      }).success
    ).toBe(true);
  });

  test("MCP table list tool rejects a non-integer top", async () => {
    const server = createServer(() => json({ value: [] }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("catalog_list_tables", {
      databaseName: DATABASE_NAME,
      schemaName: SCHEMA_NAME,
      top: 1.5,
    });
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("MCP delete credential tool forwards cascade and the password body", async () => {
    const server = createServer(() => empty(200));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("catalog_delete_credential", {
      databaseName: DATABASE_NAME,
      credentialName: "c1",
      password: "pw",
      cascade: true,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      "POST /catalog/usql/databases/{databaseName}/credentials/{credentialName} succeeded"
    );
    expect(server.calls[0]?.url.searchParams.get("cascade")).toBe("true");
    expect(JSON.parse(server.calls[0]?.body ?? "{}")).toEqual({ password: "pw" });
  });
});
