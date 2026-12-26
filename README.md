# Meguri (めぐり)

*Every Poké Lid in Japan.*

<img src="assets/logo-meguri.png" alt="Meguri logo: a red manhole cover with a route leading to a map pin" width="220">

Browse, search, and locate the Pokemon manhole covers (Poke Lids) installed across Japan. Each cover features an Ambassadorial Pokemon whose characteristics match those of its locality. There are over 490 unique designs across 43 prefectures of Japan.

*Meguri* is Japanese for touring a series of places one by one, the way people travel between temples or hot springs. Here, the stops are Poké Lids.

**Live Demo:** [pokelidstrak.vercel.app](https://pokelidstrak.vercel.app/index.html)

![Browsing all lids](assets/screenshots/browse.png)

## Features

- **Browse and search** every lid by place, prefecture or Pokemon
- **Lids near me**: sort by distance from where you are (your location stays in your browser)
- **Region map**: pick a region of Japan and its lids pop up, grouped by prefecture
- **Lid pages** with the exact location on Google Maps
- **Collection**: mark lids as visited and keep track of them (saved in your browser)
- **Light and dark themes**, and a layout made for phones

## Screenshots

| Region map | Lids in a region (dark theme) |
| --- | --- |
| ![Map of Japan split into six regions](assets/screenshots/map.png) | ![Popup listing the lids of Kanto](assets/screenshots/region.png) |

![Lid page with its location on Google Maps](assets/screenshots/detail.png)

### On mobile

<p>
  <img src="assets/screenshots/mobile-browse.png" alt="Browsing lids on a phone" width="250">
  <img src="assets/screenshots/mobile-map.png" alt="Region map on a phone in dark theme" width="250">
  <img src="assets/screenshots/mobile-region.png" alt="Lids of Chubu on a phone" width="250">
</p>

## Run it locally

It is plain HTML, CSS and JavaScript, so there is nothing to install or build:

```sh
git clone https://github.com/lurantys/finaleik.git
cd finaleik
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Credits

- Lid data and images: [Pokemon Local Acts](https://local.pokemon.jp/en/manhole/)
- Map outlines: [Natural Earth](https://www.naturalearthdata.com/)

This is a fan-made project and is not affiliated with The Pokemon Company or Nintendo.

Final project for WDV Spring 2026.
