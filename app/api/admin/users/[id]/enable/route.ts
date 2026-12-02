import { adminUserActionRoute } from "@/lib/adminActionRoute";
import { enableUser } from "@/lib/services/adminUserActions";

export const POST = adminUserActionRoute((input) => enableUser(input));
