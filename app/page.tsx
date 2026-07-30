import { redirect } from "next/navigation";
import { currentUser } from "@/lib/authz";

export default async function HomePage() {
  redirect((await currentUser()) ? "/groups" : "/login");
}
