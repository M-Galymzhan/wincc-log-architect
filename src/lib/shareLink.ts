import type { ActiveTab, Language, ProjectState } from './types';
import { CURRENT_SCHEMA_VERSION, migrateProjectState } from './projectDefaults';

/**
 * A link that carries the calculation of one tab. The data sits after "#", so the browser never
 * sends it to the server. Format: #calc=1.<base64url of deflated JSON>.
 */

const HASH = /^#calc=1\.([A-Za-z0-9_-]+)/;
/** A longer link may be cut by a messenger, the JSON file is safer. */
export const LONG_LINK_CHARS = 4_000;
/** Beyond this the link is not offered at all. */
export const MAX_LINK_CHARS = 100_000;
/** Protects the page from a small link that unpacks into gigabytes. */
const MAX_UNPACKED_BYTES = 8_000_000;

export interface SharedCalculation {
  tab: ActiveTab;
  state: ProjectState;
}

export function isShareHash(hash: string): boolean {
  return hash.startsWith('#calc=');
}

async function transform(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
  limit = Infinity
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error('The shared calculation is too large');
    }
    chunks.push(new Uint8Array(value));
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8_192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8_192));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** The same keys as in the JSON file, so both go through one validation. */
function pickTab(state: ProjectState, tab: ActiveTab) {
  switch (tab) {
    case 'unified':
      return { unified: { tags: state.unifiedTags, config: state.unifiedConfig } };
    case 'comfort':
      return { comfort: { tags: state.comfortTags, config: state.comfortConfig } };
    case 'professional':
      return { professional: { tags: state.proTags, config: state.proConfig } };
    default:
      return { masterTags: state.masterTags };
  }
}

export async function encodeShareHash(state: ProjectState, tab: ActiveTab): Promise<string> {
  const json = JSON.stringify({ schemaVersion: CURRENT_SCHEMA_VERSION, ...pickTab(state, tab) });
  const packed = await transform(
    new Uint8Array(new TextEncoder().encode(json)),
    new CompressionStream('deflate-raw')
  );
  return `#calc=1.${toBase64Url(packed)}`;
}

/** Returns null for a damaged, truncated or foreign link. */
export async function decodeShareHash(hash: string, lang: Language): Promise<SharedCalculation | null> {
  const match = HASH.exec(hash);
  if (!match) return null;
  try {
    const bytes = await transform(
      fromBase64Url(match[1]),
      new DecompressionStream('deflate-raw'),
      MAX_UNPACKED_BYTES
    );
    const raw = JSON.parse(new TextDecoder().decode(bytes));
    const { state, loaded } = migrateProjectState(raw, lang);
    if (!loaded) return null;
    const tab: ActiveTab = raw.unified
      ? 'unified'
      : raw.comfort
        ? 'comfort'
        : raw.professional
          ? 'professional'
          : 'master_tags';
    return { tab, state };
  } catch {
    return null;
  }
}

/** Replaces only the shared tab, the other tabs of the project stay as they are. */
export function applySharedCalculation(project: ProjectState, shared: SharedCalculation): ProjectState {
  const { state } = shared;
  switch (shared.tab) {
    case 'unified':
      return { ...project, unifiedTags: state.unifiedTags, unifiedConfig: state.unifiedConfig };
    case 'comfort':
      return { ...project, comfortTags: state.comfortTags, comfortConfig: state.comfortConfig };
    case 'professional':
      return { ...project, proTags: state.proTags, proConfig: state.proConfig };
    default:
      return { ...project, masterTags: state.masterTags };
  }
}
