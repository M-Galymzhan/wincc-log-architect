import React from 'react';
import { ActiveTab, Language } from '../lib/types';
import { buildRouteJsonLd, getRouteSeo } from '../lib/routeSeo';
import { WorkbenchApp } from './WorkbenchApp';

interface RoutePageShellProps {
  lang: Language;
  routeKey: ActiveTab | 'home';
}

export const RoutePageShell: React.FC<RoutePageShellProps> = ({ lang, routeKey }) => {
  const seo = getRouteSeo(lang, routeKey);
  const jsonLd = buildRouteJsonLd(lang, routeKey);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <WorkbenchApp
        lang={lang}
        activeTab={seo.tab}
        pageH1={seo.h1}
        pageSubheading={seo.subheading}
        guideHeading={seo.guideHeading}
        guideIntro={seo.guideIntro}
        faqItems={seo.faq}
      />
    </>
  );
};
