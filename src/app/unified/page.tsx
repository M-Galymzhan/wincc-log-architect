import { permanentRedirect } from 'next/navigation';

export default function LegacyUnifiedRedirect() {
  permanentRedirect('/ru/unified');
}
