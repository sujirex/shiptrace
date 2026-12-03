# ShipTrace

NCR and defect intelligence for shipyard quality control.

Live: **[shiptrace.sujikumar.com](https://shiptrace.sujikumar.com)**

## What it does

- **NCR register**: raise, search, filter, sort and export non-conformance reports. Filters are kept in the URL.
- **Lifecycle**: Raised → Contained → Corrected → Verified → Closed, following ISO 9001:2015 clauses 8.7 and 10.2. Each stage asks for what it needs: containment and disposition, correction, root cause and corrective action, verification, and a lesson.
- **Root cause**: 5 whys and an Ishikawa (6M) diagram drawn from the causes entered.
- **Hull defect map**: a side profile of each vessel with its block division. Every block is shaded by a severity-weighted, time-decayed NCR score. Blocks can also be picked on the profile when raising an NCR.
- **Analytics**:
  - c-chart with 3σ limits and run rules
  - Pareto by category, defect type, 6M cause, department, block or source (count, severity or cost)
  - department × category heat map
  - time to close against target
  - rework cost and escape rate
- **Recurring defects & lessons**: repeats are grouped with their timeline, usual cause and lessons. A pre-work checklist can be built from the lessons.
- **Yard equipment risk**: MTBF, MTTR and availability, service due dates, and a 5 × 5 risk matrix.
- **Acceptance checks**: ISO 5817 quality levels B / C / D, IACS Rec. 47 tolerances (misalignment, gaps, undercut, fairness) and coating DFT (IMO PSPC 90/10, ISO 19840 80/20). Each check can raise an NCR with the measurement filled in.
- **Printable NCR form** with signature boxes. Photos can be attached to each NCR.

## Data

Records are kept in the browser: localStorage for records, IndexedDB for photos. Nothing is uploaded. Settings › Data can export and import the whole register as JSON, and the register exports CSV.

The demonstration data describes a fictional yard and fictional vessels. It is generated from a fixed seed, with dates relative to today.

## Develop

```bash
npm install
npm run dev      # http://localhost:4321
npm test         # calculation and data tests
npm run build    # astro check + static build to dist/ + _headers (CSP) and sitemap
```

Cloudflare Pages: build command `npm run build`, output directory `dist`, environment variable `NODE_VERSION=22`.

## About

Built by **Suji Kumar C** — [sujikumar.com](https://sujikumar.com)
