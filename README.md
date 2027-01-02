# MSFS Traffic Pattern & Timing Simulator

An interactive, zero-dependency web simulator for learning airport traffic pattern geometry, wind correction, and leg-by-leg timing in **Microsoft Flight Simulator** (and general aviation training).

## Simulator Variants & Companion Tools

- **Welcome & Training Guide (`index.html`):** Landing page explaining what the simulation models, how to practice effectively, and color-coded leg references.
- **Abstract Airport (`abstract.html`):** Clean runway-up schematic view with customizable runway length, heading, and field elevation.
- **KPHL — Philadelphia International Airport (`phl.html`):** North-Up real-airport variant overlaid on a greyed-down real satellite or street/river basemap (Esri World Imagery / OpenStreetMap) with official FAA coordinates and headings for **Runway 27R** (`9,500 ft`, `267°M / 255°T`) and **Runway 35** (`6,500 ft`, `351°M / 339°T`) at KPHL (`36 ft MSL`).
- **Companion ATC Simulator:** [Multi-Airport ATC Approach & Handoff Simulator](https://aengineerdu.github.io/Multiple-Airports-ATC-Approach/) — visualizes how inbound aircraft transition from En-Route Center through TRACON Feeder & Final to Tower and Ground across 12 North American hubs (`KPHL`, `KATL`, `KBOS`, `KDEN`, `KDFW`, `KJFK`, `KLAX`, `KORD`, `KPVD`, `KSEA`, `KSFO`, `CYYZ`).

## Key Features

- **Dual Synchronized Views:**
  - **Plan View (Top-Down, Runway-Up):** Displays the airport runway, PAPI lights, color-coded pattern legs with banked turn arcs, concentric distance rings from the **center of the runway** in both **Nautical Miles (NM)** and **Statute Miles (SM)**, overall pattern **Width & Length** dimension lines and summary HUD, visual pilot cues (*Abeam the Numbers*, *45° Turn-to-Base sightline*), optional live cumulative time overlay, and an animated aircraft rotated to its actual **wind-crabbed heading**.
  - **Vertical Profile View:** Toggleable between **Altitude vs. Distance (NM / SM)** and **Altitude vs. Time (seconds)**, with **AGL** on the left axis, **MSL** on the right axis, TPA reference line, crosswind level-off, and a **3.0° PAPI glideslope reference line** on final.
- **Multiple Aircraft Profiles:**
  - **Cessna 172 Skyhawk (G1000)** (standard trainer baseline)
  - **Beechcraft Bonanza G36** (complex high-performance single)
  - **Cirrus SR22 GTS** (fast modern GA single)
  - **Boeing 737-800 (NG)** (commercial jetliner pattern with jet TPA, wider downwind, and jet speeds)
- **Full Wind & Altitude Modeling:**
  - Interactive **Wind Compass Dial**, relative wind direction slider (`0°–355°`), wind speed (`0–25 kt`), and quick presets (`Calm`, `12kt Head`, `Qtr Right`, `10kt R/L X-Wind`, `10kt Tail`).
  - Automatic headwind/tailwind leg-time adjustments, crosswind crab angles, coordinated banked turn arcs (configurable `15°–30°` bank angle with aerodynamic turn radius and wind-integrated turn time), and density-altitude TAS / climb-rate adjustments across field elevations (`0–7,000 ft MSL`), pattern altitudes (`600–2,000 ft AGL`), downwind widths (`0.50–3.00 NM`), and runway lengths (`2,500–11,000 ft`).
- **Pattern Modes & Timing Drills:**
  - Toggle **Full Circuit** vs. **45° Downwind Entry** and **Left** vs. **Right Traffic**.
  - Real-time (`1×`) to `8×` playback, timeline scrubbing, live cockpit callout banner (power, flaps, KIAS, VSI, countdown timer), toggleable cumulative time on the simulation canvas, and a clickable **Leg-by-Leg Timing Breakdown Table** with both per-leg duration and cumulative elapsed time.

## Running Locally

No build tools or server required—just open `index.html` in any modern web browser.

## Publishing on GitHub Pages

1. Create a new repository on GitHub and push this folder's contents to the `main` branch.
2. In your repository on GitHub, go to **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.
4. Your live simulator will be published at `https://<your-username>.github.io/<repo-name>/`.

## Project Structure

```text
├── index.html       # Welcome & training guide landing page
├── abstract.html    # Abstract Airport simulator interface
├── phl.html         # KPHL (Philadelphia) real-airport variant (RWY 27R & 35)
├── styles.css       # Dark cockpit / EFB styling
├── aircraft.js      # POH aircraft profiles (C172, Bonanza G36, SR22, 737-800)
├── physics.js       # Wind-triangle, banked turns, smooth VSI & timing engine
├── renderers.js     # High-DPI Canvas renderers (Abstract Plan, Vertical, Wind Dial)
├── phl-renderers.js # KPHL North-Up Web Mercator tile & runway overlay renderer
├── app.js           # Abstract simulator controller
├── phl-app.js       # KPHL simulator controller
├── credits.html     # Credits, AI provenance & aviation disclaimer
├── LICENSE          # MIT License
└── README.md        # Project documentation
```

## Credits & AI Provenance

- **Concept & Creative Direction:** **James E. Mitchell** ([aengineerdu@gmail.com](mailto:aengineerdu@gmail.com))
- **Kinematics, Layout, UI Design & Coding:** **Google Antigravity (Gemini Neon (Medium))**
- **Third-Party Libraries:** None (zero external dependencies; built with native HTML5, CSS3, Canvas 2D, and vanilla JavaScript).
- **Disclaimer:** Educational desktop flight-simulator training aid only; not for real-world flight navigation or operational use.

See [`credits.html`](credits.html) for full attribution details.

## License

Released under the [MIT License](LICENSE). Copyright &copy; 2027 James E. Mitchell.
