'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Language } from '../lib/types';
import { applySharedCalculation, decodeShareHash, isShareHash, type SharedCalculation } from '../lib/shareLink';
import { STORAGE_KEY } from '../lib/storageKeys';
import type { ProjectContextValue } from './useProjectStore';

function hasOwnProject(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Opens a calculation from the address. A visitor without a saved project gets it at once,
 * otherwise `pending` holds it until the visitor agrees to replace the tab.
 */
export function useSharedCalculation(
  lang: Language,
  updateProject: ProjectContextValue['updateProject'],
  addToast: ProjectContextValue['addToast']
) {
  const [pending, setPending] = useState<SharedCalculation | null>(null);

  const apply = useCallback(
    (shared: SharedCalculation) =>
      updateProject(
        (project) => applySharedCalculation(project, shared),
        lang === 'ru' ? 'Открыт расчёт из ссылки' : 'Opened the calculation from the link'
      ),
    [lang, updateProject]
  );

  useEffect(() => {
    const open = async () => {
      const { hash, pathname, search } = window.location;
      if (!isShareHash(hash)) return;
      // Without this a reload would bring the shared version back over newer edits
      window.history.replaceState(null, '', pathname + search);
      const shared = await decodeShareHash(hash, lang);
      if (!shared) {
        addToast(
          lang === 'ru'
            ? 'Ссылка на расчёт повреждена или обрезана. Попросите прислать её заново или файл JSON.'
            : 'The link to the calculation is damaged or cut. Ask for a new link or the JSON file.',
          'error'
        );
      } else if (hasOwnProject()) {
        setPending(shared);
      } else {
        apply(shared);
      }
    };
    void open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [lang, addToast, apply]);

  return { pending, clearPending: () => setPending(null), apply };
}
