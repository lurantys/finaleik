<div align="center">

<img src="assets/logo-meguri.png" alt="Meguri logo: a red manhole cover with a route leading to a map pin" width="200">

# Meguri

Every Poké Lid in Japan. Find them, visit them, collect them.

**[Open Meguri →](https://meguri-murex.vercel.app)**

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/browse-dark.webp">
  <img src="assets/screenshots/browse-light.webp" alt="Grid of Poké Lids with search, a prefecture filter and a Near me button">
</picture>

</div>

<br>

**Meguri** (めぐり) is Japanese for touring a series of places one by one, like temples or hot springs. Here, the stops are [Poké Lids](https://local.pokemon.jp/en/manhole/): over 490 Pokémon manhole covers, each designed for the town it's in.

- **Search** by place, prefecture or Pokémon
- **Explore** Japan region by region, or zoom in to street level on a pixel map of every lid
- **Find** the lids closest to you
- **Plan** a trip: pick lids or a whole prefecture, get a short route and open it in Google Maps
- **Collect** the ones you've visited

No account needed. Your collection, trip and location stay in your browser.

<br>

<div align="center">

<img src="assets/screenshots/trip.webp" alt="A 50-stop trip through Hokkaido drawn on the pixel map, with its list of stops">

<br><br>

<img src="assets/screenshots/map.webp" alt="Pixel map of Japan split into six regions" width="49%">
<img src="assets/screenshots/detail.webp" alt="A lid's page with its location on Google Maps" width="49%">

<br><br>

<img src="assets/screenshots/mobile-browse.webp" alt="Browsing lids on a phone" width="30%">
&nbsp;
<img src="assets/screenshots/mobile-map.webp" alt="Street map of Kanto on a phone in dark theme" width="30%">
&nbsp;
<img src="assets/screenshots/mobile-trip.webp" alt="A trip through Kagawa on a phone" width="30%">

</div>

<br>

## Run it locally

Plain HTML, CSS and JavaScript, with no packages to install. `build.js` writes a page for each lid into `dist/`, so you need [Node.js](https://nodejs.org) as well as Python.

```sh
git clone https://github.com/lurantys/finaleik.git
cd finaleik
node build.js
python3 -m http.server 8000 -d dist
```

Then open <http://localhost:8000>. Run the tests with `node --test`.

After adding lids to `data.js`, run `python3 covers.py` (needs Pillow) to make their small covers.

<br>

## How trips are planned

Finding the shortest route between many places is the [traveling salesman problem](https://en.wikipedia.org/wiki/Travelling_salesman_problem). [`route.js`](route.js) solves it in the browser:

- **Up to 12 stops**, it finds the best route there is, with the Held–Karp algorithm.
- **For longer trips**, it always goes to the closest lid left, then improves that route by uncrossing legs (2-opt) and moving stops (Or-opt). All 496 lids take about 50 ms on a desktop PC.

Distances are straight lines, so the best order by road or train can differ.

<br>

<div align="center">

<sub>Lid data and images from [Pokémon Local Acts](https://local.pokemon.jp/en/manhole/) · Map outlines from [Natural Earth](https://www.naturalearthdata.com/) · Street map from [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/), data from [OpenStreetMap](https://www.openstreetmap.org/copyright)</sub>

<sub>A fan-made project, not affiliated with The Pokémon Company or Nintendo.</sub>

<sub>Final project for WDV Spring 2026.</sub>

</div>
