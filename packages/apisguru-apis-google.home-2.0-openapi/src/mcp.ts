/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Home
 * Local API (2.0).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link GoogleHomeClient}.
 */
import { z } from "zod";
import { GoogleHomeClient } from "./client";

/** A single MCP tool exposing one Google Home operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: GoogleHomeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  call: (client: GoogleHomeClient, input: z.infer<S>) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function op<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (args: unknown, client: GoogleHomeClient): Promise<unknown> =>
      spec.call(client, spec.inputSchema.parse(args)),
  };
}

// ---- shared input schemas --------------------------------------------------

const noArgs = z.object({}).strict();

const macAddress = z
  .string()
  .regex(/^([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}$/, "Expected a colon-separated MAC address");

const nightModeWindow = z
  .object({
    days: z.array(z.number().int().min(0).max(6)),
    length_hours: z.number(),
    start_hour: z.number(),
  })
  .strict();

const accessibilityBody = z
  .object({
    hotword_enabled: z.boolean().optional(),
    endpoint_enabled: z.boolean().optional(),
  })
  .strict();

const idsBody = z.object({ ids: z.array(z.string().min(1)).min(1) }).strict();

const alarmVolumeBody = z.object({ volume: z.number().min(0).max(1).optional() }).strict();

const readyStatusBody = z
  .object({ play_ready_message: z.boolean(), user_id: z.string().min(1) })
  .strict();

const notificationsBody = z.object({ notifications_enabled: z.boolean().optional() }).strict();

const nightModeBody = z
  .object({
    enabled: z.boolean().optional(),
    do_not_disturb: z.boolean().optional(),
    led_brightness: z.number().min(0).max(1).optional(),
    volume: z.number().min(0).max(1).optional(),
    demo_to_user: z.boolean().optional(),
    windows: z.array(nightModeWindow).optional(),
  })
  .strict();

const bondBody = z.object({ mac_address: macAddress, bond: z.boolean() }).strict();

const connectBody = z
  .object({ mac_address: macAddress, connect: z.boolean(), profile: z.number().int().nonnegative() })
  .strict();

const discoveryBody = z.object({ enable_discovery: z.boolean() }).strict();

const bluetoothScanBody = z
  .object({ enable: z.boolean(), clear_results: z.boolean(), timeout: z.number().int().nonnegative() })
  .strict();

const wifiConnectBody = z
  .object({
    bssid: z.string().min(1),
    signal_level: z.number().int(),
    ssid: z.string().min(1),
    wpa_auth: z.number().int().nonnegative(),
    wpa_cipher: z.number().int().nonnegative(),
    enc_passwd: z.string().min(1),
  })
  .strict();

const eurekaInfoQuery = z
  .object({ params: z.string().min(1), options: z.string().min(1), nonce: z.number().int() })
  .strict();

const forgetWifiBody = z.object({ wpa_id: z.number().int().nonnegative() }).strict();

const appDeviceIdBody = z.object({ app_id: z.string().min(1) }).strict();

const rebootBody = z.object({ params: z.enum(["now", "fdr"]) }).strict();

const setEurekaInfoBody = z
  .object({
    name: z.string().min(1).optional(),
    settings: z.object({ control_notifications: z.number().int().optional() }).strict().optional(),
    opt_in: z
      .object({
        opencast: z.boolean().optional(),
        preview_channel: z.boolean().optional(),
        remote_ducking: z.boolean().optional(),
        stats: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const speedTestBody = z.object({ url: z.string().url() }).strict();

const equalizerShelf = z.object({ gain_db: z.number().int() }).strict();

const equalizerBody = z
  .object({ low_shelf: equalizerShelf.optional(), high_shelf: equalizerShelf.optional() })
  .strict()
  .refine((value) => value.low_shelf !== undefined || value.high_shelf !== undefined, {
    message: "At least one of low_shelf or high_shelf is required",
  });

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  op({
    name: "legal_notice",
    description: "Read the licenses of programs used by Home.",
    method: "GET",
    path: "/NOTICE.html.gz",
    inputSchema: noArgs,
    call: (c) => c.legalNotice(),
  }),
  op({
    name: "accessibility",
    description: "Read or write Accessibility sound settings (hotword and endpoint sounds).",
    method: "POST",
    path: "/assistant/a11y_mode",
    inputSchema: accessibilityBody,
    call: (c, i) => c.accessibility(i),
  }),
  op({
    name: "get_alarms_and_timers",
    description: "List all active alarms and timers with their ids and status.",
    method: "GET",
    path: "/assistant/alarms",
    inputSchema: noArgs,
    call: (c) => c.getAlarmsAndTimers(),
  }),
  op({
    name: "delete_alarms_and_timers",
    description: "Delete alarms and timers by id.",
    method: "POST",
    path: "/assistant/alarms/delete",
    inputSchema: idsBody,
    call: (c, i) => c.deleteAlarmsAndTimers(i),
  }),
  op({
    name: "alarm_volume",
    description: "Read or write the alarms and timers volume (0 to 1).",
    method: "POST",
    path: "/assistant/alarms/volume",
    inputSchema: alarmVolumeBody,
    call: (c, i) => c.alarmVolume(i),
  }),
  op({
    name: "check_ready_status",
    description: "Check the device ready status and optionally play the ready message.",
    method: "POST",
    path: "/assistant/check_ready_status",
    inputSchema: readyStatusBody,
    call: (c, i) => c.checkReadyStatus(i),
  }),
  op({
    name: "do_not_disturb",
    description: "Read or write the Do Not Disturb notification flag.",
    method: "POST",
    path: "/assistant/notifications",
    inputSchema: notificationsBody,
    call: (c, i) => c.doNotDisturb(i),
  }),
  op({
    name: "set_night_mode_params",
    description: "Read or write night mode parameters such as brightness, volume and windows.",
    method: "POST",
    path: "/assistant/set_night_mode_params",
    inputSchema: nightModeBody,
    call: (c, i) => c.setNightModeParams(i),
  }),
  op({
    name: "forget_paired_device",
    description: "Forget a paired bluetooth device by MAC address.",
    method: "POST",
    path: "/bluetooth/bond",
    inputSchema: bondBody,
    call: (c, i) => c.forgetPairedDevice(i),
  }),
  op({
    name: "pair_with_speaker",
    description: "Pair with a bluetooth speaker by MAC address.",
    method: "POST",
    path: "/bluetooth/connect",
    inputSchema: connectBody,
    call: (c, i) => c.pairWithSpeaker(i),
  }),
  op({
    name: "change_discoverability",
    description: "Enable or disable bluetooth discoverability of Home.",
    method: "POST",
    path: "/bluetooth/discovery",
    inputSchema: discoveryBody,
    call: (c, i) => c.changeDiscoverability(i),
  }),
  op({
    name: "get_paired_devices",
    description: "List every paired (bonded) bluetooth device.",
    method: "GET",
    path: "/bluetooth/get_bonded",
    inputSchema: noArgs,
    call: (c) => c.getPairedDevices(),
  }),
  op({
    name: "scan_for_devices",
    description: "Start a bluetooth scan for nearby speakers and devices.",
    method: "POST",
    path: "/bluetooth/scan",
    inputSchema: bluetoothScanBody,
    call: (c, i) => c.scanForDevices(i),
  }),
  op({
    name: "get_bluetooth_scan_results",
    description: "Return the results of the last bluetooth scan.",
    method: "GET",
    path: "/bluetooth/scan_results",
    inputSchema: noArgs,
    call: (c) => c.getBluetoothScanResults(),
  }),
  op({
    name: "get_bluetooth_status",
    description: "Return discovery, scanning and connected device state for bluetooth.",
    method: "GET",
    path: "/bluetooth/status",
    inputSchema: noArgs,
    call: (c) => c.getBluetoothStatus(),
  }),
  op({
    name: "get_configured_networks",
    description: "List every saved Wi-Fi network with its wpa_id.",
    method: "GET",
    path: "/configured_networks",
    inputSchema: noArgs,
    call: (c) => c.getConfiguredNetworks(),
  }),
  op({
    name: "connect_to_wifi_network",
    description: "Connect Home to a Wi-Fi network using an encrypted password.",
    method: "POST",
    path: "/connect_wifi",
    inputSchema: wifiConnectBody,
    call: (c, i) => c.connectToWifiNetwork(i),
  }),
  op({
    name: "get_eureka_info",
    description: "Return device information filtered by a comma separated params list.",
    method: "GET",
    path: "/eureka_info",
    inputSchema: eurekaInfoQuery,
    call: (c, i) => c.getEurekaInfo(i),
  }),
  op({
    name: "forget_wifi_network",
    description: "Forget a saved Wi-Fi network by wpa_id.",
    method: "POST",
    path: "/forget_wifi",
    inputSchema: forgetWifiBody,
    call: (c, i) => c.forgetWifiNetwork(i),
  }),
  op({
    name: "get_app_device_id",
    description: "Return the app device id, certificate and signed data for an app id.",
    method: "POST",
    path: "/get_app_device_id",
    inputSchema: appDeviceIdBody,
    call: (c, i) => c.getAppDeviceId(i),
  }),
  op({
    name: "get_chromecast_icon",
    description: "Fetch the Chromecast device icon redirect.",
    method: "GET",
    path: "/icon.png",
    inputSchema: noArgs,
    call: (c) => c.getChromecastIcon(),
  }),
  op({
    name: "get_offer",
    description: "Return a fresh token used by the Home app to fetch offers.",
    method: "GET",
    path: "/offer",
    inputSchema: noArgs,
    call: (c) => c.getOffer(),
  }),
  op({
    name: "reboot",
    description: "Reboot the device (now) or factory reset it (fdr).",
    method: "POST",
    path: "/reboot",
    inputSchema: rebootBody,
    call: (c, i) => c.reboot(i),
  }),
  op({
    name: "get_wifi_scan_results",
    description: "Return the cached list of nearby Wi-Fi access points.",
    method: "GET",
    path: "/scan_results",
    inputSchema: noArgs,
    call: (c) => c.getWifiScanResults(),
  }),
  op({
    name: "scan_for_networks",
    description: "Trigger a Wi-Fi scan whose results are then read from scan_results.",
    method: "POST",
    path: "/scan_wifi",
    inputSchema: noArgs,
    call: (c) => c.scanForNetworks(),
  }),
  op({
    name: "set_eureka_info",
    description: "Write a subset of eureka info fields such as name, settings and opt-in flags.",
    method: "POST",
    path: "/set_eureka_info",
    inputSchema: setEurekaInfoBody,
    call: (c, i) => c.setEurekaInfo(i),
  }),
  op({
    name: "get_supported_locales",
    description: "List every locale supported by the device.",
    method: "GET",
    path: "/supported_locales",
    inputSchema: noArgs,
    call: (c) => c.getSupportedLocales(),
  }),
  op({
    name: "get_supported_timezones",
    description: "List every timezone supported by the device.",
    method: "GET",
    path: "/supported_timezones",
    inputSchema: noArgs,
    call: (c) => c.getSupportedTimezones(),
  }),
  op({
    name: "test_internet_download_speed",
    description: "Measure internet download speed against a sample file URL.",
    method: "POST",
    path: "/test_internet_download_speed",
    inputSchema: speedTestBody,
    call: (c, i) => c.testInternetDownloadSpeed(i),
  }),
  op({
    name: "set_equalizer_values",
    description: "Set the equalizer low shelf (bass) and high shelf (treble) gains.",
    method: "POST",
    path: "/user_eq/set_equalizer",
    inputSchema: equalizerBody,
    call: (c, i) => c.setEqualizerValues(i),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: GoogleHomeClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
