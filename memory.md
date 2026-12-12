## [2026-12-12T18:27:00Z / v2.32.0]
- **Status:** Redesigned Agenda cards/toolbar, added Noticeboard filter/search/compact cards with iOS detail sheet (Reset List + Add to Calendar), modernized Calendar/Agenda/Messages/Settings UI to iOS style, switched dark mode to true OLED black + neutral charcoal cards, added 6-color Accent Picker (default iPhone Gold), and bumped SW cache to `famcal-shell-v08`.
- **Files Changed:**
  - `public/index.html`, `public/sw.js`, `memory.md`
  - `public/styles/base.css`, `public/styles/modals.css`, `public/styles/messages.css`
  - `public/styles/calendar-enhancements.css`, `public/styles/agenda-search.css`, `public/modules/agenda-search.js`
  - `public/modules/noticeboard.js`, `public/modules/noticeboard-enhancements.js` (new), `public/styles/noticeboard-enhancements.css` (new)
  - `public/modules/accent-colors.js` (new)
- **Next Objectives:** Test live PWA update on iPhone and verify all themes, accent presets, Agenda toolbar, Noticeboard detail sheet, and Messages layout.
