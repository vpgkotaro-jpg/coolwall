# CoolWall

**Choose insulation for a reusable cold shipping box by comparing the whole wall, not just its conductivity.**

CoolWall is a small, offline, static material-selection tool built for the Future Materials Innovation Challenge 2026. Set the inner dimensions, temperatures, ice mass and hold-time target. It sizes eight insulation materials, then compares thickness, mass, outer volume, embodied carbon and carbon per delivery. All interface text is English.

## The problem

Single-use EPS shippers are common in cold-chain deliveries and leave bulky waste after use. A reusable or bio-based replacement can reduce material use or manufacturing emissions, but it may require thicker walls, more material or carbon-intensive return transport. “Bio-based,” “lightweight” and “low conductivity” do not mean the same thing. CoolWall makes these trade-offs visible, including jobs that a material cannot meet.

**Try it:** https://vpgkotaro-jpg.github.io/coolwall/ (no login, no install, works offline after the first load)

## Run it

Open `index.html` in a modern browser. No installation, dependencies, build step, server, CDN or internet connection is required. Scripts are classic deferred scripts, not ES modules or fetched JSON, so the app is designed to work from `file://`.

For GitHub Pages, place these files together at the site root or any subpath. All asset and documentation links are relative. Deployment is not required to use the app and is not performed by this project.

- **Load 24 h example** restores the starting thermal job, where all eight materials are reachable at typical properties. **Load 48 h stress case** loads the same job with a 48-hour target. Both keep your material edits, reusable selection and baseline selection.
- Click a table heading to sort by thickness, mass, embodied carbon or carbon per trip. Unreachable values stay at the bottom in either direction.
- The table shows typical values and a best–worst band. The charts use inline SVG and have text alternatives, including a 50-row reuse table and a hold-time table with each material’s ceiling and values at 5, 10, 20 and 50 cm.
- Choose a reusable material and a single-use baseline for the reuse chart. EPS is the default baseline; VIP is the default reusable selection. The reusable selection also controls the dotted ceiling line in “Why thicker stops helping”; the dashed line is the current target.
- Open the material notebook to edit every property, identifier, name and note. The original data remain available through **Reset materials to defaults**.
- Valid inputs, materials and selections are saved in localStorage under `coolwall.v1`. Invalid drafts pause results and do not overwrite the last valid saved state.
- **Reset everything** removes only CoolWall's saved entry and restores the starting example/materials. It does not clear other browser data. The next valid edit will save again.
- If storage is blocked or full, calculation still works for the current page session. Local-file storage behavior depends on the browser.
- At phone widths the page stacks vertically. Wide tables and SVG charts scroll within labelled, keyboard-focusable regions; table results remain the text alternative.

## How it works

### Heat flow and hold time

Inputs use centimetres; the calculation converts lengths to metres. For uniform wall thickness `t`:

```text
Lout = L + 2t; Wout = W + 2t; Hout = H + 2t
Ainner = 2(LW + LH + WH)
Aouter = 2(Lout Wout + Lout Hout + Wout Hout)
Amean = sqrt(Ainner × Aouter)
ΔT = Toutside − Tinside
Q = Amean × ΔT / (1/hi + t/λ + 1/ho)                 [W]
Eice = mice × 334,000                               [J]
hold time = Eice / Q / 3,600                         [h]
```

The inside and outside air-film coefficients default to `hi = 8` and `ho = 10 W/(m² K)` and can be edited. Only ice's **latent heat** is counted; sensible heat is ignored. Other coolants can be explored only as ice-equivalent latent-energy masses: their actual phase-change temperature and latent heat need a separate model.

The example uses a **0 °C melting-ice boundary**, despite a nominal 5 °C payload. The heat sink is the melting ice. This does not model the payload temperature, prevent freezing, or establish that medicine or food remains at 2–8 °C. An edited nonzero inside temperature is a sensitivity scenario with the same fixed latent-energy budget.

`solveThickness` finds the smallest thickness in **0–0.5 m**, using 80 bisection iterations and recomputing the area each time. It does not use a closed-form thickness equation. Before bisection, it checks the maximum attainable hold time on the interval, including stationary-point candidates. Area growth means hold time should not be assumed globally monotone for every combination of dimensions, conductivity and air-film resistance. For the ordinary material/job range, increasing thickness increases hold time, with diminishing returns.

The limiting hold time follows directly from the same heat-flow equation (lengths in metres):

```text
Aouter = Ainner + 8(L + W + H)t + 24t², so Aouter / t² → 24
Amean / t → sqrt(24 × Ainner); (1/hi + t/λ + 1/ho) / t → 1/λ
Q → sqrt(24 × Ainner) × λ × ΔT
holdCeiling(job, λ) = mice × 334,000 / (sqrt(24 × Ainner) × λ × ΔT) / 3,600 [h]
```

Using a single geometric-mean area for the wall and both air films is an approximation, exact for neither a cube nor a sphere. For a spherical shell with fixed boundary temperatures, the exact steady-state conduction limit is `Q → 4 × π × r_inner × λ × ΔT`: the same kind of finite heat-flow floor. The supplied ceiling formula is consistent with `heatFlow()`; no algebra correction is needed. Here “ceiling” denotes the infinite-thickness limit, not a global maximum for every unusual air-film or dimension setting. A non-monotone curve can exceed that limit at finite thickness, so the solver still checks the actual maximum within 50 cm.

If no solution exists within 50 cm, the result is **“Not reachable (ceiling X h, best within 50 cm Y h)”**, distinguishing the limiting value from the maximum on the search interval. Missing values are `null`, never NaN or Infinity. If air films alone meet the target, zero insulation is returned; a real container is still needed. Equal inside/outside temperatures give no inward heat load and a zero thermal insulation requirement; `holdTime` and `holdCeiling` return `null` to represent an unbounded ideal hold. The chart shows an explanation instead of finite curves, and the text table reads “Unbounded (no heat load).” Zero ice with a positive temperature difference cannot meet a positive hold target. Outside temperatures below inside are rejected because this is a cooling-only model.

### Material use and carbon

```text
Vinsulation = Vouter − Vinner
mass = Vinsulation × density
embodied carbon = mass × carbon factor
return carbon = (mass / 1,000) × distance × freight factor
reusable carbon per trip = embodied carbon / total uses + return carbon
single-use carbon per trip = embodied carbon
```

Volumes are computed from the full rectangular dimensions; displayed outer volume is in litres. Carbon results are in kg CO₂e. The default empty-return distance is 300 km and the default road-freight factor is 0.1 kg CO₂e per tonne-km. **Modelled box mass is insulation only.** Shells, liners, hardware and coolant are excluded. One empty return is charged per delivery, including the one-use reusable case; this deliberately simple convention does not omit the last return. A single-use box has one use and no return. Reusable count means **total uses including the first**, rather than additional uses after the first.

The selected single-use baseline is sized to the same thermal job using its typical properties. For candidate embodied carbon `E`, return carbon `R` and baseline single-use carbon `B`, break-even is the smallest integer `n ≥ 1` satisfying:

```text
E / n + R ≤ B
n = max(1, ceil(E / (B − R)))    when B > R
```

If `R ≥ B` and `E > 0`, there is no finite break-even: **“Never.”** When `E = 0` and `R ≤ B`, it is one use. If either typical design is thermally infeasible, break-even is **“Not available”**, not “Never.” The reuse chart always uses the reusable formula for its candidate, independent of the main single-use switch. It shows uses 1–50; finite break-even beyond 50 is still reported in text and the comparison table.

### Ranges and material indices

For each material, the **best** scenario combines low conductivity, low density and low carbon factor; **typical** combines the typical values; **worst** combines the high values. Each scenario is independently resized to the same thermal target. These are exploratory scenario bounds, **not confidence intervals**; the property extremes may not occur together. If a bound is unreachable, the app says so instead of inventing a finite upper bound. Break-even uses typical properties only. Return distance, freight factor and air-film coefficients are fixed across the material-property scenarios.

With thin walls, fixed area `A` and fixed insulation resistance `R`, `t ≈ λR`, so `mass ≈ AρλR`. Thus **M1 = λρ** ranks materials for low wall mass. Multiplying by the carbon factor `c` gives **M2 = λρc** for low embodied carbon. Lower is better. Units are kg·W/(m⁴·K) for M1 and kg CO₂e·W/(m⁴·K) for M2. Thick walls increase outer area and material volume, so the full numerical rankings can differ. M2 excludes reuse and return transport.

The thickness/carbon plot uses typical-value points and low/high scenario whiskers. Materials without a typical solution cannot be placed at a physically meaningful finite coordinate; they are labelled below the plot and retained in the comparison table. An unreachable worst-case bound is explicitly reported as unavailable.

## Material starting data

**These are starting values, not a validated database.** On 2026-12-14 each number was compared with public sources. The list under the table says, per material, what was *checked* (read in the cited paper), what was only *seen in search results* (datasheet or EPD not opened), and what is **not verified**. Most carbon factors are not verified: published per-kg values differ several-fold between datasets and depend on biogenic-carbon and allocation rules. No page numbers, DOIs or URLs are invented. Replace the values with the declarations and EPDs of the actual products before making a decision; every value is editable in the material notebook.

Every triple is **low / typical / high**.

| Material | Conductivity λ (W/mK) | Density (kg/m³) | Carbon factor (kg CO₂e/kg) |
|---|---|---|---|
| EPS foam | 0.033 / 0.036 / 0.040 | 15 / 20 / 30 | 2.5 / 3.3 / 3.5 |
| Rigid polyurethane (PUR) foam | 0.022 / 0.025 / 0.028 | 30 / 35 / 45 | 3.5 / 4.3 / 4.8 |
| Vacuum insulation panel (fumed-silica core, centre-of-panel, aged) | 0.004 / 0.007 / 0.008 | 150 / 190 / 250 | 6 / 9 / 12 |
| Expanded cork board | 0.037 / 0.040 / 0.043 | 110 / 120 / 170 | 0.2 / 0.5 / 1.2 |
| Sheep wool batt | 0.032 / 0.038 / 0.045 | 18 / 23 / 30 | 0.8 / 1.5 / 2.5 |
| Cellulose / recycled paper fibre | 0.037 / 0.038 / 0.040 | 30 / 50 / 70 | 0.1 / 0.3 / 0.6 |
| Mycelium composite | 0.040 / 0.058 / 0.080 | 60 / 120 / 300 | 0.3 / 0.7 / 1.5 |
| Silica aerogel blanket | 0.014 / 0.017 / 0.020 | 120 / 150 / 200 | 8 / 12 / 20 |

### Verification status of the starting values

- **EPS:** Conductivity: EPS 70/100/150 declared 0.038/0.036/0.034 W/mK under EN 13163 (manufacturer datasheets; seen in search results only, datasheet not opened). Density and carbon factor: NOT VERIFIED against a source I could read; published per-kg carbon factors for EPS differ widely between datasets. Replace with the EPD of the actual product.
- **PUR:** Density 30-45 kg/m3 is in line with manufacturer datasheets (seen in search results only). Conductivity and carbon factor: NOT VERIFIED against a source I could read; other public datasets list rigid PU foam around 4.4-4.7 kg CO2e/kg, so the low end here may be optimistic. Replace with the EPD of the actual product.
- **VIP:** Conductivity: a manufacturer design value including ageing and edge effects of 0.007 W/mK (>=20 mm) and 0.008 (<20 mm), about 0.004 as delivered (va-Q-tec va-Q-vip datasheet; seen in search results only). Density and carbon factor: NOT VERIFIED. LCA studies report that the fumed-silica core dominates the footprint, but I found no per-kg value I could read.
- **Cork:** Checked: 0.040 W/mK at 110 kg/m3, and 40.2 kg CO2e per m3 (fossil, modules A1-A3), i.e. about 0.37 kg CO2e/kg, in Silvestre et al. 2016, Materials 9(5):394, https://www.mdpi.com/1996-1944/9/5/394 . A producer EPD (seen in search results only) implies about 0.72 kg CO2e/kg and 0.043 W/mK for denser boards. The low conductivity 0.037 is NOT VERIFIED. No biogenic storage credit is included.
- **Wool:** Checked: dry conductivity 0.035-0.045 W/mK, lowest reported 0.032, and 20-40 kg/m3 samples, in Szczecina et al. 2026, Energies 19(3):866, https://www.mdpi.com/1996-1073/19/3/866 . Moisture raises conductivity further. Carbon factor: NOT VERIFIED; sources disagree by several times depending on how farming emissions are allocated.
- **Cellulose:** Conductivity 0.037-0.039 W/mK and installed density about 26-55 kg/m3 in loose-fill product EPDs (seen in search results only). Carbon factor: NOT VERIFIED. Several EPDs report a negative per-kg value because they count stored biogenic carbon; this tool uses a small positive fossil-only placeholder and gives no storage credit.
- **Mycelium:** Checked: conductivity 0.036-0.06 W/mK (reviewed studies up to 0.08) and a density near 120 kg/m3 in Motamedi, Rousse and Promis 2025, Energies 18(16):4225, https://www.mdpi.com/1996-1073/18/16/4225 . The typical 0.058 sits at the upper end of that review. Density range 60-300 and the carbon factor are NOT VERIFIED; early-stage data, few published LCAs.
- **Aerogel:** Conductivity 0.015-0.019 W/mK and density 150-200 kg/m3 in manufacturer datasheets for aerogel blankets (seen in search results only); one pipe-wrap product is nearer 0.023 W/mK. Carbon factor: NOT VERIFIED; a product EPD exists but I could not read its values.

Practical cautions (durability, moisture, end of life) are shown per material in the material notebook of the app.

## The supplied example

25 × 20 × 15 cm inside; 0 °C ice boundary for a nominal 5 °C payload; 30 °C outside; 1.5 kg ice; **24 h target**; 20 total uses; 300 km empty return; default air films and freight factor.

**All eight materials meet 24 hours at typical properties within 50 cm**, so the comparison and default single-use EPS break-even work immediately on a fresh page. A saved job is still restored when available; either example button replaces only the job. The numbers below are generated by running `node scripts/examples.js`, using typical properties and the reusable carbon formula.

| Material | Wall (cm) | Mass (kg) | Embodied (kg CO₂e) | Per trip (kg CO₂e) | EPS break-even (uses) | Ceiling (h) | Best within 50 cm (h) |
|---|---:|---:|---:|---:|---|---:|---:|
| EPS | 6.429 | 0.543 | 1.792 | 0.106 | 2 | 54.259 | 45.962 |
| PUR | 3.588 | 0.416 | 1.789 | 0.102 | 2 | 78.133 | 65.862 |
| VIP | 0.760 | 0.366 | 3.295 | 0.176 | 2 | 279.046 | 233.339 |
| Cork | 7.838 | 4.442 | 2.221 | 0.244 | 2 | 48.833 | 41.439 |
| Wool | 7.101 | 0.728 | 1.092 | 0.076 | 1 | 51.403 | 43.581 |
| Cellulose | 7.101 | 1.583 | 0.475 | 0.071 | 1 | 51.403 | 43.581 |
| Mycelium | 20.172 | 25.286 | 17.700 | 1.644 | 18 | 33.678 | 28.806 |
| Aerogel | 2.134 | 0.928 | 11.134 | 0.585 | 7 | 114.901 | 96.512 |

### 48 h stress case

**Load 48 h stress case** changes only the example's target to 48 hours. Only PUR, VIP and aerogel are reachable at typical properties within 50 cm. EPS is not a valid baseline for this job, so all EPS break-even entries are “Not available”; choose a feasible baseline to explore reuse. The ceiling and best-within-50-cm columns distinguish a target beyond the model's limit from one outside the allowed thickness range.

| Material | Wall (cm) | Mass (kg) | Embodied (kg CO₂e) | Per trip (kg CO₂e) | EPS break-even (uses) | Ceiling (h) | Best within 50 cm (h) |
|---|---:|---:|---:|---:|---|---:|---:|
| EPS | Not reachable | — | — | — | Not available | 54.259 | 45.962 |
| PUR | 14.403 | 3.764 | 16.184 | 0.922 | Not available | 78.133 | 65.862 |
| VIP | 1.869 | 1.004 | 9.033 | 0.482 | Not available | 279.046 | 233.339 |
| Cork | Not reachable | — | — | — | Not available | 48.833 | 41.439 |
| Wool | Not reachable | — | — | — | Not available | 51.403 | 43.581 |
| Cellulose | Not reachable | — | — | — | Not available | 51.403 | 43.581 |
| Mycelium | Not reachable | — | — | — | Not available | 33.678 | 28.806 |
| Aerogel | 6.472 | 4.115 | 49.379 | 2.592 | Not available | 114.901 | 96.512 |

## Assumptions and limits

This is a **first-pass selection aid, not a packaging qualification**. It does not account for:

- Edge/corner losses, lid gaps, seams and thermal bridges, particularly VIP edges.
- VIP puncture and further ageing beyond the supplied aged conductivity.
- Moisture uptake in bio-based materials raising conductivity, compression or loss of loft.
- Sensible heat, product temperature transients, sunlight, changing ambient conditions or coolant placement.
- Container shells, liners, adhesives, coolant production, outbound freight, cleaning, damage and replacement.
- Fire regulations, food-contact or medicine-contact rules, hygiene and actual service-life qualification.
- End-of-life credits, guaranteed recycling/composting or biogenic-carbon storage credits.

Uniform thickness, constant properties and steady-state conduction are assumed. Real product costs, manufacturing constraints, minimum purchasable panel sizes and payload temperature are not predicted. Very thick computed walls can be impractical. Density, conductivity and lifecycle boundaries must be checked for the actual product and region; prototype and test a complete shipping package.

## Validation and tests

Run with Node.js (no test dependencies):

```sh
node --test tests/
```

`tests/index.js` is a directory entry point for Node versions that resolve an explicit test directory as a module. Tests cover a hand-computed conduction case, target-matching bisection, normal-range monotonicity, an area-growth non-monotonic case, unreachable targets, volume/mass arithmetic, carbon and break-even including equality/never, range ordering, zero heat/ice, input validation, M1/M2 and all eight example materials. Ceiling tests compare direct `holdTime` at 50 m (bypassing the 50 cm solver cap) within 1%, check inverse-conductivity scaling and air-film independence, and cover zero temperature difference and zero ice. The 24-hour tests check all eight reachable designs and minimal break-even counts. Regenerate both example tables with `node scripts/examples.js`.

Input bounds are intentionally broad: dimensions 1–500 cm; inside −50–60 °C; outside −50–80 °C and no colder than inside; ice 0–1,000 kg; target 0–8,760 h; total uses 1–10,000 integers; return distance 0–40,000 km; freight factor 0–10 kg CO₂e/t-km; each air-film coefficient 0.1–100 W/m²K. Material bounds: conductivity 0.0001–5 W/mK, density 0.1–20,000 kg/m³ and carbon factor 0–1,000 kg CO₂e/kg, with low ≤ typical ≤ high. These limits prevent invalid arithmetic; they do not certify physical realism. Names and notes must contain 1–2,000 characters; IDs must be unique.

Browser acceptance checklist: open from `file://`; click Load 24 h example and confirm eight reachable rows; click Load 48 h stress case and confirm three reachable rows, with ceilings and maximum hold times for the other five; confirm both buttons retain material edits and baseline selection; confirm no NaN/Infinity or console errors; check all eight hold curves, the target line, changing selected ceiling, text table, and zero-temperature-difference state; edit valid and invalid inputs; edit material ranges and notes; change baseline and sorting; switch single-use mode; reload to check persistence; reset to check removal; check keyboard navigation and 390 px layout; serve under a subpath and confirm relative assets.

Browser acceptance was run separately; see the checklist above.

## Files and built with

- `index.html` — semantic page, inputs, tables, charts and model explanation.
- `styles.css` — responsive layout, system fonts and visible focus states.
- `app.js` — validation feedback, editing, sorting, SVG charts and localStorage.
- `logic.js` — pure UMD calculation module: `window.CoolWallLogic` in a browser or `require('./logic.js')` in Node.
- `materials.js` — eight editable starting records, exported as UMD data.
- `tests/` — Node's built-in test runner and assertions.
- `scripts/examples.js` — regenerates the 24 h and 48 h result tables from the calculation module.
- `LICENSE` — MIT license.

Built with plain HTML, CSS and vanilla JavaScript. No frameworks, third-party runtime packages, external fonts, analytics or external requests. The page's content security policy blocks network connections.

## AI tools used

Started on **2026-12-13** during the **Future Materials Innovation Challenge** by **Kotaro Kurosaki**. Code written with **OpenAI Codex**, planned/checked/edited with **Anthropic Claude**.

This project credit does not mean that the material properties or package performance have been independently verified. The source-check warnings and model limits apply throughout.

## License

MIT. Copyright 2026 Kotaro Kurosaki.
