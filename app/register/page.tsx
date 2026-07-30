import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { currentUser } from "@/lib/authz";

export default async function RegisterPage() {
  if (await currentUser()) redirect("/groups");
  return <AuthForm mode="register" />;
}
