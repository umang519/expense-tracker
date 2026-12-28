import { redirect } from "next/navigation";
import VerifyEmailForm from "@/components/auth/VerifyEmailForm";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[] }>;
}) {
  const { email } = await searchParams;
  if (typeof email !== "string" || !email) redirect("/register");
  return <VerifyEmailForm email={email} />;
}
