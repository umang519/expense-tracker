import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyJWT } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import SettingsView from "@/components/settings/SettingsView";
import packageJson from "@/package.json";

export default async function SettingsPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value ?? "";
  const payload = await verifyJWT(token);
  if (!payload) redirect("/login");

  await connectDB();
  const user = await User.findById(payload.sub).select("-passwordHash").lean();
  if (!user) redirect("/login");

  const userData = {
    email: user.email,
    name: user.name ?? "",
    currency: user.currency ?? "INR",
    avatarUrl: user.avatarUrl,
    isAdmin: user.role === "admin",
  };

  return <SettingsView user={userData} appVersion={packageJson.version} />;
}
