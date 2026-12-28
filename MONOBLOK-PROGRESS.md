# Monoblok website: progress

This file says what is finished, what is being worked on and what is still open. It is brought up to date with every saved stage.

Last update: 28 December 2026, 05:30 (UK)

## Exact state

- All work is on the branch `claude/wonderful-einstein-hity5u` and pushed to GitHub. The last commit there is the state of the project.
- To see the site: `npm ci`, `npm run build`, `npm start`, then open http://localhost:3000. README.md says more.
- To test it: `npm test` (every page in three languages, and the ways visitors take through the site).
- To go back to how it was before the tools were added: the commit is `9c62209`.
- Nothing is online for the public. There is no hosting and nothing was paid for.

## Finished

- 28 pages in each of the three languages (Turkish, English, Arabic), with a working menu, links, project filters and a contact form that says honestly that no service is connected yet.
- 3D: the epoxy floor that comes apart, the opening films of the floor pages, the hall on the homepage, the rubber ring you can pick up, the cut-open building, and the References plan.
- The toolkit: 21 skills, three browser and documentation servers, a `lab/` for React Bits, Motion, React Spring, Theatre.js, Rapier and the others, and tests for keyboard, screen reader and phone use.
- The page no longer freezes on the first scroll. In the slowest test (no graphics card) the longest wait went from 1.9 seconds to 0.24.

## In work: the night of 27 to 28 December

- [x] Glossy layers and the rubber ring mirror a real hall with its roof, trusses, racks and doors, not only strips of light
- [x] Concrete, quartz and resin made from real scans in far higher resolution
- [x] All 53 photographs rebuilt from the lossless originals of monoblok.com.tr, sent in up to 2560 pixels
- [x] The band at the foot of every page is black with white light, no longer steel blue
- [x] New still pictures of the 3D scenes, larger and made from the sharper materials. Their black meets the black of the page
- [x] The hall at the top of the homepage is a real warehouse now: racking, wrapped pallets, cartons, drums and sacks, modelled in Blender and lit by a path tracer. The same hall opens the pages Contact, levelling, performance testing and maintenance
- [x] References plan: the picture shown first and the live plan show the same floor, so nothing jumps
- [x] Weak pictures repaired: Barikell and Rinol DRT Polish show their machines, two photos have quieter colours
- [x] Every page tested in three languages for broken pictures, sideways scrolling and accessibility. That found step texts that were too pale and one wrongly built list. Both are repaired
- [ ] Remaining pages looked at on tablet and phone
- [ ] Floor viewer and exploded layers: another round on materials and light

## Open

- Next.js 16 is a step of its own. Version 15 gets security updates until about the end of January 2027.

## Needs you

- A service for the contact form, and the privacy (KVKK) notice that goes with it.
- Real project photographs in a larger size. The ones on monoblok.com.tr are small, and enlarging them does not add detail.
- A look at the project list (categories, and entry 446, which is marked "teklif"), and a native speaker for the Arabic.
- Where the site should be hosted, and whether the GitHub repository should be private. It is public now.
