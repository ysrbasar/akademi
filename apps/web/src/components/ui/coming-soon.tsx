import { Clock } from 'lucide-react';
import { Badge } from './badge';

/**
 * Henüz backend'i bulunmayan özellikler için açık işaret. Sahte veri göstermek yerine
 * özelliğin hangi geliştirme fazında açılacağını belirtir.
 */
export function PhaseBadge({ phase }: { phase: number }) {
  return (
    <Badge tone="neutral" title={`Bu özellik geliştirme planının ${phase}. fazında açılacak.`}>
      <Clock aria-hidden />
      Faz {phase}
    </Badge>
  );
}
