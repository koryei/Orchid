import type {
  DisableSerialConsoleResult,
  EnableSerialConsoleResult,
  GetSerialConsoleSubscriptionNotFound,
  SerialConsoleOperations,
  SerialConsoleStatus,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";

export const CONSOLE_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.SerialConsole/consoleServices/default`;

export const OPERATIONS: SerialConsoleOperations = {
  value: [
    {
      display: {
        description: "Retrieves the current subscription state",
        operation: "Default",
        provider: "Microsoft.SerialConsole",
        resource: "Serial Console instance",
      },
      isDataAction: "false",
      name: "Microsoft.SerialConsole/consoleServices/read",
    },
    {
      display: {
        description: "Disable Serial Console for a subscription",
        operation: "Disable Console",
        provider: "Microsoft.SerialConsole",
        resource: "Serial Console instance",
      },
      isDataAction: "false",
      name: "Microsoft.SerialConsole/consoleServices/disableConsole/action",
    },
  ],
};

export const STATUS: SerialConsoleStatus = { disabled: false };

export const DISABLED: DisableSerialConsoleResult = { disabled: true };

export const ENABLED: EnableSerialConsoleResult = { disabled: false };

export const NOT_FOUND: GetSerialConsoleSubscriptionNotFound = {
  code: "SubscriptionNotFound",
  message: "The subscription '00000000-00000-0000-0000-000000000000' could not be found.",
};
