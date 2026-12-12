/**
 * Endpoint table, part 2 of 2: string tables, variables and timers.
 * One row is `"<METHOD> <path> <operationId>"`.
 */
export const ROWS_2: readonly string[] = [
  "GET /device/strategy/tables/strings readStringTables",
  "GET /device/strategy/tables/strings/{tableName} readStringTable",
  "POST /device/strategy/tables/strings/{tableName} writeStringTable",
  "GET /device/strategy/tables/strings/{tableName}/{index} readStringTableElement",
  "POST /device/strategy/tables/strings/{tableName}/{index} writeStringTableElement",
  "GET /device/strategy/vars/downTimers readDownTimerVars",
  "GET /device/strategy/vars/downTimers/{downTimerName}/value readDownTimerValue",
  "GET /device/strategy/vars/floats readFloatVars",
  "GET /device/strategy/vars/floats/{floatName} readFloatVar",
  "POST /device/strategy/vars/floats/{floatName} writeFloatVar",
  "GET /device/strategy/vars/int32s readInt32Vars",
  "GET /device/strategy/vars/int32s/{int32Name} readInt32Var",
  "POST /device/strategy/vars/int32s/{int32Name} writeInt32Var",
  "GET /device/strategy/vars/int64s readInt64Vars",
  "GET /device/strategy/vars/int64s/_string readInt64VarsAsStrings",
  "GET /device/strategy/vars/int64s/{int64Name} readInt64Var",
  "POST /device/strategy/vars/int64s/{int64Name} writeInt64Var",
  "GET /device/strategy/vars/int64s/{int64Name}/_string readInt64VarAsString",
  "POST /device/strategy/vars/int64s/{int64Name}/_string writeInt64VarAsString",
  "GET /device/strategy/vars/strings readStringVars",
  "GET /device/strategy/vars/strings/{stringName} readStringVar",
  "POST /device/strategy/vars/strings/{stringName} writeStringVar",
  "GET /device/strategy/vars/upTimers readUpTimerVars",
  "GET /device/strategy/vars/upTimers/{upTimerName}/value readUpTimerValue",
];
