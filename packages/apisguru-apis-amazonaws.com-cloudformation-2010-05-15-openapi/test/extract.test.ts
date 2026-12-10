import { describe, expect, test } from "bun:test";
import { ACTIONS, HTTP_METHODS, SDK_ENDPOINTS, actionPath } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

describe("OpenAPI operation parity", () => {
  test("every action is exposed once per HTTP verb", () => {
    const expected = ACTIONS.flatMap((action) =>
      HTTP_METHODS.map((method) => `${method} ${actionPath(action.name)}`)
    );
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(expected);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(expected);
  });

  test("operation ids follow the OpenAPI GET_/POST_ naming", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const action = endpoint.path.replace("/#Action=", "");
      expect(endpoint.operationId).toBe(`${endpoint.method}_${action}`);
    }
  });

  test("action names are unique and stable across the manifest", () => {
    const names = ACTIONS.map((a) => a.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names[0]).toBe("ActivateOrganizationsAccess");
    expect(names[names.length - 1]).toBe("ValidateTemplate");
  });
});
