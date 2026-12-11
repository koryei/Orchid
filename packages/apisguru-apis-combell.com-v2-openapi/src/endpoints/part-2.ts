import type { EndpointRow } from "./row";

// Linux hostings.
export const PART_2: EndpointRow[] = [
  ["GET", "/linuxhostings", "GetLinuxHostings"],
  ["GET", "/linuxhostings/{domainName}", "GetLinuxHosting"],
  ["PUT", "/linuxhostings/{domainName}/ftp/configuration", "ConfigureFtp"],
  ["PUT", "/linuxhostings/{domainName}/phpsettings/apcu", "ChangeApcu"],
  ["GET", "/linuxhostings/{domainName}/phpsettings/availableversions", "GetAvailablePhpVersions"],
  ["PUT", "/linuxhostings/{domainName}/phpsettings/memorylimit", "ChangePhpMemoryLimit"],
  ["PUT", "/linuxhostings/{domainName}/phpsettings/version", "ChangePhpVersion"],
  ["GET", "/linuxhostings/{domainName}/scheduledtasks", "GetScheduledTasks"],
  ["POST", "/linuxhostings/{domainName}/scheduledtasks", "AddScheduledTasks"],
  ["DELETE", "/linuxhostings/{domainName}/scheduledtasks/{scheduledTaskId}", "DeleteScheduledTask"],
  ["GET", "/linuxhostings/{domainName}/scheduledtasks/{scheduledTaskId}", "GetScheduledTask"],
  ["PUT", "/linuxhostings/{domainName}/scheduledtasks/{scheduledTaskId}", "ConfigureScheduledTask"],
  ["PUT", "/linuxhostings/{domainName}/settings/gzipcompression", "ChangeGzipCompression"],
  ["POST", "/linuxhostings/{domainName}/sites/{siteName}/hostheaders", "CreateHostHeader"],
  ["PUT", "/linuxhostings/{domainName}/sites/{siteName}/http2/configuration", "ConfigureHttp2"],
  ["PUT", "/linuxhostings/{domainName}/ssh/configuration", "ConfigureSsh"],
  ["GET", "/linuxhostings/{domainName}/ssh/keys", "GetSshKeys"],
  ["POST", "/linuxhostings/{domainName}/ssh/keys", "AddSshKey"],
  ["DELETE", "/linuxhostings/{domainName}/ssh/keys/{fingerprint}", "DeleteSshKey"],
  ["PUT", "/linuxhostings/{domainName}/sslsettings/{hostname}/autoredirect", "ChangeAutoRedirect"],
  ["PUT", "/linuxhostings/{domainName}/sslsettings/{hostname}/letsencrypt", "ChangeLetsEncrypt"],
  ["POST", "/linuxhostings/{domainName}/subsites", "CreateSubsite"],
  ["DELETE", "/linuxhostings/{domainName}/subsites/{siteName}", "DeleteSubsite"],
];
