# Design System: Swiss/CAD Engineering Workbench

## Surface Mode

**Operate.** The interface serves industrial sizing and tag engineering tasks. Clarity, scanability, density control, and live feedback outrank decorative effects.

## Visual Direction

Minimalist Swiss/CAD industrial workbench.
- **No decorative glassmorphism or floating blur blobs.** All panels use crisp matte surfaces separated by 1 px structural borders.
- **No gradient text, no thick colored side-tab borders (`border-l-4`), no nested card stacks, no eyebrows above headings.**
- **Restrained color usage:** Siemens Petrol (`#00646E`) and Cyan (`#00A3B5`) mark primary actions, active navigation, and key metrics. Semantic status colors communicate limits only.

## Color Tokens (WCAG AA >= 4.5:1)

| Role | Light Mode | Dark Mode |
| :--- | :--- | :--- |
| Canvas | `#F4F6F8` | `#090F1A` |
| Surface (Card / Rail) | `#FFFFFF` | `#111827` |
| Surface Subtle (Toolbar / Header) | `#F8FAFC` | `#0D1524` |
| Border Default | `#CBD5E1` | `#1E293B` |
| Border Strong | `#94A3B8` | `#334155` |
| Text Primary | `#0F172A` | `#F8FAFC` |
| Text Secondary | `#475569` | `#CBD5E1` |
| Text Muted | `#64748B` | `#94A3B8` |
| Brand Primary | `#00646E` (text/fill) | `#00B4C6` (text) / `#007B87` (fill) |
| Status Safe | `#047857` (text) / `#ECFDF5` (bg) | `#34D399` (text) / `#064E3B/40` (bg) |
| Status Warning | `#B45309` (text) / `#FFFBEB` (bg) | `#FBBF24` (text) / `#78350F/40` (bg) |
| Status Danger | `#B91C1C` (text) / `#FEF2F2` (bg) | `#F87171` (text) / `#7F1D1D/40` (bg) |

## Typography

- **Primary UI Sans:** `Inter Variable` (bundled), system sans fallback. Root `html` stays at browser default `16px`.
- **Technical Data Mono:** `JetBrains Mono Variable` (bundled) with `font-variant-numeric: tabular-nums` exclusively for calculated numbers, cycles, MLFBs, file paths, and formulas.
- **Hierarchy:** Fixed rem scale (`h1` 1.25-1.5rem, `h2` 1.125rem, `h3` 0.9375rem, body 0.875rem, compact table/label 0.75rem minimum; no 9-10px unreadable micro-text).

## Layout Topology

- **Desktop (`>= 1024px`):** Two-column asymmetric workbench (`minmax(0, 1fr)` configuration & tables on the left; `380px-420px` sticky right KPI rail with live metrics, native SVG charts, and warnings).
- **Mobile (`375px-1023px`):** Single-column flow with a compact 1-row top header and a sticky bottom summary bar expanding into the full KPI & chart drawer on tap. All interactive controls meet >= 44×44 px touch targets on coarse pointers.

## Native SVG Visualizations

Zero third-party charting dependencies. All visualizations render accessible inline SVG (`role="img"`, `aria-label`, `tabular-nums`):
1. `StorageBreakdownBar` (Data Logs / Alarm Logs / Audit / Overhead / Free space).
2. `FlashWearChart` (Projected lifespan across SLC / pSLC / MLC / TLC / QLC).
3. `SqlCapGauge` (Per-segment MDF size vs the SQL Server Express limit and attached segment count vs the recommended maximum).
4. `SmoothingImpactChart` (Raw Cyclic vs Effective smoothed write rate in Master Tag Hub).
