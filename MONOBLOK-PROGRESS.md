# Monoblok website: progress

This file says what is finished, what is being worked on and what is still open. It is brought up to date with every saved stage.

Last update: 1 January 2027, 12:55 (UK)

## Exact state

- All work is on the branch `claude/wonderful-einstein-hity5u` and pushed to GitHub. The last commit there is the state of the project.
- To see the site: `npm ci`, `npm run build`, `npm start`, then open http://localhost:3000. README.md says more.
- To test it: `npm test` (every page in three languages, and the ways visitors take through the site).
- To go back to how it was before the tools were added: the commit is `9c62209`.
- Nothing is online for the public. There is no hosting and nothing was paid for. There is a private preview page that only its owner can open.
- The copy on the Windows PC is brought up to date when its owner is there to allow it. That was last done on 1 January 2027.

## Finished

- 28 pages in each of the three languages (Turkish, English, Arabic), with a working menu, links, project filters and a contact form that says honestly that no service is connected yet.
- 3D: the epoxy floor that comes apart, the opening films of the floor pages, the hall on the homepage, the cut-open building, and the References plan.
- The toolkit: 21 skills, three browser and documentation servers, a `lab/` for React Bits, Motion, React Spring, Theatre.js, Rapier and the others, and tests for keyboard, screen reader and phone use.
- The page no longer freezes on the first scroll. In the slowest test (no graphics card) the longest wait went from 1.9 seconds to 0.24.

## 1 January: maintenance check

- [x] References: one press on the plan of all floors opens the project under it, also while the floor is still being laid. Before, the first press only chose a kind of site
- [x] References: the X always closes a project. Before, it relied on the browser going back a step, and where the browser does not do that, nothing happened
- [x] Every button, field and menu on all 86 pages was pressed once, as a laptop and as a phone, and all links were followed
- [x] Everything that is live 3D was pressed and turned on the Windows PC, by mouse and by finger: the epoxy model, the plan and the floor films
- [x] The private preview was checked the same way
- [x] New tests for both faults, and `hands.mjs` in the Monoblok skill, which tries all live 3D on a computer with a graphics card

## 1 January: last polish before the release

- [x] Homepage: the section with the elastic ring is gone, as you asked. In its place epoxy runs in over bare concrete while you scroll, until the floor is a mirror. The hall was rendered in Blender on the RTX 4070 Ti, the liquid is worked out live
- [x] Homepage: in the cut-open building and in the floor films the words arrive together with the floor, above all on phones
- [x] Epoxy model: the sawn edge of the clear top coat has its light from above and fine saw marks, measured against a path-traced picture from Blender. All pictures with it were drawn again
- [x] Epoxy model: in low windows the model, its four layers, the text and the link fit into one view
- [x] References: 28 projects now stand under the kind of site that the catalogue of 2025 puts them in
- [x] Typeface in one file of 51 KB instead of 172, so every first visit is faster
- [x] All 81 addresses that search engines know from monoblok.com.tr work on the new site
- [x] The overview of colours and parts is no longer part of the finished site
- [x] Measured on the Windows PC at 60 pictures a second, all the way down the homepage: 12 of 1,150 pictures late on the first visit, 1 on the second

The catalogue and the website do not agree on a few things. The site keeps what monoblok.com.tr says:

| | monoblok.com.tr and this site | Catalogue 2025 |
| --- | --- | --- |
| Experience | 29+ years | 27 years (25 in some texts) |
| Floors built | 30M+ m² | 25 million m² (20 in some texts) |
| Vestel, 2nd stage, Manisa (575) | 110,000 m² | 152,000 m² |
| Alkataş, Tarsus Şişecam (445) | 4,000 m² | 75,000 m² |
| Projects under way | 7 | 35 |

## 31 December

Every page was looked at in a low, wide window (1267 x 641), as on a television with enlarged Windows.

- [x] References: the plan of all floors fits into wide windows. Its texts no longer run into the slabs and no corner is cut off
- [x] Product pages and MonoDizayn: hardly any photograph is shown twice on one page now, and most fit the text beside them better
- [x] Product pages: the three figures stand in one row, and galleries of three pictures fit into the window. On tablets no field stays empty
- [x] Contact: address, phone number and e-mail are set like the other headings, and the address no longer breaks in the wrong place

## 28 December, during the day

- [x] The end of every page is a finished hall at night now, instead of a navy strip. Its lamps go on bay by bay while you scroll, and the floor mirrors them
- [x] The main statement of a page is painted on a real floor with a lamp passing over it: on the homepage, About, MonoDizayn, Distributors and all seven expertise pages, each on the floor it is about
- [x] The hall at the top has real stretch film on its pallets, rack guards, bolts and tyre marks. Its light was worked out on the RTX 4070 Ti
- [x] Project photos are brighter and clearer, and the shade under the words on photo cards leaves more of the picture free
- [x] All pictures are sent as AVIF, which keeps more detail in less data
- [x] On a 4K television the opening hall keeps the full sharpness of the screen. No photo is blurred by the page any more
- [x] Sections stand closer together in low windows, so there are no empty screens in between
- [x] Phones whose reader has set the text to double size: no page runs over the side any more
- [x] The cut edge of the clear top coat in the 3D floor is one even, sawn face. It used to break into light and dark blocks
- [x] Brands page: the picture you point at opens like a door in front of a picture that stands still. Only one text shows at a time, and the open one is the brightest
- [x] Every control answers when it is pressed. Quartz grains fall and settle with real physics
- [ ] A short film of the floor, 26 seconds. Begun, set aside for the website

## The night of 27 to 28 December

- [x] Glossy layers mirror a real hall with its roof, trusses, racks and doors, not only strips of light
- [x] Concrete, quartz and resin made from real scans in far higher resolution
- [x] All 53 photographs rebuilt from the lossless originals of monoblok.com.tr, sent in up to 2560 pixels
- [x] The band at the foot of every page is black with white light, no longer steel blue
- [x] New still pictures of the 3D scenes, larger and made from the sharper materials. Their black meets the black of the page
- [x] The hall at the top of the homepage is a real warehouse now: racking, wrapped pallets, cartons, drums and sacks, modelled in Blender and lit by a path tracer. The same hall opens the pages Contact, levelling, performance testing and maintenance
- [x] References plan: the picture shown first and the live plan show the same floor, so nothing jumps
- [x] Weak pictures repaired: Barikell and Rinol DRT Polish show their machines, two photos have quieter colours
- [x] Every page tested in three languages for broken pictures, sideways scrolling and accessibility. That found step texts that were too pale and one wrongly built list. Both are repaired
- [x] Floor viewer and exploded layers: the clear top coat has a solid cut edge that no longer glitters while the floor turns, the sheet under the concrete is creased like real foil (from a scan), and levelled concrete has irregular marks instead of a woven grid. All pictures of the floors are redrawn from this
- [x] Brands page: on phones and tablets the photo stands beside or above the text, not under it. On laptops the photos are brighter and the upright names are centred
- [x] The last hall on the homepage is as bright as the other three, and the title of a hall is there as soon as the hall fills the screen (on an iPad held sideways it came too late)
- [x] All 28 pages checked at PC and iPad Pro size for pictures that are shown larger than they are. Ten were a little soft on the iPad, and eight of them arrive larger now. The check is part of the project (`soft.mjs`)
- [x] Upright tablets get the sharp wide picture of the hall floor at the foot of every page, with its light beside the button
- [x] What a visitor types or picks before the page has finished loading is kept, in the contact form and in the project filters. It used to get lost

## Open

- Two photographs still appear twice: ADFIL on the floor concrete page (as a step and as a product) and the test laboratory on the testing page.
- The photo floors directly under the sawn slabs of the building are a little soft at full width, and so is one photo on the brands page on an iPad. Sharper ones need larger photographs.
- The still pictures of the scroll films are 1920 pixels wide. They only show on devices where the live 3D does not run.
- Speed on a real iPad and iPhone is not measured yet. Safari's engine was tested here without a graphics chip.
- Next.js 16 is a step of its own. Version 15 gets security updates until about the end of January 2027.

## Needs you

- A service for the contact form, and the privacy (KVKK) notice that goes with it.
- Real project photographs in a larger size. The ones on monoblok.com.tr are small, and enlarging them does not add detail.
- A look at the table above, and at entry 446 of the project list, which is marked "teklif" (an offer). A native speaker for the Arabic.
- Where the site should be hosted, and whether the GitHub repository should be private. It is public now.
