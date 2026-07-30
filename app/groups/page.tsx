import { requirePageUser } from "@/lib/authz";
import { GroupsClient } from "./groups-client";

export default async function GroupsPage() {
  const user = await requirePageUser();
  return <GroupsClient userName={user.name} />;
}
