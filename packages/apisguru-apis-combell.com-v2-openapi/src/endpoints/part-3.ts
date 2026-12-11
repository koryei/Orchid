import type { EndpointRow } from "./row";

// Mailboxes and mail zones.
export const PART_3: EndpointRow[] = [
  ["GET", "/mailboxes", "GetMailboxes"],
  ["POST", "/mailboxes", "CreateMailbox"],
  ["DELETE", "/mailboxes/{mailboxName}", "DeleteMailbox"],
  ["GET", "/mailboxes/{mailboxName}", "GetMailbox"],
  ["PUT", "/mailboxes/{mailboxName}/autoforward", "ConfigureMailboxAutoForward"],
  ["PUT", "/mailboxes/{mailboxName}/autoreply", "ConfigureMailboxAutoReply"],
  ["PUT", "/mailboxes/{mailboxName}/password", "ChangeMailboxPassword"],
  ["GET", "/mailzones/{domainName}", "GetMailZone"],
  ["POST", "/mailzones/{domainName}/aliases", "CreateAlias"],
  ["DELETE", "/mailzones/{domainName}/aliases/{emailAddress}", "DeleteAlias"],
  ["PUT", "/mailzones/{domainName}/aliases/{emailAddress}", "ConfigureAlias"],
  ["PUT", "/mailzones/{domainName}/antispam", "ConfigureAntiSpam"],
  ["POST", "/mailzones/{domainName}/catchall", "CreateCatchAll"],
  ["DELETE", "/mailzones/{domainName}/catchall/{emailAddress}", "DeleteCatchAll"],
  ["POST", "/mailzones/{domainName}/smtpdomains", "CreateSmtpDomain"],
  ["DELETE", "/mailzones/{domainName}/smtpdomains/{hostname}", "DeleteSmtpDomain"],
  ["PUT", "/mailzones/{domainName}/smtpdomains/{hostname}", "ConfigureSmtpDomain"],
];
