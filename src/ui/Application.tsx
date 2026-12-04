import { capacitesStore } from '../store/capacitesStore';
import { HorsClaude } from './HorsClaude';
import { Shell } from './shell/Shell';

// Hors claude.ai en production : ni shell ni diagnostic.
export function Application() {
  const mode = capacitesStore((s) => s.plateforme?.mode ?? null);
  if (mode === 'hors-claude') return <HorsClaude />;
  return <Shell />;
}
