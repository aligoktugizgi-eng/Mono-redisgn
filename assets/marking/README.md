# The floor under the statements

`surface.py` turns a scan of a real industrial floor ("concrete floor worn 001" by Poly Haven, CC0) into the two pictures
the page needs. How to fetch the scan is written at its top. `look.ts` shows the floor alone, to judge light and surface.

The scene is in `src/components/three/marking`: `floor.ts` draws floor, paint and lamp, `letters.ts` takes the words from
the page, `inspect.ts` moves the lamp with the scrolling and `statement.tsx` puts it all under a heading.
