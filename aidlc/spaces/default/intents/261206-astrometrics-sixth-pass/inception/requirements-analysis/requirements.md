# Requirements — US-0427: Astrometrics, sixth pass

Names on the spheres, counter-moving networks and a faster instrument. Story and acceptance criteria: `docs/features/epic-04-branding-and-desktop.md` (US-0427). Canvas 2D only, no new rendering dependency.

## Functional requirements

**FR1 Names on the sphere** [desc] [Q1]
- FR1.1 A sphere's name is drawn along its equator, curved round the surface and foreshortened by the ring's tilt (pitch squashes it, yaw turns it with the ring).
- FR1.2 A long name wraps onto one or two extra latitudes just above and below the equator.
- FR1.3 The name stays readable: a minimum on-screen size, never mirrored (text reads left to right from the viewer's side).
- FR1.4 When the ring tilts or eases to a new orientation (US-0426), names follow the same transform smoothly, together with their spheres.

**FR2 Counter-moving network** [desc] [Q2]
- FR2.1 Two layers: the wireframe (lines and their nodes) turns one way, and a separate scatter of free dots turns the other way about a different axis.
- FR2.2 Each sphere has its own axes and phase (from its name's seed), so no two spheres move in lockstep.
- FR2.3 Each wireframe node wanders slowly and slightly on the surface; its lines stay attached and stretch with it. No node leaves the sphere or strays far from where it started.
- FR2.4 Under reduced motion, names and networks are drawn still.

**FR3 A faster instrument** [desc] [Q3]
- FR3.1 Before any change, `npm run perf` (US-0080) records Astrometrics frame time and CPU with active agents; after the work it runs again. After is lower, and no other baseline figure gets worse.
- FR3.2 Per-file touch lookups (`fileStrike`, `strikeClock`) are built once per scene; `busy` and `liveLinks` are computed once per frame. A frame's work no longer grows with the number of touches (200-session fixture with long touch history).
- FR3.3 Each sphere draws its net, rays and edge as a few batched paths and drops the body `shadowBlur`; the look stays as approved in US-0426.
- FR3.4 Hover, drag, tilt and zoom do not restart the render loop, and frames stay within the 30 fps cap.
- FR3.5 A sphere's text is measured again only when its name or radius changes.
- FR3.6 The tilted ring's projection is cached per tilt and not rebuilt every frame while the ring is still.
- FR3.7 Touches are also capped by count in `src/main/pulse.js`, as a backstop to the 15-minute window.

**FR4 Nothing else breaks** [desc]
- FR4.1 Hit-testing, callouts, file clicks and lightning keep working; scene tests change only where the approved look changes.
- FR4.2 Every text goes through `t()` in Swedish and English.

## Non-functional requirements
- NFR1 TDD: a failing test before each behaviour; only the test being worked on runs during the loop, the full suite once before Build and Test is approved.
- NFR2 80% line coverage, ESLint and Prettier stay green.
- NFR3 LCARS look kept, no emojis or raw markdown in the ring.

## Sources
- [desc] Initial description: US-0427 story text and acceptance criteria.
- [Q1] Name curved on the equator, wrapping to latitudes (answer A).
- [Q2] Two layers: wireframe and free dots turn against each other, nodes wander (answer A).
- [Q3] Profile first, speed work, then visuals, perf again (answer A).

## Assumptions & Open Questions
None.
