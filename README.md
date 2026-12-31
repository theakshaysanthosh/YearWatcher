# YearWatcher

A New Year countdown with a live Three.js landscape, light and dark themes, and a browser screensaver.

## Run locally

Use Node.js 20.19 or newer, or 22.12 or newer.

```sh
npm install
npm run dev
```

Open the local address printed by Vite.

## Production

```sh
npm run build
npm run preview
```

Deploy the contents of `dist` to a static web host at the host root.

## Countdown and screensaver

The countdown uses the device clock and time zone. During the first minute of January 1, the countdown becomes the new year message and firecrackers. It then begins counting down to the following year.

Start screensaver hides the controls and requests browser fullscreen. Click Exit screensaver to return to the countdown controls. Pointer movement and keyboard input leave screensaver mode active. The browser may independently leave fullscreen or decline the optional screen wake lock. This is a browser display mode.

For a development preview of the celebration, open the local address with `?celebrate=1`.

## Rendering

The landscape includes displaced and weathered terrain, branched instanced trees, soft shadow maps, screen space ambient occlusion, mirrored terrain, Gerstner water, cloud volume sampling, light scattering, bloom, foliage transmission, and color grading. The scene respects reduced motion. A static fallback is provided when WebGL is unavailable.

The HDR environment is [Lago d'Isola](https://polyhaven.com/a/lago_disola) from Poly Haven, available under CC0. The HDR is stored locally in `public`.

## Components and tests

CountUp and Magnet are from React Bits. Their license is in `src/components/REACT-BITS-LICENSE.txt`.

Run `npm test` to verify countdown and celebration transitions.
