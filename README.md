# [Scrollax.js](https://iprodev.github.io/Scrollax.js)

Smart, super smooth, and easy-to-use parallax scrolling. No dependencies, with an optional jQuery plugin.

Scrollax.js features:

- Batched layout reads and `requestAnimationFrame` updates, styles are written only when they change
- GPU layers only while elements are moving
- Set a custom ratio for transforms and almost any CSS property
- Vertical and horizontal scrolling, on the window or any scrollable element
- Respects `prefers-reduced-motion`
- Safe inline options: attributes are parsed, never executed
- Works with or without jQuery, as a script tag, CommonJS or AMD module, and is safe to import during server side rendering

## Install

```sh
npm install scrollax
```

Or use a CDN:

```html
<script src="https://cdn.jsdelivr.net/npm/scrollax@2/scrollax.min.js"></script>
```

## Usage

```html
<div data-scrollax-parent="true">
	<div data-scrollax="properties: { 'translateY': '200%', 'opacity': 1.5 }">...</div>
</div>
```

Without jQuery:

```js
var scrollax = new Scrollax().init();          // window
var scrollax = new Scrollax('#frame').init();  // a scrollable element
```

With jQuery (1.7+), when it is loaded before Scrollax:

```js
$.Scrollax();               // window
$('#frame').Scrollax();     // a scrollable element
$('#frame').Scrollax('reload');
```

With a bundler:

```js
import Scrollax from 'scrollax';

new Scrollax().init();
```

Using Vue, React or another single page app framework? See [Using Scrollax with frameworks](docs/Frameworks.md).

The jQuery proxy is good when you want to create an instance and forget about it. For anything more complex, like using methods, events, accessing instance properties, ... use the constructor and work with the instance directly.

## Browser support

All current browsers. Version 2 dropped the code for Internet Explorer 6–8, use [1.0.0](https://github.com/iprodev/Scrollax.js/tree/1.0.0) if you still need it.

## Documentation

Can be found in the [docs](docs) directory. Changes between versions are listed in the [changelog](CHANGELOG.md).

## Development

```sh
npm install
npm test       # lint, build scrollax.min.js and run the tests
```

Browser tests run in Chrome when it is installed (set `CHROME_PATH` if it is not found). Please read the [Contributing Guidelines](CONTRIBUTING.md).

## Releasing

Run the **Release** workflow from the Actions tab and choose `patch`, `minor` or `major`. It bumps the version, tags it, publishes to npm, creates a GitHub release and updates the demo site.

## License

MIT
