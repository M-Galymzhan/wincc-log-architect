import { permanentRedirect } from 'next/navigation';

export default function LegacyComfortRedirect() {
  permanentRedirect('/ru/comfort');
}
