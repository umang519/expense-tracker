import { adminUserActionRoute } from "@/lib/adminActionRoute";
import { resendVerification } from "@/lib/services/adminUserActions";

export const POST = adminUserActionRoute((input) => resendVerification(input));
