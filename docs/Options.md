# Options

All default options are stored in the `Scrollax.defaults` object. You can modify them simply by:

```js
Scrollax.defaults.offset = 50;
Scrollax.defaults.horizontal = true;
```

Or you can make it easier with jQuery.extend:

```js
jQuery.extend(Scrollax.defaults, {
	offset: 50,
	horizontal: true
});
```

## Quick reference

Scrollax call with all default options as defined in the source.

```js
var frame = new Scrollax('#frame', {
	horizontal:           false, // Enable for horizontal scrolling.
	offset:               0,     // Target area offset from start (top in vert., left in hor.). A PARENT can override it with its own `offset`, including `0`.
	parentSelector:       null,  // Select only PARENTs that match this selector.
	elementsSelector:     null,  // Select only PARALLAX_ELEMENTS that match this selector.
	performanceTrick:     false, // Freeze CSS animations and pointer events while scrolling.
	respectReducedMotion: true   // Disable parallax when the user prefers reduced motion.
});
```

# Options

### horizontal

Type: `Boolean`
Default: `false`

Switches to horizontal mode.

---

### offset

Type: `Number`
Default: `0`

Target area offset from start (top in vert., left in hor.).

---

### parentSelector

Type: `String`
Default: `null`

Selector to be used for parents.

---

### elementsSelector

Type: `String`
Default: `null`

Selector to be used for parallax elements.

---

### performanceTrick

Type: `Boolean`
Default: `false`

Freezes CSS animations and pointer events inside the FRAME while scrolling, and releases them 100ms after scrolling stops. The FRAME itself stays scrollable.

This injects a small stylesheet the first time it is used. With a strict Content Security Policy, allow inline styles or leave this option off.

---

### respectReducedMotion

Type: `Boolean`
Default: `true`

Disables parallax, and restores the original styles, while the user has asked the system for reduced motion (`prefers-reduced-motion: reduce`). It turns back on when the preference changes. Set to `false` only when the effect is subtle.