# Cross-Unit Traceability: US-0907

**Collaborator:** aidlc-quality-agent

Single unit (ultra-express, no Unit DAG). Every requirement maps to code and a test:

| Req | Code | Test |
|---|---|---|
| FR1, FR1.1 | `PlanDesigner.jsx` command bar | PlanDesigner "shows the command bar …", "focuses the command bar with Cmd+K …" |
| FR2 | `PlanDesigner.jsx` → agent tab | PlanDesigner "types the quoted compose command …" |
| FR3, FR3.1 | `PlanDesigner.jsx` marks, `ipc.js` `plan:composed` | PlanDesigner "marks added, removed and changed …", "marks a stage whose setting changed …"; ipc "a plan file change …" |
| FR4, FR4.1, FR4.2 | `PlanDesigner.jsx` `--skip`, `ipc.js` `plan:recomposed` | PlanDesigner "in flight, turning a stage off types --skip …"; ipc "a plan file change …" |
| FR5 | no plan write on Compose or `--skip` | PlanDesigner FR2 and FR4 tests |
| FR6 | `en.json`, `sv.json` | `tests/main/i18nKeys.test.js` |
| NFR1 | `theme.css` reduced-motion block | PlanDesigner "shows the marking instantly under reduced motion" |
| NFR2 | keyboard focus | PlanDesigner Cmd+K test |
| NFR3 | coverage floor | full suite with coverage |
