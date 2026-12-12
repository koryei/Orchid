import { describe, expect, test } from "bun:test";
import { ENDPOINT_ROWS, PATHS, SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/endpoints";
import { TOOL_ROWS } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/tools";
import { errorResult, harden, textResult } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/mcp";
import { providerSchema } from "@factory/core/kits/apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger/schemas";
import { OrchidClient } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";

describe("table-driven surface", () => {
  test("the endpoint table is the single source of the manifest", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ENDPOINT_ROWS.length);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual(ENDPOINT_ROWS.map((row) => row[2]));
    expect(new Set(ENDPOINT_ROWS.map((row) => `${row[0]} ${row[1]}`)).size).toBe(ENDPOINT_ROWS.length);
  });

  test("every path template is rooted, absolute and free of traversal", () => {
    for (const path of Object.values(PATHS)) {
      expect(path.startsWith("/")).toBe(true);
      expect(path.startsWith("//")).toBe(false);
      expect(path.includes("..")).toBe(false);
      expect(path.includes("://")).toBe(false);
    }
  });

  test("every tool row maps onto exactly one endpoint row", () => {
    expect(TOOL_ROWS).toHaveLength(ENDPOINT_ROWS.length);
    const ids = new Set(ENDPOINT_ROWS.map((row) => row[2]));
    for (const row of TOOL_ROWS) {
      expect(ids.has(row.operationId)).toBe(true);
      expect(typeof row.schema.safeParse).toBe("function");
    }
    expect(new Set(TOOL_ROWS.map((row) => row.name)).size).toBe(TOOL_ROWS.length);
  });

  test("the catalogue is rebuilt per client without sharing state", () => {
    const first = new OrchidClient({ subscriptionId: SUB_ID });
    const second = new OrchidClient({ subscriptionId: "other-subscription" });
    expect(first.subscriptionId).toBe(SUB_ID);
    expect(second.subscriptionId).toBe("other-subscription");
    expect(MCP_TOOLS).toHaveLength(TOOL_ROWS.length);
  });
});

describe("result envelopes", () => {
  test("textResult serialises values and passes strings through", () => {
    expect(textResult({ a: 1 }).content[0]?.text).toBe('{"a":1}');
    expect(textResult("plain").content[0]?.text).toBe("plain");
    expect(textResult(undefined).content[0]?.text).toBe("null");
  });

  test("errorResult prefixes a known status and falls back for unknown errors", () => {
    expect(errorResult(new Error("boom")).content[0]?.text).toBe("boom");
    expect(errorResult("not-an-error").content[0]?.text).toBe("Unknown error");
    expect(errorResult(new Error("boom")).isError).toBe(true);
  });

  test("harden refuses a hostile payload before the inner handler runs", async () => {
    let called = false;
    const tool = harden(
      {
        description: "probe",
        handler: async () => {
          called = true;
          return textResult("ok");
        },
        inputSchema: providerSchema,
        method: "GET",
        name: "probe",
        operationId: "Operations_List",
        path: PATHS.operations,
      },
      () => {
        throw new Error("Forbidden property name: __proto__");
      },
      (text) => text
    );
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden property name");
    expect(called).toBe(false);
  });

  test("harden redacts the error text of the inner handler", async () => {
    const tool = harden(
      {
        description: "probe",
        handler: async () => ({ content: [{ type: "text", text: "Bearer secret" }], isError: true }),
        inputSchema: providerSchema,
        method: "GET",
        name: "probe",
        operationId: "Operations_List",
        path: PATHS.operations,
      },
      (input) => input,
      (text) => text.replace("secret", "[redacted]")
    );
    const result = await tool.handler({});
    expect(result.content[0]?.text).toBe("Bearer [redacted]");
  });
});
