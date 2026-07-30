import { AppShell } from "@/components/app-shell";
import { GroupProvider } from "@/components/group-context";
import { requireGroupMember } from "@/lib/authz";

export default async function GroupLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, group, membership } = await requireGroupMember(slug, {
    by: "slug",
  });
  return (
    <GroupProvider
      group={{
        id: group.id,
        slug: group.slug,
        name: group.name,
        imageUrl: group.imageUrl,
        membershipId: membership.id,
        userId: user.id,
      }}
    >
      <AppShell
        group={{
          name: group.name,
          slug: group.slug,
          imageUrl: group.imageUrl,
        }}
        user={{ name: user.name }}
      >
        {children}
      </AppShell>
    </GroupProvider>
  );
}
