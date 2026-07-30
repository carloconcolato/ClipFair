import { requirePageUser } from "@/lib/authz";
import { AccountClient } from "./account-client";

export default async function AccountPage() {
  const user = await requirePageUser();
  return <AccountClient initialUser={user} />;
}
