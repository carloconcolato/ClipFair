import { requirePageUser } from "@/lib/authz";
import { InviteClient } from "./invite-client";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await requirePageUser();
  const { token } = await params;
  return <InviteClient token={token} />;
}
