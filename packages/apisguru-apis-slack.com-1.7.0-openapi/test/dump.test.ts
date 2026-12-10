import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { OrchidClient } from "../src/client";

type Json = Record<string, unknown>;

const SPEC_PATH = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-slack.com-1.7.0-openapi.json"
);

function readSpec(): Json {
  return JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as Json;
}

describe("OpenAPI document metadata", () => {
  test("the package version follows the spec version", () => {
    const info = (readSpec().info ?? {}) as Json;
    expect(info.title).toBe("Slack Web API");
    expect(info.version).toBe("1.7.0");
    const pkg = JSON.parse(
      fs.readFileSync(path.join(import.meta.dir, "..", "package.json"), "utf8")
    ) as Json;
    expect(pkg.version).toBe(info.version);
    expect(pkg.name).toBe("@orchid/apisguru-apis-slack.com-1.7.0-openapi");
    expect(pkg.type).toBe("module");
  });

  test("the client default base URL is the spec server URL", () => {
    const servers = (readSpec().servers ?? []) as Array<Json>;
    const serverUrl = String(servers[0]?.url);
    expect(serverUrl).toBe("https://slack.com/api");
    expect(new OrchidClient().baseUrl).toBe(serverUrl);
  });
});
