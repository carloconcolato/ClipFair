import { NewSessionClient } from "./new-session-client";

export default async function NewSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ game?: string }>;
}) {
  const { game } = await searchParams;
  return <NewSessionClient requestedGame={game} />;
}
