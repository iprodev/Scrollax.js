# Markup

![Terminology](https://iprodev.github.io/Scrollax.js/images/terminology.png)

**Terminology:** Scrollax is being applied to a **FRAME**. **PARENT** is parent edge for parallax elements. The parallax elements are then inside of a **PARENT**.

## PARENT

To activate a PARENT you just need to add `data-scrollax-parent="true"` attribute to the element you want.

```html
<div data-scrollax-parent="true">
```

The PARENT can also have its own options:

```html
<div data-scrollax-parent="offset: 50">
```

PARENTs can be nested. Each parallax element is moved by its closest PARENT only.

## PARALLAX ELEMENTS

If you want elements to scroll at a different speed & styles, add the following attribute to any element inside a PARENT:

```html
<div data-scrollax="properties: { 'translateY': '200%', 'opacity': 1.5 }">
```

Without `properties`, an element moves by `translateY: '100%'` (or `translateX: '100%'` in horizontal mode).

You can use most of CSS properties & transform functions for PARALLAX ELEMENTS:

```html
<div data-scrollax="properties: { 'rotateX': '90deg', 'marginTop': '100px' }">
```

### How values change

While a PARENT scrolls through the FRAME, its ratio goes from `-1` (entering) through `0` (at the offset line) to `1` (passed).

- **Lengths, angles and other CSS values** are multiplied by the ratio. Every number in a value is scaled, so `'10px 20px'` works. Plain numbers get `px`, or `deg` for `rotate` and `skew`.
- **`opacity`** fades towards both edges: `1` at rest, `1 - value` at the edges.
- **`scale`, `scaleX`, `scaleY`, `scaleZ`, `scale3d`** go from `1` at rest to the value at the edges.
- **Colors** are applied as they are.

Supported transform functions: `translate`, `translateX`, `translateY`, `translateZ`, `translate3d`, `rotate`, `rotateX`, `rotateY`, `rotateZ`, `skew`, `skewX`, `skewY`, `scale`, `scaleX`, `scaleY`, `scaleZ`, `scale3d`.

### Inline options format

Attributes take a plain object literal, with or without the outer braces. Keys can be unquoted, strings can use single or double quotes, and JSON works too. The value is parsed, never executed, so expressions and function calls are not allowed.

```html
<div data-scrollax="properties: { translateY: '50%' }">
<div data-scrollax='{ "properties": { "translateY": "50%" } }'>
```
