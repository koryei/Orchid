import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS } from "../src/client";
import { ROWS, camel, pathParamsOf, snake } from "../src/endpoints";
import { MCP_TOOLS } from "../src/mcp";

describe("endpoint table", () => {
  test("has one row per OpenAPI operation with unique operation ids", () => {
    expect(ROWS).toHaveLength(61);
    expect(SDK_ENDPOINTS).toHaveLength(ROWS.length);
    expect(new Set(ROWS.map((row) => row[2])).size).toBe(ROWS.length);
    expect(new Set(ROWS.map((row) => `${row[0]} ${row[1]}`)).size).toBe(ROWS.length);
  });

  test("every row starts from the service base path", () => {
    for (const row of ROWS) {
      expect(row[1].startsWith("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}")).toBe(true);
    }
  });

  test("the manifest preserves the row order and fields", () => {
    ROWS.forEach((row, index) => {
      expect(SDK_ENDPOINTS[index]).toEqual({ method: row[0], path: row[1], operationId: row[2] });
    });
  });

  test("names convert between method, tool and selector forms", () => {
    expect(camel("Api_ListByService")).toBe("apiListByService");
    expect(camel("ApiGetEntityTag")).toBe("apiGetEntityTag");
    expect(snake("Api_ListByService")).toBe("api_list_by_service");
    expect(snake("ApiDiagnosticLogger_CheckEntityExists")).toBe("api_diagnostic_logger_check_entity_exists");
    expect(snake("ApiIssuAttachment_Head")).toBe("api_issu_attachment_head");
  });

  test("path parameters are extracted once, in template order", () => {
    expect(pathParamsOf("/apis/{apiId}/operations/{operationId}")).toEqual(["apiId", "operationId"]);
    expect(pathParamsOf("/apisByTags")).toEqual([]);
    expect(pathParamsOf("/a/{x}/b/{x}")).toEqual(["x"]);
  });

  test("every MCP tool mirrors its row", () => {
    expect(MCP_TOOLS).toHaveLength(ROWS.length);
    ROWS.forEach((row, index) => {
      const tool = MCP_TOOLS[index];
      expect(tool?.method).toBe(row[0]);
      expect(tool?.path).toBe(row[1]);
      expect(tool?.operationId).toBe(row[2]);
      expect(tool?.name).toBe(snake(row[2]));
    });
  });

  test("every tool schema requires each path parameter of its template", () => {
    ROWS.forEach((row, index) => {
      const tool = MCP_TOOLS[index];
      const required = pathParamsOf(row[1]);
      for (const name of required) {
        const missing = Object.fromEntries(required.filter((entry) => entry !== name).map((entry) => [entry, "x"]));
        expect(tool?.inputSchema.safeParse(missing).success).toBe(false);
      }
    });
  });

  test("the manifest lists each method at least once", () => {
    for (const method of ["GET", "PUT", "PATCH", "DELETE", "HEAD"]) {
      expect(SDK_ENDPOINTS.some((entry) => entry.method === method)).toBe(true);
    }
  });

  test("method counts agree with the table", () => {
    for (const method of ["GET", "PUT", "PATCH", "DELETE", "HEAD"]) {
      expect(SDK_ENDPOINTS.filter((entry) => entry.method === method)).toHaveLength(
        ROWS.filter((row) => row[0] === method).length
      );
    }
  });
});
