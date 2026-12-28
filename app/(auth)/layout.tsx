import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { verifyJWT } from "@/lib/auth";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (token && (await verifyJWT(token))) {
    redirect("/dashboard");
  }

  return <AppShell>{children}</AppShell>;
}
