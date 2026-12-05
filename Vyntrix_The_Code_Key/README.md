# Vyntrix — The Code Key

A responsive, static Vyntrix prototype inspired by a warm retro coding workshop. It uses plain HTML, CSS, and JavaScript; there is no build step or third-party runtime dependency.

## Open the site

Open `index.html` in a modern browser. The CSS-built workbench is self-contained and does not need external images or fonts.

## Project files

- `index.html` — dashboard, analyzer, and review history views
- `css/style.css` — responsive interface and CSS 3D workbench scene
- `js/app.js` — navigation, local demo checks, and saved review history

## Prototype behavior

The analyzer checks a small set of common code patterns in the browser. It does not compile or execute code and is not a full AI review or security audit. Review history stays in browser local storage. Uploaded text files are read only into the editor, and analysis does not send code to a server.

The workbench illustration is built from CSS layers and can be replaced or extended with supplied visual or 3D assets later.

## View transition

The "Let's solve" calls to action open the analyzer with a short depth-based handoff. The transition uses the Web Animations API when available and switches immediately when reduced motion is requested or animation support is unavailable.
