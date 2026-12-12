import { describe, expect, test } from "bun:test";
import { KeyVaultClient, ValidationError, serializeJsonBody } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { scriptedFetch } from "./chaos-mock";

const VAULT = "https://myvault.vault.azure.net";

describe("chaos: request shape edge cases", () => {
  test("undefined and null query values are dropped, booleans and numbers kept", async () => {
    const mock = scriptedFetch([{ json: { value: [] } }]);
    const client = new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT });
    await client.getKeys({ maxresults: 7, flag: false, skipped: undefined, empty: null });
    const params = mock.calls[0]?.url.searchParams;
    expect(params?.get("maxresults")).toBe("7");
    expect(params?.get("flag")).toBe("false");
    expect(params?.has("skipped")).toBe(false);
    expect(params?.has("empty")).toBe(false);
  });

  test("a base URL with a path prefix is preserved on every request", async () => {
    const mock = scriptedFetch([{ json: { value: [] } }]);
    const client = new KeyVaultClient({ fetch: mock.fetch, baseUrl: `${VAULT}/tenant-1/` });
    await client.getSecrets();
    expect(mock.calls[0]?.url.pathname).toBe("/tenant-1/secrets");
    expect(mock.calls[0]?.url.origin).toBe(VAULT);
  });

  test("the JSON body is serialised once and re-sent unchanged on retries", async () => {
    const mock = scriptedFetch([{ status: 503, json: {} }, { status: 504, json: {} }, { json: { value: "ok" } }]);
    const client = new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT, baseDelayMs: 1 });
    await client.setSecret("s1", { value: "v1", tags: { env: "test" } });
    expect(mock.calls).toHaveLength(3);
    for (const call of mock.calls) {
      expect(call.body).toBe('{"value":"v1","tags":{"env":"test"}}');
      expect(call.headers.get("Content-Type")).toBe("application/json");
      expect(call.method).toBe("PUT");
    }
  });

  test("205 Reset Content is treated as an empty success", async () => {
    const mock = scriptedFetch([{ status: 205 }]);
    const client = new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT });
    await expect(client.deleteStorageAccount("acct")).resolves.toBeUndefined();
  });

  test("oversized and cyclic bodies are refused before the network", async () => {
    const mock = scriptedFetch([{ json: {} }]);
    const client = new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT });
    await expect(client.setSecret("s1", { value: "x".repeat(1_100_000) })).rejects.toThrow("JSON payload too large");
    const cyclic: Record<string, unknown> = { value: "loop" };
    cyclic["self"] = cyclic;
    await expect(client.setSecret("s1", cyclic)).rejects.toThrow("Cyclic JSON payload");
    expect(() => serializeJsonBody({ nested: Number.POSITIVE_INFINITY })).toThrow("Non-finite number");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("chaos: paging", () => {
  test("a relative nextLink is resolved against the vault and followed", async () => {
    const mock = scriptedFetch([{ json: { value: [{ id: "second" }] } }]);
    const client = new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT });
    const all = await client.collectAll({ value: [{ id: "first" }], nextLink: "/keys?api-version=7.0&$skiptoken=p2" });
    expect(all.map((entry) => (entry as { id?: string }).id)).toEqual(["first", "second"]);
    expect(mock.calls[0]?.url.searchParams.get("$skiptoken")).toBe("p2");
  });

  test("a nextLink that escapes the vault origin or port is refused", async () => {
    const mock = scriptedFetch([{ json: { value: [] } }]);
    const client = new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT });
    await expect(
      client.collectAll({ value: [], nextLink: "https://myvault.vault.azure.net.evil.test/keys" })
    ).rejects.toThrow("nextLink origin mismatch (SSRF blocked)");
    await expect(client.collectAll({ value: [], nextLink: "https://myvault.vault.azure.net:8443/keys" })).rejects.toThrow(
      "nextLink origin mismatch (SSRF blocked)"
    );
    expect(mock.calls).toHaveLength(0);
  });

  test("a self-referencing nextLink stops at the page guard", async () => {
    const mock = scriptedFetch([{ json: { value: [{ id: "loop" }], nextLink: `${VAULT}/keys` } }]);
    const client = new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT });
    const all = await client.collectAll({ value: [], nextLink: `${VAULT}/keys` });
    expect(mock.calls).toHaveLength(1000);
    expect(all).toHaveLength(999);
    expect(all.every((entry) => (entry as { id?: string }).id === "loop")).toBe(true);
  });
});

describe("chaos: MCP bounds", () => {
  test("maxresults is bounded and unknown query keys are refused", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "GetKeys");
    expect(tool?.inputSchema.safeParse({ maxresults: 25 }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ maxresults: 26 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ maxresults: 0 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ maxresults: 1.5 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ nope: 1 }).success).toBe(false);
  });

  test("query parameters reach the wire from a tool handler", async () => {
    const mock = scriptedFetch([{ json: { value: [] } }]);
    const tools = createMcpTools(new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT }));
    const tool = tools.find((entry) => entry.operationId === "GetCertificateVersions");
    if (!tool) {
      throw new Error("GetCertificateVersions tool missing");
    }
    const result = await tool.handler({ certificateName: "cert-1", maxresults: 3 });
    expect(result.isError).toBeUndefined();
    expect(mock.calls[0]?.url.pathname).toBe("/certificates/cert-1/versions");
    expect(mock.calls[0]?.url.searchParams.get("maxresults")).toBe("3");
  });

  test("a path parameter with hostile characters is refused by the schema", async () => {
    const mock = scriptedFetch([{ json: {} }]);
    const tools = createMcpTools(new KeyVaultClient({ fetch: mock.fetch, baseUrl: VAULT }));
    const target = tools.find((entry) => entry.operationId === "GetKeyVersions");
    if (!target) {
      throw new Error("GetKeyVersions tool missing");
    }
    const rejected = await target.handler({ keyName: "bad\nname" });
    expect(rejected.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("validation errors carry a distinguishable name", () => {
    const error = new ValidationError("blocked");
    expect(error.name).toBe("ValidationError");
    expect(error.message).toBe("blocked");
  });
});
