import { ROWS_1 } from "./part-1";
import { ROWS_2 } from "./part-2";
import { ROWS_3 } from "./part-3";

/** How a route passes its arguments to the transport. */
export type ArgKind = "body" | "query" | "options";

/** One decoded route row. */
export interface Route {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly args: ArgKind;
}

/** Friendly SDK method names for operations whose operationId reads poorly. */
const ALIAS: Readonly<Record<string, string>> = {
  getDistrictsInState: "getDistricts",
  getAccountInformation: "getAccount",
  cert: "getCert",
  generatereKycAadharOTP: "accountAadhaarGenerateOtp",
};

/** All rows joined into one newline separated table. */
const TABLE = `${ROWS_1}\n${ROWS_2}\n${ROWS_3}`;

const used = new Set<string>();

/**
 * Every operation of the OpenAPI document, decoded from the compact rows.
 *
 * The SDK method name comes from the operationId with its `Using<VERB>`
 * suffix removed; colliding names get a numeric suffix so the surface (and
 * the derived MCP tool names) stay unique.
 */
export const ROUTES: readonly Route[] = TABLE.split("\n").map((row) => {
  const [method = "", rest = "", operationId = "", flag] = row.split(" ");
  const base = operationId.replace(/Using[A-Z]+(_\d+)?$/, "$1");
  const stem = ALIAS[base] ?? base;
  let name = stem;
  for (let i = 1; used.has(name.toLowerCase()); i += 1) {
    name = `${stem}${i}`;
  }
  used.add(name.toLowerCase());
  return {
    name: name.charAt(0).toLowerCase() + name.slice(1),
    method,
    path: `/v1${rest}`,
    operationId,
    args: flag === "b" ? "body" : flag === "q" ? "query" : method === "POST" ? "body" : "options",
  };
});
