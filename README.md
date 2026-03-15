# 🌍 Global Distribution of Non-Performing Loans (%)

An interactive choropleth web map built with [Leaflet.js](https://leafletjs.com/) that visualises country-level **Non-Performing Loan (NPL)** ratios from the **UN SDG Global Database** (indicator 10.5.1) for the years **2000–2024**.

![SDG 10 – Reduced Inequalities](SDG10.png)

---

## ✨ Features

| Feature | Description |
|---|---|
| **Choropleth Map** | Countries coloured by NPL class (0–5 %, 5–10 %, 10–15 %, 15–30 %, 30–60 %, No data) |
| **Year Slider** | Scrub through 2000–2024 to see how NPL ratios change over time |
| **Country Search** | Type-ahead search with a *Go* button to fly directly to any country |
| **Quick Zoom** | One-click region buttons: World · Africa · Americas · Asia · Europe · Oceania |
| **Hover Tooltips** | Quick country name, NPL value, and class on hover |
| **Click-to-Select** | Pin a country to view its full detail panel and sparkline trend chart |
| **Class Filter** | Toggle NPL classes on/off to isolate specific value ranges on the map |
| **Global Summary** | Live statistics: highest, lowest, average NPL, and count of no-data countries |
| **Responsive** | Glassmorphic floating sidebar on desktop; bottom-sheet layout on mobile |

---

## 🗂 Project Structure

```
npl_leaflet_map/
├── index.html            # Main HTML page
├── css/
│   ├── leaflet.css       # Leaflet core styles
│   └── style.css         # Custom application styles
├── js/
│   ├── leaflet.js        # Leaflet library
│   └── main.js           # Application logic
├── data/
│   └── world_npl.js      # GeoJSON + NPL values (bundled)
├── process_data.py       # Python script used to prepare the data
├── SDG10.png             # SDG 10 icon
├── UN-SDG-Title.png      # UN SDG title banner
└── README.md
```

---

## 🚀 Getting Started

### Run Locally

No build step or server is required — simply open `index.html` in a modern web browser:

```bash
# macOS / Linux
open index.html

# Windows
start index.html
```

> **Note:** An internet connection is needed for the CARTO basemap tiles. All thematic data is bundled locally in `data/world_npl.js`.

### Deploy to GitHub Pages

This project is **fully compatible with GitHub Pages** because all asset paths are relative.

1. Push the repository to GitHub.
2. Go to **Settings → Pages**.
3. Set the source to the branch containing the project files (e.g. `main`).
4. Your map will be live at `https://<username>.github.io/<repo-name>/`.

---

## 📊 Data Source

* **Indicator:** 10.5.1 — Non-performing loans to total gross loans (%)
* **Source:** [UN SDG Global Database](https://unstats.un.org/sdgs/dataportal)
* **Coverage:** 2000–2024 (availability varies by country)
* **Basemap:** © [OpenStreetMap](https://www.openstreetmap.org/) contributors, © [CARTO](https://carto.com/)

---

## 🛠 Technologies

* **Leaflet.js** — lightweight interactive map library
* **Vanilla HTML / CSS / JavaScript** — no frameworks or build tools
* **Google Fonts (Outfit)** — modern geometric typeface
* **CSS Glassmorphism** — frosted-glass UI with `backdrop-filter`

---

## 📝 License & Attribution

This map is created by **Adil Khan** for the Advance Cartography course at **Paris Lodron Universität Salzburg**, 2026.
