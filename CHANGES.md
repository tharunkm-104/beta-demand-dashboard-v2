# Rework notes (26 Nov 2026)

## Changed
- Landing (index.html, germany.html, sectors.js, landing.js): ISCO/ISIC wording replaced by "international standards"; dates shown as "18 July 2026".
- Tabs: Overview | Analysis | Regional Map | Occupations & Employers | Requirements (skills, qualifications and visa signals together) | BA Check | Data Explorer | About & Methods (set apart, last).
- Overview: top-3 KPI card names the three states with their shares; "Not specified" removed from employer-category charts; "Share" renamed "Share of Postings" with an inline bar; "Contract Type" renamed "Full time vs Part-time".
- Data Explorer: filters for occupation, employer category, full time vs part-time (plus the existing header filters and search).
- Loading: real progress bars; the Requirements text scan starts on hover/touch and no longer runs twice.
- Text: long descriptions keep the first sentence, the rest sits behind "More".
- Accessibility (WCAG 2.1 AA targets): darker text colours, one text colour system, visible focus ring, skip link, 44px tab targets, reduced-motion support, chart labels for screen readers.
- Mobile: scrollable tab bar, single-column grids, 2-up KPI cards.

## BA Check tab
Reads data/germany/ba-benchmark.json. Build it with:
    python scripts/build-ba-benchmark.py <StepStone_vs_BA workbook>.xlsx
Without the file the tab shows setup instructions and nothing else is affected.

## Not done
- Historical-data section (needs the old data files).
- data/germany/*.meta.json carry stale dates; run `npm run build:meta`.
