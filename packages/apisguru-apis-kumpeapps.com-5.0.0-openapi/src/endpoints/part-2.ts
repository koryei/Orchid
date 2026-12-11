import type { EndpointRow } from "./types";

/**
 * KKid user, share link and wishlist operations.
 * Query parameters are encoded as `name:type[!]` (`!` = required).
 */
export const ENDPOINTS_PART_2: readonly EndpointRow[] = [
  {
    m: "POST",
    p: "/kkid/masteruser",
    o: "kkid_masteruser_post",
    q: "username:s!,password:s!,email:s!,firstName:s!,lastName:s!",
  },
  {
    m: "GET",
    p: "/kkid/share",
    o: "kkid_share_get",
    q: "linkUserId:s!,link:s!,scope:s!,scope2:s,scope3:s,scope4:s",
  },
  {
    m: "GET",
    p: "/kkid/user",
    o: "kkid_user_get",
    q: "enableBool:b",
  },
  {
    m: "DELETE",
    p: "/kkid/userlist",
    o: "kkid_userlist_delete",
    q: "userID:i!",
  },
  {
    m: "GET",
    p: "/kkid/userlist",
    o: "kkid_userlist_get",
    q: "isChild:b,isActive:b,isAdmin:b,enableAllowance:b,enableChores:b,userID:i,username:s,email:s",
  },
  {
    m: "POST",
    p: "/kkid/userlist",
    o: "kkid_userlist_post",
    q: "username:s!,password:s!,email:s!,firstName:s!,lastName:s!",
  },
  {
    m: "PUT",
    p: "/kkid/userlist",
    o: "kkid_userlist_put",
    q: "userID:i!,username:s!,email:s!,firstName:s!,lastName:s!,emoji:s,tmdbKey:s,enableWishList:b,enableChores:b,enableAllowance:b,enableAdmin:b,enableTmdb:b,enableObjectDetection:b",
  },
  {
    m: "DELETE",
    p: "/kkid/wishlist",
    o: "kkid_wishlist_delete",
    q: "wishId:i!",
  },
  {
    m: "GET",
    p: "/kkid/wishlist",
    o: "kkid_wishlist_get",
    q: "kidUserId:i",
  },
  {
    m: "POST",
    p: "/kkid/wishlist",
    o: "kkid_wishlist_post",
    q: "kidUserId:i!,title:s!,description:s,priority:i,link:s",
  },
  {
    m: "PUT",
    p: "/kkid/wishlist",
    o: "kkid_wishlist_put",
    q: "wishId:i!,title:s,description:s,priority:i,link:s",
  },
];
