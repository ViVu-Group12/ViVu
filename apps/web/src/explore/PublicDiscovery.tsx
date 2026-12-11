import { useState } from 'react';
import { ExploreDiscoveryPanel } from './ExploreDiscoveryPanel';

function ignorePins() {}

export function PublicDiscovery({ signedIn }: { signedIn: boolean }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return (
    <main className="public-discovery" aria-label="Public discovery catalog">
      <ExploreDiscoveryPanel
        header={
          <header className="public-discovery-header">
            <h1>Discover Vietnam</h1>
            <a className="explore-link-btn" href={signedIn ? '/#explore' : '/login'}>
              {signedIn ? 'Open Goong map' : 'Sign in to use the map'}
            </a>
          </header>
        }
        onPlaces={ignorePins}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
    </main>
  );
}
