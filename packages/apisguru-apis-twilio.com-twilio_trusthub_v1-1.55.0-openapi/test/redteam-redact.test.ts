import { describe, expect, test } from "bun:test";
import { REDACTED, redact } from "../src/security.js";

const SECRET = "sk_live_redteam_secret_value";

describe("redteam: secret redaction", () => {
  test("replaces every occurrence of a real secret", () => {
    expect(redact(`token=${SECRET}`, [SECRET])).toBe(`token=${REDACTED}`);
    expect(redact(`${SECRET} and ${SECRET}`, [SECRET])).toBe(`${REDACTED} and ${REDACTED}`);
  });

  test("leaves text without a secret untouched", () => {
    expect(redact("nothing to hide", [SECRET])).toBe("nothing to hide");
    expect(redact("short", ["abc"])).toBe("short");
  });
});
