import { adminUserActionRoute } from "@/lib/adminActionRoute";
import { disableUser } from "@/lib/services/adminUserActions";
import { AdminDisableUserSchema } from "@/lib/validation";

export const POST = adminUserActionRoute((input, body) => disableUser(input, body.reason), AdminDisableUserSchema);
