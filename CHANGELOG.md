# Changelog

## 2.0.0 - 2026-12-01

### Breaking changes

- jQuery is optional (#10). Use `new Scrollax(frame).init()` without it; the `$.Scrollax()` and `$(frame).Scrollax()` proxies are registered when jQuery is loaded first, or later with `Scrollax.useJQuery(jQuery)`.
- Internet Explorer 6–8 code was removed.
- `scale`, `scaleX`, `scaleY`, `scaleZ` and `scale3d` go from 1 at rest to the given value at the edges. They used to be multiplied by the ratio, which collapsed elements to 0 at rest and mirrored them while entering.
- Parallax is disabled while the user prefers reduced motion. Set `respectReducedMotion: false` to keep the old behaviour.
- `destroy()` restores the original inline styles of the elements.
- Parents outside the view are set to their final position instead of keeping the last one.
- Each parallax element belongs to its closest parent only, nested parents no longer fight over it.

### Fixes

- Method calls through the jQuery proxy, like `$(el).Scrollax('reload')`, threw a ReferenceError.
- The `scroll` event fired only when the frame had parents (#2).
- Duplicate frames were never detected and `destroy()` removed the first instance instead of its own.
- The plugin found nothing on the window when the script was included in `<head>` (#9).
- `performanceTrick` made scrollable elements stop scrolling after the first wheel event.
- Inline options were run with `eval`. They are now parsed as plain object literals (JSON works too).
- `data-scrollax-parent="offset: 50"` was ignored, and a parent `offset: 0` fell back to the global offset (#1).
- `set('parentSelector')` and `set('elementsSelector')` had no effect.
- Values without numbers crashed, `'.5em'` and colors were broken, and opacity given as a string was ignored.
- Plain numbers for transforms and lengths get a default unit (`px`, or `deg` for rotate and skew).
- `on()` ignored arrays of callbacks, `one()` ignored callback maps, `off()` without arguments threw.
- A resize right before `destroy()` reloaded the destroyed instance.
- `new Scrollax('#missing').init()` and calling `Scrollax()` without `new` threw a TypeError.
- Zero height parents produced `NaN` styles.

### Improvements

- Scroll updates run once per animation frame, read every position before writing any style, and skip unchanged styles. About 4 times faster with many parents.
- `will-change` is set only while an element moves and is dropped 200ms after scrolling stops, instead of a permanent `translateZ(0)` layer. Text in skewed or rotated elements is sharp again at rest (#3).
- The performance stylesheet is injected only when `performanceTrick` is used.
- Resizing updates positions right away and searches the DOM again once it stops.
- New transform functions: `translate`, `translateZ`, `translate3d`, `skew`, `scale`, `scaleZ`, `scale3d`.
- `getIndex()` accepts selectors, the jQuery proxy updates options of an existing instance.
- Safe to import during server side rendering.
- Tests with jsdom and Chrome, continuous integration, and a release workflow that publishes to npm.
- A guide for Vue, React and other single page apps (#9).

## 1.0.0 - 2015-07-21

- First release.
