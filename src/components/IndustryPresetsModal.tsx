'use client';

import React from 'react';
import { ActiveTab, Language } from '../lib/types';
import { translations } from '../lib/i18n';
import { INDUSTRY_PRESETS, IndustryPreset } from '../lib/presets';
import { Droplets, Flame, ShieldCheck, Wind, Check, Layers } from 'lucide-react';
import { Modal } from './ui/Modal';

interface IndustryPresetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPreset: (preset: IndustryPreset) => void;
  activeTab: ActiveTab;
  lang: Language;
}

export const IndustryPresetsModal: React.FC<IndustryPresetsModalProps> = ({
  isOpen,
  onClose,
  onSelectPreset,
  activeTab,
  lang,
}) => {
  const t = translations[lang];

  const renderIcon = (iconName: string) => {
    switch (iconName) {
      case 'Droplets':
        return <Droplets className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />;
      case 'Flame':
        return <Flame className="w-5 h-5 text-amber-700 dark:text-amber-400" aria-hidden="true" />;
      case 'ShieldCheck':
        return <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />;
      case 'Wind':
        return <Wind className="w-5 h-5 text-sky-700 dark:text-sky-400" aria-hidden="true" />;
      default:
        return <Layers className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />;
    }
  };

  const getTagSummary = (preset: IndustryPreset) => {
    const list =
      activeTab === 'comfort'
        ? preset.comfortTags
        : activeTab === 'professional'
          ? preset.proTags
          : preset.unifiedTags;
    const totalCount = list.reduce((sum, tag) => sum + tag.count, 0);
    return `${list.length} ${lang === 'ru' ? 'групп' : 'groups'} (${totalCount} ${t.presetTagCount})`;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="industry-presets-title"
      title={t.presetModalTitle}
      subtitle={t.presetModalSub}
      closeLabel={t.btnCancel}
      maxWidthClass="max-w-4xl"
      icon={
        <div className="w-9 h-9 rounded-lg bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] flex items-center justify-center">
          <Layers className="w-5 h-5" aria-hidden="true" />
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {INDUSTRY_PRESETS.map((preset) => (
          <div
            key={preset.id}
            className="flex flex-col justify-between p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1524] hover:border-[#00646E] dark:hover:border-[#22C4D6] transition-colors"
          >
            <div>
              <div className="flex items-start gap-3 mb-3">
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                  {renderIcon(preset.icon)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'ru' ? preset.nameRu : preset.nameEn}
                  </h3>
                  <span className="inline-block mt-1 text-xs font-mono num-tabular text-[#00646E] dark:text-[#22C4D6]">
                    {getTagSummary(preset)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                {lang === 'ru' ? preset.descRu : preset.descEn}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                {preset.enableAudit
                  ? lang === 'ru'
                    ? 'Включает Audit Trail (GMP)'
                    : 'Includes Audit Trail (GMP)'
                  : lang === 'ru'
                    ? 'Типовой профиль TIA Portal'
                    : 'TIA Portal engineering profile'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onSelectPreset(preset);
                  onClose();
                }}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00646E] hover:bg-[#004F57] text-white transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.presetApplyBtn}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
};
