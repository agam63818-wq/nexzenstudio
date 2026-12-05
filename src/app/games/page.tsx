import { listGames } from '@/lib/queries';
import { ContentCard, EmptyState } from '@/components/ui/content-card';
import { PageHeader } from '@/components/ui/page-header';

import { publicPageMetadata } from '@/lib/public-metadata';

export const metadata = publicPageMetadata({ title: 'Games', description: 'Play online or download games with leaderboards and reviews.', path: '/games' });
export const revalidate = 60;

export default async function GamesPage() {
  const items = await listGames();
  return (
    <section className="mx-auto max-w-7xl px-4 py-16 md:px-8">
      <PageHeader
        title="Games"
        gradientTitle="Games"
        description="Play online or download — with leaderboards, screenshots, trailers and reviews."
        badge="15+ Builds"
      />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.length === 0 && <EmptyState label="games" />}
        {items.map((g) => (
          <ContentCard key={g.id} href={`/games/${g.slug}`} title={g.title} subtitle={g.description ?? undefined} meta="Game" />
        ))}
      </div>
    </section>
  );
}
