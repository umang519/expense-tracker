import { adminUserActionRoute } from "@/lib/adminActionRoute";
import { revokeUserSessions } from "@/lib/services/adminUserActions";

export const POST = adminUserActionRoute((input) => revokeUserSessions(input));
