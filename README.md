# A Suppressed Carrier

VR experience on redundant technologies and states of fear and anxiety.

Website version of a virtual reality work by Shane Hulbert. Work in progress.

It runs in an ordinary browser on a computer or phone, and in VR in the browser on a Meta Quest. There is no build step: the files here are the site.

## Changing things

- **Sounds:** `source/sounds.sh` makes the web versions from the WAV masters. To swap one by hand, put the new file in `sounds/`, change its name in `settings.js`, and delete its line from `sounds/loops.json`.
- **Walking speed, loudness, fade, distance:** also in `settings.js`.
- **Words on the opening page:** `index.html`.

## What is where

| | |
|---|---|
| `main.js` | joins everything to the keyboard, touch screen or headset |
| `world.js` | horn, wall, ground, sky, haze and moving machinery |
| `body.js` | walking, solid walls, footsteps, ladders, safe edges |
| `sound.js` | what you hear from each spot |
| `lib/`, `controllers/`, `fonts/` | other people's work: three.js, three-mesh-bvh, Basis Universal, WebXR input profiles, Archivo |
| `source/` | scripts that prepared the models and textures, and the tests |

To view it on your own computer, run `npx serve` in this folder and open the address it gives.

The artwork, models, textures and sounds are © Shane Hulbert. The libraries keep their own licences.
