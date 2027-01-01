# Explore the Universe

An interactive 3D space-exploration website built with **Three.js**, **Vite**, HTML, CSS and JavaScript.

## Features

- Interactive 3D model of the Sun and all eight planets
- Animated planetary orbits, star field, Saturn's rings and an Earth moon
- Click a planet in the scene or destination list to select it
- Orbit the camera by dragging and zoom with the mouse wheel
- Camera zoom, reset and orbit pause controls
- Planet information, facts and key statistics
- Space mission gallery
- Deep-space discovery cards
- Short astronomy knowledge quiz
- Responsive layout for desktop, tablet and mobile
- Procedurally generated planet surface textures, so the project does not depend on paid image assets

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
git clone https://github.com/Tee-11/explore-the-universe.git
cd explore-the-universe
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Production build

```bash
npm run build
npm run preview
```

The production website is generated in the `dist/` directory.

## Deploy

This is a Vite static website and can be deployed to GitHub Pages, Netlify, Vercel or another static hosting provider. For GitHub Pages, configure the build command as `npm run build` and the output directory as `dist`.

## Project structure

```
explore-the-universe/
├── index.html
├── package.json
├── vite.config.js
├── .gitignore
└── src/
    ├── data.js
    ├── main.js
    └── style.css
```

## Notes

Planet sizes, distances and orbital speeds in the 3D scene are intentionally adjusted to make the planets visible and the experience usable. They are not to scale. Fact text is an educational overview; known moon counts can change as discoveries are confirmed.

This first release is a client-side experience. User accounts, saved discoveries and live astronomy data are not connected yet.


## Planet interior view
Select any planet in the 3D scene or destination list, then choose **Explore interior** in the scene controls. The view switches to a layered cutaway-style model with a short guide to the planet's major internal regions. Choose **Return to surface**, close the panel, or reset the camera to leave the interior view.

The interior models are simplified educational illustrations, not exact scale or full geological simulations. Gas and ice giants are represented with conceptual layers because they do not have a solid surface like Earth.


## First-person planetary exploration
Select a planet and choose **Explore world**. Use WASD or arrow keys to move and drag to look around. Mercury, Venus, Earth and Mars have walkable procedural landscapes. Jupiter, Saturn, Uranus and Neptune have atmospheric flight environments because they have no solid surface. These are educational procedural approximations, not high-resolution scientific terrain scans.
