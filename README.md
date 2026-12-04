# The Shrinking Stage

**Mapping the Contraction of Melbourne's Live Music Venue Network**

An interactive narrative visualisation for FIT5147 Data Visualisation Project, Part 2 (Semester 2, 2026).
Nanda Kishor Sajeev, Monash University. Built with D3.js v7.

### ▶ [Open the live site](https://nanda777-max.github.io/the-shrinking-stage/)

[![The landing page: Melbourne's live music venues as lights on a map](docs/01_landing.png)](https://nanda777-max.github.io/the-shrinking-stage/)

| The 3D venue map | The Encore: linked charts to explore |
|---|---|
| ![3D map with one tower per venue](docs/02_track1_3d_map.png) | ![Four linked charts](docs/06_encore.png) |

## From sketch to app

The design was hand-drawn first: a sheet of rough ideas, three alternative layouts, then one final design that became the app. The numbers in the sketch are placeholders.

![The hand-drawn final design above the finished Encore page](docs/00_sketch_to_app.png)

---

## How to run it on your own computer

1. **Clone or download** this repository (Code → Download ZIP, then unzip). Keep the folder structure as it is.
2. Open the repository folder.
3. **Double-click `index.html`.** It opens in your default browser.

That's all. You don't need to install anything, run a server or connect to the internet: the data, the D3 library and the fonts are all loaded from inside this folder.

- **Recommended browsers:** Google Chrome or Microsoft Edge (tested; see below). Firefox should also work but wasn't tested.
- **Screen size:** designed for a laptop or desktop screen (1280 px wide or more). Tablet and phone widths also work, with a stacked layout.
- If double-clicking opens a different program, right-click `index.html` → **Open with** → Chrome or Edge.
- If a file is missing, a red message at the bottom of the page names it. If you see one, re-download the repository without moving files out of their folders.

*Optional:* the page can also be served locally, although this isn't required. From inside the folder run `python -m http.server 8000`, then open http://localhost:8000.

---

## How to use it

The visualisation is a guided story followed by free exploration:

| Page | What it shows | How to get there |
|---|---|---|
| **Landing** | Venues light up year by year, 2002–2024 | Opens first |
| **Tracks 01–05** | The story: where venues are, CBD vs elsewhere, size and type, licences and spending, and the caveats ("Liner notes") | **Start the story**, then **Next track ▸**, the ← → keys, or the numbered setlist in the top bar |
| **Encore** | Linked exploration of all 92 venues | Unlocks after Track 05 |
| **Data & credits** | Data sources with links, how the data was prepared, credits | **Data & credits** in the top bar, or the link in the Encore footer |

**? Soundcheck** (top bar, on any page) plays a short spotlight tour of that page's controls.

### Interactions that are easy to miss

- **Hover** any dot, tower, row, bar or interval for exact values and venue details.
- **Click a colour in any legend** to highlight that persistence group (click it again to reset).
- **Track 01:** drag the map to turn it; **Spotlight the CBD** fades the other areas; **Flat map** switches the 3D map to an ordinary 2D map.
- **Track 02:** **Sort** reorders the rows by first year or by years on record.
- **Track 03:** **Size / Type** switches the chart.
- **Track 04:** **See them together** plots spending growth against licence turnover; there, **Hide the early-2022 rebound** rescales the chart.
- **"How to read this"** boxes open a plain-English chart guide.
- **Encore:**
  - **Find a venue** (type a name) pins that venue in every chart and zooms the map to it.
  - **Click an area on the map**, or a **typical-venue card**, to filter by location; **click a type name** in the Type view to filter by type.
  - Scroll or use **+ / −** to zoom the map; **Zoom to CBD** spreads out the crowded centre.
  - **Click any dot** to pin it across all views.
  - All four panels fit on one laptop screen, so every change is visible at once.
  - The economic panel never changes with the filters: it is Victoria-wide context.
- The Encore stays locked until Track 05 has been opened (for the rest of the browser session).

---

## What's in the folder

```
index.html              the visualisation (open this)
css/style.css           layout, colours, typography
js/common.js            shared colours, tooltip, legend and map helpers
js/app.js               page navigation, transitions, Encore lock, Soundcheck tour
js/landing.js           landing page (venue lights over the years)
js/track1.js            Track 01: 3D venue map
js/track2.js            Track 02: piano roll and equaliser bars
js/track3.js            Track 03: room size / venue type
js/track4.js            Track 04: licences opened and closed, and hospitality spending
js/encore.js            Encore: linked exploration
data/stage_data.js      all data used by the visualisation (generated, see below)
lib/d3.v7.min.js        D3 v7.9.0 (+ D3-LICENSE.txt)
fonts/                  Big Shoulders Display, IBM Plex Sans, IBM Plex Mono (.woff2 + licence files)
data-prep/prepare_data.R    script that builds data/stage_data.js
data-prep/source/           the input data files used by that script
wrangling/              Data Exploration Project: wrangling notebook, R analysis, cleaned datasets
docs/                   images used in this README
README.md               this file
```

---

## Data wrangling (Data Exploration Project)

The datasets behind the visualisation were built in the earlier Data Exploration Project. See [`wrangling/`](wrangling/) for the notebook, the R analysis and the cleaned outputs.

---

## Data preparation (optional, for checking)

You **do not** need to run this to view the visualisation; `data/stage_data.js` is already built.

`data-prep/prepare_data.R` reads the final data files from my Data Exploration Project (in `data-prep/source/`) and writes `data/stage_data.js`. It:

- joins each venue with the census years it appears in
- adds annualised hospitality-spending growth
- attaches the venue count to each CLUE small area
- recomputes every statistic quoted on screen

The data is written as a JavaScript file, not a CSV, because browsers block reading CSV files from a page that was opened by double-clicking.

To rebuild it, from the repository root:

```
Rscript data-prep/prepare_data.R
```

Requirements: R 4.5.2, with the packages `dplyr` (1.2.0) and `jsonlite` (2.0.0). Other recent versions should also work.

### Data sources

| Dataset | Publisher | Link |
|---|---|---|
| Live Music Venues | City of Melbourne | https://data.melbourne.vic.gov.au/explore/dataset/live-music-venues/ |
| Bars, Taverns and Pubs with Patron Capacity (CLUE) | City of Melbourne | https://data.melbourne.vic.gov.au/explore/dataset/bars-and-pubs-with-patron-capacity/ |
| Small Areas for Census of Land Use and Employment (CLUE) | City of Melbourne | https://data.melbourne.vic.gov.au/explore/dataset/small-areas-for-census-of-land-use-and-employment-clue/ |
| Victorian Liquor Licences by Location | Liquor Control Victoria | https://www.vic.gov.au/victorian-liquor-licences-location |
| Monthly Household Spending Indicator | Australian Bureau of Statistics | https://www.abs.gov.au/statistics/economy/finance/monthly-household-spending-indicator |

---

## Tested on

- Windows 11 Home, Google Chrome 155.0.8059.80 and Microsoft Edge 155.0.4283.62: `index.html` opened directly from the folder (file://). Every page renders with no script errors, also from a freshly unzipped copy.
- Window sizes 1360 × 860, 768 × 1024 (tablet) and 375 × 812 (phone): no horizontal overflow.
- Not tested: Firefox and Safari (not available on the test machine).

## Improvements since submission

The Encore page was revised to fix overlapping dots:

- **Map:** the venue dots are re-arranged every time a zoom ends. At the overview they may still overlap a little, so the CBD cluster stays inside the CBD. From 2× zoom upwards no two dots overlap, and the further in you zoom, the closer each dot sits to its true location. Hovering and clicking follow the moved dots.
- **Room-size scatter** (Encore and Track 03): years on record stay exact. Venues that overlap on the same year line slide sideways only, by at most about 4% of room size on the log scale.
- **CBD / Elsewhere strip:** a stacked dot plot replaces the random jitter. Each category is one aligned row, every dot sits exactly on its year, and venues with the same year count stack vertically in one column.
- **Hospitality-spending line:** the scales are padded, so the first point no longer sits on the plot corner and the `$1,200` label.

The helpers are in `js/common.js`:
- `SS.dodge()` is used for the map. It runs `d3.forceSimulation` for a fixed number of steps from each dot's true position, so the layout is the same every time the page loads.
- `SS.dodgeX()` is used for the scatters. It moves dots horizontally only, so the year value is never changed. More code comments were added across the scripts.

## Possible next steps

- Show venue *closures* as well as census presence, by linking more licence snapshots or council records, so "not recorded" can be told apart from "closed".
- Extend the census series past 2024 once newer CLUE data is published.
- Make the chart marks keyboard-focusable, so the tooltips are reachable without a mouse.
- Cluster the map dots by zoom level (counts that split as you zoom in), for an even cleaner overview.

## Known limitations

- Hover details need a mouse or trackpad. Keyboard users can reach every button, toggle, legend and filter, and can pin any venue with **Find a venue**, but individual chart marks are not keyboard-focusable.
- Phone screens work, but the charts are small; a laptop screen is recommended.

## Credits

- D3.js v7.9.0, © Mike Bostock, ISC licence (https://d3js.org).
- Fonts: Big Shoulders Display (Patric King), IBM Plex Sans and IBM Plex Mono (IBM), SIL Open Font License 1.1, via Fontsource.
- Code acknowledgements: the Encore map's zoom-to-bounding-box calculation follows Mike Bostock's "Zoom to bounding box" Observable example (https://observablehq.com/@d3/zoom-to-bounding-box); nearest-venue picking uses `Delaunay.find` from the d3-delaunay documentation (https://d3js.org/d3-delaunay/delaunay); the ticket-shaped buttons use a common CSS radial-gradient mask technique. Both are credited in comments where used.
- All other code was written for this project. Data-preparation logic partly reuses R code from my own Data Exploration Project, as the brief allows. Generative AI assistance (Claude) was used and was declared in the submitted report.
