# Uber-style Ride Hailing Frontend

A polished, Uber-inspired ride-hailing demo built on the existing RideFlow React codebase. The app keeps the original routing, Zustand state, mock/Supabase data layer, and Leaflet maps, but the entire UI has been redesigned around Uber's black / white / green system.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
npm run lint
```

The app works fully offline: it falls back to local demo data when the backend is unavailable. Sign in with the **Use demo credentials** button in the auth modal (or register a new demo account).

## What's included

### Rider experience
- Uber-style landing page with live fare estimator, map hero, vehicle tiers, and driver CTA
- `/rider/dashboard` — greeting, quick booking, trip stats, recent trips
- `/rider/book` — pickup/destination selection, live Leaflet route map, 6 vehicle options with upfront fares
- `/rider/confirm` — review and request a ride
- `/rider/ride/:id` — live status timeline, assigned driver, cancellation, rating, and receipt
- `/rider/trips` and `/rider/trips/:id` — history and details
- `/rider/profile` — account settings and saved places

### Driver experience
- `/driver` — overview with online toggle, earnings KPIs, weekly chart, and current trip
- `/driver/requests` — incoming requests with accept/dismiss and a request simulator
- `/driver/active` — status progression (assigned → arriving → in progress → completed)
- `/driver/earnings` — earnings analytics and itemized trip history

Rider and driver views share the same Zustand store, so a request created by a rider appears in the driver console and status changes sync across both.

## Design system

- Theme: `src/styles/uber.css` (tokens, buttons, cards, inputs, map overrides)
- Base/tailwind setup: `src/index.css`
- Palette: black `#000000`, surfaces `#151515` / `#1F1F1F`, accent green `#06C167`
- Icons: `lucide-react`; charts: `recharts`; maps: `leaflet` + `react-leaflet`

The old neo-brutalist `fb-*` stylesheet is still imported for compatibility but is no longer used by any routed page.

## Notes

- This is a frontend demo. No real vehicles, payments, or accounts are involved.
- `ProtectedRoute` waits for session bootstrap before redirecting, so deep links work after a refresh.
- Vehicle names were rebranded to UberX, Uber Moto, Uber Premier, UberXL, Uber Green, and Uber Black. Fare math is unchanged.
