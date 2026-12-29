# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Industrial automation engineers, SCADA architects, and commissioning specialists designing or upgrading Siemens SIMATIC HMI and SCADA logging architectures in TIA Portal (V14-V21+) and SIMATIC WinCC V7/V8. Typical operating environments include engineering workstations, office laptops, and field programming devices (PG) on plant floors where internet access is intermittent or unavailable.

## Product Purpose

Calculate realistic archive storage volumes, segment sizing, flash memory endurance (TBW), alarm operator workload (ISA-18.2 / IEC 62682), and Industrial Ethernet bandwidth across Siemens WinCC Unified, WinCC Comfort/Advanced, and WinCC Professional / WinCC V7-V8. Provide a unified Master Tag Hub to author, import, validate, and export TIA Portal tag tables.

## Positioning

A single offline-capable engineering workbench grounded in Siemens hardware system limits (Unified Basic/Comfort/PC RT SQLite & MS SQL Server, Comfort 10k / 20k / 50k and RT Advanced 500k entries per log including segments, WinCC Professional SQL Server Express limit per segment and the 200-segment recommendation) with verified SIMATIC storage MLFBs and platform-specific TIA Portal Excel/CSV export.

## Operating Context

Engineers configure tag groups or import existing TIA Portal `.xlsx`/`.xls`/`.csv` tag exports, adjust retention and storage media, verify compliance warnings and flash lifespan live, export updated tag sheets for TIA Portal import, and print an A4 project calculation report for design documentation.

## Capabilities and Constraints

- Four workspaces sharing one persistent browser store with Undo/Redo: WinCC Unified (SQLite WAL and PC RT MS SQL Server), WinCC Comfort / Advanced (RDB/CSV), WinCC Professional & WinCC V7/V8 (Fast/Slow MS SQL), and Master Tag Configurator.
- Offline-first PWA: all calculations, charts, Excel parsing/generation, and report printing run client-side with zero backend dependencies.
- Bilingual static SSR routing (`/ru/...` and `/en/...`) with full RU/EN localization and zero vendor-endorsement overclaims.
- Strict Siemens hardware accuracy: verified MLFBs only (`6AV2181-8XP00-0AX0`, `6AV6881-0AP40-0AA0`, `6AV6881-0AQ40-0AA0`, `6ES7648-0DC60-0AA0`) and a source for every limit (`src/lib/calculator/siemensLimits.ts`); values Siemens does not publish are marked as estimates.

## Brand Commitments

- Name: Siemens WinCC Log & Storage Architect (independent open-source engineering tool, MIT license).
- Identity palette: Siemens Petrol (`#00646E`) and Cyan (`#00A3B5`) with crisp industrial light and dark themes.

## Evidence on Hand

- Vitest suites covering all engines, adapters, history, validation of stored data, MLFBs, and TIA Portal export/import round trips (`test_impTeg.xlsx`).
- Siemens documents listed in `SOURCE_DOCUMENTS` and ANSI/ISA-18.2 / IEC 62682 thresholds.

## Product Principles

1. Numbers first: live calculation results stay visible beside inputs without scrolling 2,000 px down.
2. Engineering honesty: enforce real Siemens panel limits and verified MLFBs; never invent part numbers or claim vendor certification.
3. Zero destructive surprises: every clear, preset overwrite, or bulk edit is reversible via Undo/Redo.
4. Fast at plant scale: lazy-load heavy Excel codecs, debounce persistence, and window large tag tables.
5. Usable everywhere: full WCAG AA contrast, keyboard-first navigation, 44 px mobile touch targets, and real offline caching.

## Accessibility & Inclusion

WCAG 2.1 Level AA across Light and Dark modes: >= 4.5:1 body text contrast, visible `:focus-visible` rings, complete form label associations, keyboard-accessible dialogs/drawers/tables, `tabular-nums` alignment, and `prefers-reduced-motion` support.
