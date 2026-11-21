# =============================================================================
# prepare_data.R
# The Shrinking Stage (FIT5147 DVP Part 2), Nanda Kishor Sajeev
#
# Builds data/stage_data.js, the ONLY data file the visualisation loads.
# The app never reads CSVs or downloads anything: browsers block reading local
# CSV files when index.html is opened by double-click (file://), so the data is
# written as a small JavaScript file that index.html includes with <script>.
#
# You do NOT need to run this to view the visualisation; data/stage_data.js is
# already included. It is provided so the data preparation can be checked and
# reproduced.
#
# Inputs (data-prep/source/, copied unchanged from the DEP outputs):
#   venue_level.csv                    one row per matched venue (92)
#   venue_area.csv                     venue -> CLUE small area
#   dataset_AC_matched_historical.csv  venue x census year records, 2002-2024
#   q3_analysis.csv                    7 licence intervals + hospitality spending
#   clue_small_areas.geojson           City of Melbourne CLUE small-area boundaries
#
# Run from the project root (the folder containing index.html):
#   Rscript data-prep/prepare_data.R
# Packages: dplyr, jsonlite (tested with R 4.5.2, dplyr 1.1.x, jsonlite 1.8.x)
#
# Some steps reuse logic from my own DEP R Markdown (TheShrinkingStage.Rmd),
# as the brief allows.
# =============================================================================

suppressPackageStartupMessages({
  library(dplyr)
  library(jsonlite)
})

src <- function(f) file.path("data-prep", "source", f)
venue_level <- read.csv(src("venue_level.csv"), stringsAsFactors = FALSE)
venue_area  <- read.csv(src("venue_area.csv"), stringsAsFactors = FALSE)
history     <- read.csv(src("dataset_AC_matched_historical.csv"), stringsAsFactors = FALSE)
q3          <- read.csv(src("q3_analysis.csv"), stringsAsFactors = FALSE)
clue        <- fromJSON(src("clue_small_areas.geojson"), simplifyVector = FALSE)

# -----------------------------------------------------------------------------
# 1. Venues: one record per matched venue, with the census years it appears in
# -----------------------------------------------------------------------------
years_by_venue <- history %>%
  distinct(match_name, census_year) %>%
  group_by(match_name) %>%
  summarise(years = list(sort(census_year)), .groups = "drop")

venues <- venue_level %>%
  left_join(venue_area %>% select(match_name, clue_small_area), by = "match_name") %>%
  left_join(years_by_venue, by = "match_name") %>%
  transmute(
    id       = match_name,
    name     = venue_name,
    area     = clue_small_area,
    cbd      = clue_small_area == "Melbourne (CBD)",
    type     = ifelse(venue_group == "Missing", "Not recorded", venue_group),
    capacity = round(mean_capacity),                     # average licensed patrons across census years
    first    = first_year,
    last     = last_year,
    n_years  = years_recorded,
    group    = sub("-term", "", persistence_category),   # "Short" (1-7), "Medium" (8-14), "Long" (15+)
    still    = recorded_2024 %in% c("True", "TRUE"),
    lat      = round(lat, 6),
    lon      = round(lon, 6),
    years    = lapply(years, I)                          # I() keeps one-year venues as JSON arrays
  )

stopifnot(nrow(venues) == 92, all(lengths(venues$years) == venues$n_years))

# -----------------------------------------------------------------------------
# 2. Licence intervals (Q3): add annualised spending growth
#    The DEP computed this inside the Rmd but never saved it.
#    Compound annualisation: (1 + g)^(12 / months) - 1
# -----------------------------------------------------------------------------
intervals <- q3 %>%
  transmute(
    start        = previous_snapshot,
    end          = current_snapshot,
    months       = interval_months,
    new          = new_licences,
    gone         = disappeared_licences,
    net          = net_change,
    turnover     = round(annualised_gross_turnover_pct, 2),
    exit_rate    = round(annualised_exit_rate_pct, 2),
    spend_start  = previous_spending_millions,
    spend_end    = hospitality_spending_millions,
    spend_growth = round(((1 + hospitality_spending_change_pct / 100)^(12 / interval_months) - 1) * 100, 2)
  )

# -----------------------------------------------------------------------------
# 3. CLUE small areas: geometry unchanged; add matched-venue count + label point
# -----------------------------------------------------------------------------
venue_counts <- table(venues$area)
areas <- list(
  type = "FeatureCollection",
  features = lapply(clue$features, function(f) {
    nm <- f$properties$featurenam
    list(type = "Feature",
         properties = list(
           name   = nm,
           venues = if (nm %in% names(venue_counts)) as.integer(venue_counts[[nm]]) else 0L,
           label  = c(f$properties$geo_point_2d$lon, f$properties$geo_point_2d$lat)),
         geometry = f$geometry)
  })
)

# -----------------------------------------------------------------------------
# 4. Statistics quoted in the story, recomputed here so every on-screen number
#    can be traced to code. Same tests as the DEP; Q3 also reports exact
#    Spearman p-values (n = 7) alongside the DEP's t-approximation.
# -----------------------------------------------------------------------------
set.seed(5147)
p3 <- function(x) signif(x, 3)

cbd_test   <- wilcox.test(n_years ~ cbd, data = venues, exact = FALSE)
type_tab   <- table(venues$type, venues$group)
type_chisq <- suppressWarnings(chisq.test(type_tab))
type_fish  <- fisher.test(type_tab, simulate.p.value = TRUE, B = 10000)
cap_test   <- suppressWarnings(cor.test(venues$capacity, venues$n_years, method = "spearman", exact = FALSE))

# Entry-timing check (DVP exploration): share of possible census years recorded
venues_tmp <- venues %>% mutate(share = n_years / (2024 - first + 1))
timing_test <- wilcox.test(share ~ cbd, data = venues_tmp, exact = FALSE)

sp <- function(y, x, exact) suppressWarnings(cor.test(y, x, method = "spearman", exact = exact))
g  <- intervals$spend_growth
k  <- -1                                                     # drop the Jan-Jul 2022 reopening interval
q3_full   <- sp(intervals$turnover, g, TRUE)
q3_no2022 <- sp(intervals$turnover[k], g[k], TRUE)

median_by <- function(cbd_flag) median(venues$n_years[venues$cbd == cbd_flag])
stats <- list(
  venues_listed     = 227L,
  venues_matched    = nrow(venues),
  venues_cbd        = sum(venues$cbd),
  median_cbd        = median_by(TRUE),
  median_elsewhere  = median_by(FALSE),
  p_cbd             = p3(cbd_test$p.value),
  p_timing          = p3(timing_test$p.value),
  first_year_cbd    = median(venues$first[venues$cbd]),
  first_year_else   = median(venues$first[!venues$cbd]),
  p_type_chisq      = p3(type_chisq$p.value),
  p_type_fisher     = p3(type_fish$p.value),
  rho_capacity      = round(unname(cap_test$estimate), 3),
  p_capacity        = p3(cap_test$p.value),
  rho_q3            = round(unname(q3_full$estimate), 3),
  p_q3_exact        = p3(q3_full$p.value),
  rho_q3_no2022     = round(unname(q3_no2022$estimate), 3),
  p_q3_no2022_exact = p3(q3_no2022$p.value),
  licences_new      = sum(intervals$new),
  licences_gone     = sum(intervals$gone),
  licences_net      = sum(intervals$net),
  peak_year_count   = max(sapply(2002:2024, function(y) sum(sapply(venues$years, function(v) y %in% v)))),
  count_2024        = sum(venues$still)
)

# -----------------------------------------------------------------------------
# 5. Write data/stage_data.js
# -----------------------------------------------------------------------------
out <- list(venues = venues, intervals = intervals, areas = areas, stats = stats)
writeLines(
  c("// Generated by data-prep/prepare_data.R from the DEP data files. Do not edit by hand.",
    paste0("window.STAGE_DATA = ", toJSON(out, auto_unbox = TRUE, digits = NA), ";")),
  file.path("data", "stage_data.js"), useBytes = TRUE
)

cat("Wrote data/stage_data.js\n")
str(stats)
