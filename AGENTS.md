<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Design

Always follow `DESIGN.md` (project root) when creating or changing any UI. It is the
single source of truth for colours, typography, components, spacing, and elevation.
Pay special attention to Section 7 (Do's and Don'ts). Design tokens are defined as
Tailwind v4 `@theme` variables in `src/app/globals.css` (e.g. `bg-navy`, `text-gold`,
`bg-cream`, `shadow-elevated`) — use those tokens, never raw hex or stock greys.
