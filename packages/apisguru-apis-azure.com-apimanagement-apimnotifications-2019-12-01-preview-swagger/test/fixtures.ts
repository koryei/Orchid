import type {
  NotificationCollection,
  NotificationContract,
  RecipientEmailCollection,
  RecipientEmailContract,
  RecipientUserCollection,
  RecipientUserContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const NOTIFICATION_NAME = "RequestPublisherNotificationMessage";
export const EMAIL = "contoso@live.com";
export const USER_ID = "576823d0a40f7e74ec07d642";

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const NOTIFICATIONS_PATH = `${SERVICE_PATH}/notifications`;
export const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/${NOTIFICATION_NAME}`;
export const RECIPIENT_EMAILS_PATH = `${NOTIFICATION_PATH}/recipientEmails`;
export const RECIPIENT_EMAIL_PATH = `${RECIPIENT_EMAILS_PATH}/${EMAIL}`;
export const RECIPIENT_USERS_PATH = `${NOTIFICATION_PATH}/recipientUsers`;
export const RECIPIENT_USER_PATH = `${RECIPIENT_USERS_PATH}/${USER_ID}`;

export const NOTIFICATION: NotificationContract = {
  id: NOTIFICATION_PATH,
  name: NOTIFICATION_NAME,
  type: "Microsoft.ApiManagement/service/notifications",
  properties: {
    description: "Subscription requests requiring approval.",
    recipients: { emails: [EMAIL], users: [`${SERVICE_PATH}/users/${USER_ID}`] },
    title: "Subscription requests (requiring approval)",
  },
};

export const NOTIFICATION_PAGE: NotificationCollection = {
  nextLink: "",
  value: [NOTIFICATION],
};

export const RECIPIENT_EMAIL: RecipientEmailContract = {
  id: RECIPIENT_EMAIL_PATH,
  name: EMAIL,
  type: "Microsoft.ApiManagement/service/notifications/recipientEmails",
  properties: { email: EMAIL },
};

export const RECIPIENT_EMAIL_PAGE: RecipientEmailCollection = {
  nextLink: "",
  value: [RECIPIENT_EMAIL],
};

export const RECIPIENT_USER: RecipientUserContract = {
  id: RECIPIENT_USER_PATH,
  name: USER_ID,
  type: "Microsoft.ApiManagement/service/notifications/recipientUsers",
  properties: { userId: `${SERVICE_PATH}/users/${USER_ID}` },
};

export const RECIPIENT_USER_PAGE: RecipientUserCollection = {
  nextLink: "",
  value: [RECIPIENT_USER],
};

export const ERROR_BODY = {
  error: { code: "NotFound", message: "Resource not found", details: [] },
};
