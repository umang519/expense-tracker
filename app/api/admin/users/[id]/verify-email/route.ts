import { adminUserActionRoute } from "@/lib/adminActionRoute";
import { markEmailVerified } from "@/lib/services/adminUserActions";

export const POST = adminUserActionRoute((input) => markEmailVerified(input));
