# Data wrangling (Data Exploration Project)

This is the earlier Data Exploration Project. It cleaned, matched and analysed the data that the visualisation in the repository root is built from.

| File | What it is |
|---|---|
| `depwrangling.ipynb` | Python wrangling notebook (written in Google Colab). It cleans and matches the raw datasets and saves the outputs below. Cell outputs are kept, so it can be read without running it. |
| `TheShrinkingStage.Rmd` | R Markdown analysis and figures built on the cleaned datasets |
| `data/` | Cleaned and derived datasets written by the notebook |
| `figures/` | Example figures from the analysis |

## Outputs in `data/`

| File | Contents |
|---|---|
| `dataset_A_clean.csv` | City of Melbourne live music venues, cleaned |
| `dataset_C_clean.csv` | CLUE bars, taverns and pubs with patron capacity, cleaned |
| `dataset_AC_matched_historical.csv` | Live music venues matched to CLUE records, one row per venue per census year, 2002–2024 |
| `dataset_E_monthly_analysis.csv`, `dataset_E_monthly_spatial.csv` | Monthly pedestrian counts, for the analysis and the spatial views |
| `venue_level.csv` | One row per matched venue (92) |
| `venue_area.csv` | Each venue's CLUE small area |
| `q3_analysis.csv` | Liquor licence turnover per interval, with hospitality spending |
| `q3_venue_category_summary.csv`, `q3_venue_category_turnover.csv` | Licence turnover by venue category |

The visualisation's `data-prep/source/` folder holds copies of four of these files.

## Raw inputs (not included)

The raw source files are not in this repository because of their size (the liquor licence snapshots alone are about 33 MB). To re-run the notebook or the Rmd, download them and put them in the working directory:

- **Live Music Venues** (`live-music-venues.csv`): City of Melbourne, https://data.melbourne.vic.gov.au/explore/dataset/live-music-venues/
- **Bars, Taverns and Pubs with Patron Capacity** (`bars-and-pubs-with-patron-capacity.csv`): City of Melbourne, https://data.melbourne.vic.gov.au/explore/dataset/bars-and-pubs-with-patron-capacity/
- **Pedestrian Counting System, monthly counts per hour** (`pedestrian-counting-system-monthly-counts-per-hour.csv`): City of Melbourne Open Data
- **Victorian Liquor Licences by Location**: Liquor Control Victoria, https://www.vic.gov.au/victorian-liquor-licences-location. The notebook downloads the half-yearly snapshots from 2022 to 2026 and saves them to `dataset_B_snapshots/B_YYYY-MM.xlsx`; the download URLs are in the notebook.
- **Monthly Household Spending Indicator**: Australian Bureau of Statistics, https://www.abs.gov.au/statistics/economy/finance/monthly-household-spending-indicator
- **Moving annual median rent by suburb and town** (used in the Rmd): Homes Victoria rental report

The notebook was run in Google Colab, so some paths start with `/content/`. Change them to your local folder before running it elsewhere.
