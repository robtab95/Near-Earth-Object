# NEO WATCH — Near Earth Object Tracker

Real-time asteroid and near-earth object tracker powered by NASA's NeoWs API.

## Project Structure

```
neo-tracker/
├── index.html        # Main HTML entry point
├── css/
│   └── style.css     # All styles, variables, responsive breakpoints
├── js/
│   └── app.js        # API fetching, data parsing, rendering logic
└── README.md
```

## Setup

1. Get a free NASA API key at https://api.nasa.gov/
2. Open `js/app.js` and replace `DEMO_KEY` on line 2 with your key
3. Open `index.html` in a browser — no build step needed

> The DEMO_KEY works but is rate-limited to 30 requests/hour.

## Features

- Live data from NASA NeoWs (Near Earth Object Web Service)
- Selectable date range (max 7 days per NASA API limit)
- Quick range buttons: Today, 3 Days, 7 Days
- Summary stats: total count, hazardous count, closest approach, max velocity, large objects
- Cards sorted by threat level then miss distance
- Threat proximity index bar per object
- Click any card for full detail modal with all close approaches
- Direct link to NASA JPL page per object
- Fully responsive: desktop, tablet, mobile

## Responsive Breakpoints

| Breakpoint | Layout |
|---|---|
| > 768px | Multi-column card grid, full stats strip |
| ≤ 768px | 2-col stats, single-column cards |
| ≤ 480px | Compact layout, stacked approach rows |
| ≤ 360px | Minimal hero, 2-col stats |
