import type { EndpointRow } from "./types";

/**
 * Authentication + KKid allowance/APNS/chore operations.
 * Query parameters are encoded as `name:type[!]` (`!` = required).
 */
export const ENDPOINTS_PART_1: readonly EndpointRow[] = [
  {
    m: "PATCH",
    p: "/appkey",
    o: "appkey_patch",
    q: "app_key:s!,comments:s",
  },
  {
    m: "POST",
    p: "/appkey",
    o: "appkey_post",
    q: "username:s!,password:s!,supportsYubikey:b!",
  },
  {
    m: "PUT",
    p: "/appkey",
    o: "appkey_put",
    q: "app_key:s!",
  },
  {
    m: "PATCH",
    p: "/authentication/appkey",
    o: "auth_appkey_patch",
    q: "app_key:s!,comments:s",
  },
  {
    m: "POST",
    p: "/authentication/appkey",
    o: "auth_appkey_post",
    q: "username:s!,password:s!,supportsYubikey:b!",
  },
  {
    m: "PUT",
    p: "/authentication/appkey",
    o: "auth_appkey_put",
    q: "app_key:s!",
  },
  {
    m: "GET",
    p: "/authentication/authkey",
    o: "auth_authkey_get",
    q: "username:s!,password:s!,otp:s,deviceName:s,identifierForVendor:s",
  },
  {
    m: "PATCH",
    p: "/authentication/authkey",
    o: "auth_authkey_patch",
    q: "auth_key:s!,comments:s",
  },
  {
    m: "POST",
    p: "/authentication/authkey",
    o: "auth_authkey_post",
    q: "username:s!,password:s!,otp:s",
  },
  {
    m: "PUT",
    p: "/authentication/authkey",
    o: "auth_authkey_put",
    q: "auth_key:s!",
  },
  {
    m: "GET",
    p: "/authentication/verifyotp",
    o: "auth_verifyotp_get",
    q: "otp:s!",
  },
  {
    m: "GET",
    p: "/authkey",
    o: "authkey_get",
    q: "username:s!,password:s!,otp:s",
  },
  {
    m: "PATCH",
    p: "/authkey",
    o: "authkey_patch",
    q: "auth_key:s!,comments:s",
  },
  {
    m: "POST",
    p: "/authkey",
    o: "authkey_post",
    q: "username:s!,password:s!,otp:s",
  },
  {
    m: "PUT",
    p: "/authkey",
    o: "authkey_put",
    q: "auth_key:s!",
  },
  {
    m: "GET",
    p: "/kkid/allowance",
    o: "kkid_allowance_get",
    q: "kidUserId:i!,transactionDays:i",
  },
  {
    m: "POST",
    p: "/kkid/allowance",
    o: "kkid_allowance_post",
    q: "kidUserId:i!,amount:n!,description:s!,transactionType:s!",
  },
  {
    m: "POST",
    p: "/kkid/apns",
    o: "kkid_apns_post",
    q: "kidUserId:i!,tool:s!,token:s,devicename:s,title:s,message:s,badge:i,sound:s,section:s,priority:s",
  },
  {
    m: "DELETE",
    p: "/kkid/chorelist",
    o: "kkid_chorelist_delete",
    q: "idChoreList:i!",
  },
  {
    m: "GET",
    p: "/kkid/chorelist",
    o: "kkid_chorelist_get",
    q: "kidUsername:s,day:s,status:s,blockDash:b,optional:b,canSteal:b,includeCalendar:b",
  },
  {
    m: "POST",
    p: "/kkid/chorelist",
    o: "kkid_chorelist_post",
    q: "kidUsername:s!,day:s,nfcTag:s,status:s,choreName:s!,choreDescription:s,choreNumber:i,blockDash:b,oneTime:b,extraAllowance:i,optional:b,reassignable:b,canSteal:b,startDate:s,notes:s,requireObjectDetection:b,objectDetectionTag:s,updatedByAutomation:b,aiIcon:s,isCalendar:b",
  },
  {
    m: "PUT",
    p: "/kkid/chorelist",
    o: "kkid_chorelist_put",
    q: "idChoreList:i!,status:s,stolen:b,stolenBy:s,nfcTag:s,notes:s,latitude:i,longitude:i,altitude:i,updatedByAutomation:b,whereDay:s,whereStatus:s,whereName:s",
  },
];
