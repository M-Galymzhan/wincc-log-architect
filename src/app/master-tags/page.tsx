import { permanentRedirect } from 'next/navigation';

export default function LegacyMasterTagsRedirect() {
  permanentRedirect('/ru/master-tags');
}
