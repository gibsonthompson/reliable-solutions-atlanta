// lib/retiredBlogPosts.js
// Blog posts retired in the Nov 2026 cleanup (auto-generated farm posts that
// duplicated a stronger page or never earned search traffic).
//
// RETIRED_REDIRECTS: old slug -> the closest strong post. Served as 301s from next.config.js.
// REMOVED_SLUGS: no good match. Served as 410 Gone by middleware.js so Google drops them fast.
// The posts are not deleted from the database (status 'retired'), so any of them can be restored.

const RETIRED_REDIRECTS = {
  'atlanta-clay-soil-foundation-problems': 'why-atlanta-homes-have-foundation-problems',
  'basement-dehumidifier-installation-cost-atlanta': 'musty-basement-smell-atlanta-summer',
  'basement-flooded-during-storm-atlanta': 'water-in-basement-after-rain',
  'basement-flooding-atlanta': 'water-in-basement-after-rain',
  'basement-wall-crack-repair-atlanta': 'foundation-crack-types-atlanta',
  'basement-waterproofing-after-flood-warning-atlanta': 'how-to-prevent-basement-flooding-atlanta',
  'basement-waterproofing-before-finishing-atlanta': 'interior-vs-exterior-basement-waterproofing',
  'basement-waterproofing-before-finishing-basement-atlanta': 'interior-vs-exterior-basement-waterproofing',
  'basement-window-well-leaking-atlanta': 'water-in-basement-after-rain',
  'carbon-fiber-straps-basement-walls-atlanta': 'bowing-basement-walls-atlanta',
  'choose-foundation-repair-company-atlanta': 'how-to-choose-waterproofing-contractor-atlanta',
  'crawl-space-cleaning-cost-atlanta': 'crawl-space-repair-cost-atlanta',
  'crawl-space-encapsulation-cost-atlanta': 'crawl-space-repair-cost-atlanta',
  'crawl-space-encapsulation-vs-spray-foam-atlanta': 'crawl-space-encapsulation-worth-it',
  'crawl-space-energy-efficiency-atlanta': 'crawl-space-encapsulation-worth-it',
  'crawl-space-insulation-removal-replacement-atlanta': 'crawl-space-encapsulation-worth-it',
  'crawl-space-waterproofing-atlanta': 'crawl-space-encapsulation-vs-waterproofing',
  'crawl-space-wood-rot-repair-atlanta': 'crawl-space-repair-cost-atlanta',
  'efflorescence-on-basement-walls-atlanta': 'signs-you-need-basement-waterproofing',
  'epoxy-vs-polyurethane-crack-injection-atlanta': 'foundation-crack-types-atlanta',
  'gutters-and-downspouts-foundation-damage-atlanta': 'yard-drainage-problems-foundation-damage',
  'house-built-on-fill-dirt-foundation-problems-atlanta': 'why-atlanta-homes-have-foundation-problems',
  'how-long-does-foundation-repair-take': 'can-you-live-in-house-during-foundation-repair',
  'hydrostatic-pressure-basement-atlanta': 'water-in-basement-after-rain',
  'interior-french-drain-atlanta': 'french-drain-cost-atlanta',
  'mold-remediation-cost-atlanta': 'crawl-space-mold-signs',
  'pier-and-beam-foundation-repair-atlanta': 'foundation-repair-methods-guide',
  'raise-house-foundation-atlanta': 'foundation-repair-methods-guide',
  'sagging-floors-crawl-space-repair-atlanta': 'crawl-space-repair-cost-atlanta',
  'sell-house-with-foundation-problems-atlanta': 'waterproofing-foundation-issues-home-inspection-atlanta',
  'sell-house-with-wet-basement-atlanta': 'waterproofing-foundation-issues-home-inspection-atlanta',
  'sinking-floors-atlanta-home-foundation': 'signs-your-home-needs-foundation-repair',
  'slab-foundation-repair-atlanta': 'foundation-repair-methods-guide',
  'smart-sump-pump-monitor-atlanta': 'sump-pump-maintenance-guide',
  'soil-pulling-away-from-foundation-atlanta': 'why-atlanta-homes-have-foundation-problems',
  'storm-season-home-foundation-waterproofing-checklist-atlanta': 'what-to-check-after-storm-atlanta',
  'sump-pump-alarm-going-off-atlanta': 'sump-pump-maintenance-guide',
  'sump-pump-battery-backup-atlanta': 'sump-pump-maintenance-guide',
  'sump-pump-installation-cost-atlanta': 'french-drain-vs-sump-pump',
  'wall-anchors-vs-helical-tiebacks-atlanta': 'bowing-basement-walls-atlanta',
  'wet-basement-heavy-rain-atlanta': 'water-in-basement-after-rain',
  'winter-foundation-crawl-space-basement-prep-atlanta': 'foundation-maintenance-seasonal-checklist',
  'winterize-basement-crawl-space-atlanta': 'foundation-maintenance-seasonal-checklist',
  'yard-grading-drainage-atlanta': 'yard-drainage-problems-foundation-damage',
  // Misspelled / variant URLs Google still has on file
  'French-drain-vs-sump-pump': 'french-drain-vs-sump-pump',
  'french-drain-cost-atlante': 'french-drain-cost-atlanta',
  'french-drain-vs-sump-drain-which-does-your-home-need': 'french-drain-vs-sump-pump',
  'types-of-foundation-cracks-atlanta': 'foundation-crack-types-atlanta',
}

const REMOVED_SLUGS = [
  'backwater-valve-atlanta-home-flood-protection',
  'basement-waterproofing-vs-crawl-space-encapsulation-atlanta',
  'basement-waterproofing-warranty-atlanta',
  'best-time-of-year-for-foundation-repair-atlanta',
  'crawl-space-inspection-atlanta',
  'does-homeowners-insurance-cover-foundation-repair',
  'egress-window-installation-cost-atlanta',
  'foundation-repair-transferable-warranty-atlanta',
  'foundation-repair-vs-basement-waterproofing-atlanta',
  'frozen-pipes-crawl-space-atlanta-winter',
  'hurricane-foundation-damage-atlanta',
  'tree-roots-foundation-damage-atlanta',
  'trench-drain-installation-cost-atlanta',
]

module.exports = { RETIRED_REDIRECTS, REMOVED_SLUGS }
