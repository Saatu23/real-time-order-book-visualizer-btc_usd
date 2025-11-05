# 2Cents - Real-time Order Book Visualizer

A lightweight, high-performance real-time order-book visualizer built with Next.js and TypeScript. It connects to a live market data source (Binance WebSocket) and renders:

- Side-by-side Order Book (Bids / Asks) with per-row depth visualization.
- Recent Trades feed with flash animations for new trades.
- Virtualized rendering for performance on large books.

This README explains how to run the project, the architecture, the main design choices and trade-offs, and how to extend or test the app.

### Live working website: https://real-time-order-book-visualizer-btc.vercel.app/

---

## Features

- Live WebSocket connection to market data (symbol configured in `pages/index.tsx`).
- Order book depth visualization: each row has a background bar sized by that row's cumulative total relative to the max on its side (green for bids, red for asks).
- Virtualized lists (`react-window`) to keep rendering fast even with many rows.
- Recent trades list with subtle flash animation on new trades and accessible list semantics.
- Responsive layout: desktop two-column view, stacked view on small screens.
- Unit tests with Jest + React Testing Library covering core rendering and depth-bar calculations.

---

## Tech stack

- Next.js - app framework, routing and server-side support
- React (18) + TypeScript - UI and type safety
- react-window + react-virtualized-auto-sizer - virtualization and sizing for lists
- styled-jsx - component-scoped CSS (used by Next.js)
- Jest + @testing-library/react - unit testing
- Babel - used to transform TSX in the test environment (configured via `babel.config.js`)

Optional/Dev tooling
- ESLint / TypeScript types (configured in the repo)

---

## Repo layout

Top-level files and directories you’ll care about:

```
2CENTS FRONTEND/
│
├── __mocks__/                 # Jest mock files for testing
├── __tests__/                 # Unit and integration test files
│
├── components/                # Reusable React components
├── constants/                 # Constant variables and configuration files
├── hooks/                     # Custom React hooks
├── pages/                     # Next.js pages (app routes)
├── styles/                    # Global and module CSS/SCSS files
│
├── .gitignore                 # Git ignore configuration
├── babel.config.js            # Babel configuration
├── jest.config.js             # Jest testing configuration
├── jest.setup.js              # Jest setup file
├── next-env.d.ts              # Next.js TypeScript type declarations
├── package.json               # Project dependencies and scripts
├── package-lock.json          # Locked versions of dependencies
├── README.md                  # Project documentation
└── tsconfig.json              # TypeScript configuration
```

---

## Quick start (development)

Prerequisites: Node 16+ and npm installed.

From the repository root:

```powershell
npm install
npm run dev
```

Open http://localhost:3000 in your browser. Use the browser device emulator to check mobile layouts.

Run tests:

```powershell
npm test
```

Build for production:

```powershell
npm run build
npm start
```

---

## Architecture & key files

- `hooks/useBinanceSocket.ts` - single responsibility hook that opens the Binance WebSocket, normalizes incoming messages, maintains the in-memory book maps and recent trades list, and exposes a `subscribeDepth` function the `OrderBook` component can use to receive deltas or snapshots.
- `components/OrderBook.tsx` - computes cumulative totals and sorts bids/asks, renders a virtualized list for each side and overlays a `.depth-bar` element per row sized by `(row.cum / maxSideTotal) * 100%`.
- `components/Trades.tsx` - scrollable recent trades list with small flash animation for new trades and responsive CSS.

---

## Design choices & trade-offs

1. Virtualization with `react-window`

   - Why: Order books can be large (hundreds to thousands of rows). Rendering all rows causes repaint/layout thrashing and high memory/CPU. `react-window` provides a tiny, battle-tested virtualization solution.
   - Trade-off: Virtualization makes some CSS layouts (height-based) trickier. We used `react-virtualized-auto-sizer` to give lists a measured width and a fixed row height to keep implementation simple and performative.

2. In-memory Map-based book state (no global state manager)

   - Why: The book is a highly-local, rapidly-updating dataset. Using plain `Map<number, number>` inside React state and local hooks keeps latency low. We only derive sorted arrays and cumulative totals inside a `useMemo`, which runs infrequently relative to incoming deltas thanks to update batching.
   - Trade-off: Not using a global store (e.g., Redux or Zustand) keeps this project simple and avoids cross-cutting update logic complexity. If the app grows to include many components that need book state, introducing a small global store would be reasonable.

3. Styled-jsx for component-scoped CSS

   - Why: Next.js ships with styled-jsx and it's straightforward for per-component styles.
   - Trade-off: Styling is inline in components which may be less scalable than a CSS-in-JS theme or Tailwind. For a small visualizer it keeps things tightly co-located and easy to reason about.

4. Testing: Jest + React Testing Library

   - Why: Unit tests focus on rendering correctness and the depth-bar calculation. Tests are lightweight and run fast in CI.
   - Trade-off: No end-to-end tests are included. For critical production deployments, adding Playwright or Cypress tests (to verify mobile layout and WebSocket integration) would be recommended.

5. Numbers formatting & accessibility

   - We format numeric values to a readable precision for display. The underlying full-precision values are available in code and could be exposed via tooltips for power users.
   - Depth bars are marked `aria-hidden` since they are decorative; the numeric cells convey the accessible information.

---

## Extending the project

- Add more symbols: wire a UI control to change the symbol passed to `useBinanceSocket('BTCUSDT')`.
- Add a settings panel: choose precision/compact view, toggle depth visualization, or set max rows to show.
- Add E2E tests: Playwright or Cypress to verify mobile stacking behavior and the trades list flashes.

---

## Troubleshooting

- If you see the `jsx` non-boolean attribute warning in dev/test logs: ensure `babel.config.js` includes the `styled-jsx/babel` plugin (this repo already includes it). That warning appears when styled-jsx hasn’t been processed by the Babel plugin.
- If you have WebSocket connection issues, check your network and whether Binance is reachable from your network. The hook uses public Binance endpoints and doesn't send API keys.

---

## License

This project is provided as-is. Add your preferred license in `LICENSE` if you plan to publish it.

---

If you'd like, I can also:
- Add a small CONTRIBUTING.md and CODE_OF_CONDUCT.md
- Add a demo GIF or screenshots into `public/` and reference them from this README
- Add CI (GitHub Actions) that runs tests on push/PR

Tell me which of the above you'd like next and I'll scaffold it.
# Real-time Order Book Visualizer - Minimal Next.js

This project is a minimal Next.js + TypeScript app demonstrating a real-time order book and recent trades feed using Binance live streams.

Features included:
- Connects to Binance combined stream (depth updates + aggregate trades)
- Fetches REST depth snapshot and applies deltas
- Live order book with cumulative totals and depth bars
- Recent trades list (50 items) with buy/sell highlighting

Quick start (Windows PowerShell):

```powershell
npm install
npm run dev
```

Open http://localhost:3000

Notes:
- This is a compact demo. For production use you should harden sequence handling, error handling, and performance (memoization, virtualization for large lists, etc.).
