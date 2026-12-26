# Monoblok website

Next.js 15 (App Router), TypeScript, Tailwind CSS 4 and Framer Motion.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

- `/` Turkish, `/en/` English, `/ar/` Arabic (right to left). Paths match the current monoblok.com.tr.
- `/en/design-system/` shows every token and component.

| Where | What |
| --- | --- |
| `src/app/globals.css` | Design tokens: colour, type, spacing |
| `src/components/ui` | Button, Card, Slab, Section, fields |
| `src/components/layout` | Navbar, mobile menu, footer, page hero |
| `src/lib/dictionary.ts` | All text, in three languages |
| `src/lib/routes.ts` | All URLs and menus |
| `src/components/layout/logo.tsx` | Temporary wordmark, to be replaced by the official logo |
