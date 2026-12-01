'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { builds, jqueries, createWindow, PARENT, MARKUP } = require('./helpers');

for (const build of Object.keys(builds)) {
	for (const [jqName, jquery] of Object.entries(jqueries)) {
		describe(`${build} with ${jqName}`, () => {
			const setup = (markup, options) => {
				const ctx = createWindow(markup, options);
				ctx.Scrollax = ctx.load(build, jquery);
				ctx.start = (frame, opts, callbacks) => new ctx.Scrollax(frame === undefined ? ctx.window : frame, opts, callbacks).init();
				return ctx;
			};

			describe('parallax styles', () => {
				it('applies transforms and opacity from data-scrollax', () => {
					const { el, start } = setup(MARKUP);
					start();
					assert.match(el('el').style.transform, /translateY\(-100%\)/);
					assert.equal(el('el').style.opacity, '0.25');
				});

				it('keeps the element at rest when the parent is at the offset line', () => {
					const { el, start } = setup(MARKUP, { rects: { parent: { top: 0, height: 600 } } });
					start();
					assert.match(el('el').style.transform, /translateY\(0%\)/);
					assert.equal(el('el').style.opacity, '1');
				});

				it('scales from 1 at rest to the value at the edges, never mirrored', () => {
					const ctx = setup(PARENT(`{ scaleX: 2, scale: '0.5' }`));
					ctx.start();
					assert.match(ctx.el('el').style.transform, /scaleX\(1\.5\) scale\(0\.75\)/);
				});

				it('adds default units to plain numbers', () => {
					const { el, start } = setup(PARENT(`{ translateY: 100, rotate: 90, marginTop: 40 }`));
					start();
					assert.match(el('el').style.transform, /translateY\(-50px\) rotate\(-45deg\)/);
					assert.equal(el('el').style.marginTop, '-20px');
				});

				it('scales every number of a value once, including leading dots', () => {
					const { el, start } = setup(PARENT(`{ margin: '1px 5px', left: '.5em' }`));
					start();
					assert.equal(el('el').style.margin, '-0.5px -2.5px');
					assert.equal(el('el').style.left, '-0.25em');
				});

				it('does not scale colors and accepts values without numbers', () => {
					const { el, start } = setup(PARENT(`{ color: '#123456', visibility: 'visible', translateY: '10%' }`));
					start();
					assert.equal(el('el').style.color, 'rgb(18, 52, 86)');
					assert.equal(el('el').style.visibility, 'visible');
				});

				it('accepts opacity as a string', () => {
					const { el, start } = setup(PARENT(`{ opacity: '1.5' }`));
					start();
					assert.equal(el('el').style.opacity, '0.25');
				});

				it('clamps parents outside the view instead of skipping them', () => {
					const { el, start } = setup(MARKUP, { rects: { parent: { top: 5000, height: 600 } } });
					start();
					assert.match(el('el').style.transform, /translateY\(-200%\)/);
				});

				it('handles parents without height', () => {
					const { el, start } = setup(MARKUP, { rects: { parent: { top: -10, height: 0 } } });
					start();
					assert.match(el('el').style.transform, /translateY\(200%\)/);
				});

				it('uses horizontal positions and translateX by default', () => {
					const markup = '<div id="parent" data-scrollax-parent="true"><div id="el" data-scrollax=""></div></div>';
					const { el, start } = setup(markup, { rects: { parent: { top: 0, height: 100, left: 500, width: 2000 } } });
					start(undefined, { horizontal: true });
					// ratio = -1 + (1000 - 500) / 1000 = -0.5
					assert.match(el('el').style.transform, /translateX\(-50%\)/);
				});

				it('works when the script is loaded before <body> exists', () => {
					const ctx = setup(MARKUP, { bodyLater: true });
					ctx.addBody();
					ctx.start();
					assert.match(ctx.el('el').style.transform, /translateY\(-100%\)/);
				});
			});

			describe('options', () => {
				it('reads data-scrollax-parent options', () => {
					const { el, start } = setup(PARENT(`{ translateY: '200%' }`, 'offset: 100'));
					start();
					// ratio = -1 + (800 - 400 + 100) / 800 = -0.375
					assert.match(el('el').style.transform, /translateY\(-75%\)/);
				});

				it('lets a parent offset of 0 override the global offset', () => {
					const { el, start } = setup(PARENT(`{ translateY: '100%' }`, 'offset: 0'));
					start(undefined, { offset: 200 });
					assert.match(el('el').style.transform, /translateY\(-50%\)/);
				});

				it('applies parentSelector and elementsSelector changes made with set()', () => {
					const { start } = setup(MARKUP + '<div class="other" data-scrollax-parent="true"></div>');
					const s = start();
					assert.equal(s.parents.length, 2);
					s.set('parentSelector', '.other');
					assert.equal(s.parents.length, 1);
					s.set({ parentSelector: null, elementsSelector: '.none' });
					assert.equal(s.parents.length, 2);
					assert.equal(s.parents[0].parallaxElements.length, 0);
				});

				it('gives each element to its closest parent only', () => {
					const markup = `<div id="outer" data-scrollax-parent="true">
						<div id="parent" data-scrollax-parent="true"><div id="el" data-scrollax="properties: { translateY: '100%' }"></div></div>
						<div id="own" data-scrollax=""></div>
					</div>`;
					const { start, el } = setup(markup);
					const s = start();
					const owners = s.parents.filter((p) => p.parallaxElements.some((item) => item.element === el('el')));
					assert.equal(owners.length, 1);
					assert.equal(owners[0].element, el('parent'));
					assert.equal(s.parents[0].parallaxElements[0].element, el('own'));
				});
			});

			describe('inline options parser', () => {
				it('parses quotes, escapes, nesting, arrays, JSON and trailing commas', () => {
					const attr = `properties: { "translateY": '-50%', }, offset: -20, list: [1, 'a', true, null], nested: { a: { b: 'it\\'s' } }, hex: '\\u0041',`;
					const markup = `<div id="parent" data-scrollax-parent='{"offset": 0}'><div id="el" data-scrollax="${attr.replace(/"/g, '&quot;')}"></div></div>`;
					const { start } = setup(markup);
					const s = start();
					const item = s.parents[0].parallaxElements[0];
					assert.equal(item.offset, -20);
					assert.deepEqual(Array.from(item.list), [1, 'a', true, null]);
					assert.equal(item.nested.a.b, "it's");
					assert.equal(item.hex, 'A');
					assert.equal(s.parents[0].options.offset, 0);
				});

				it('never executes attribute content', () => {
					const ctx = setup(PARENT('(window.__pwned = 1, {})'));
					ctx.start();
					assert.equal(ctx.window.__pwned, undefined);
					assert.ok(ctx.warnings.some((w) => /Invalid data-scrollax options/.test(w)));
				});

				it('ignores __proto__ keys', () => {
					const ctx = setup(PARENT(`{}, __proto__: { polluted: 1 }`));
					const s = ctx.start();
					assert.equal(s.parents[0].parallaxElements[0].polluted, undefined);
					assert.equal(ctx.window.Object.prototype.polluted, undefined);
				});
			});

			describe('instances', () => {
				it('can be called without new and returns a safe instance for a missing frame', () => {
					const { Scrollax, window } = setup(MARKUP);
					const missing = new Scrollax('#missing');
					assert.equal(missing.init(), missing);
					assert.equal(missing.initialized, false);
					assert.equal(missing.getIndex(0), -1);
					assert.ok(Scrollax(window) instanceof Scrollax);
				});

				it('reuses the instance of an already initialized frame', () => {
					const { Scrollax, start } = setup(MARKUP);
					const a = start();
					assert.equal(start(), a);
					assert.equal(Scrollax.instances.length, 1);
				});

				it('destroy() removes its own instance and restores original styles', () => {
					const markup = '<div id="frame"><div data-scrollax-parent="true"></div></div>' +
						PARENT(`{ translateY: '100%', opacity: 1 }`).replace('id="el"', 'id="el" style="transform: rotate(1deg)"');
					const { Scrollax, start, el } = setup(markup);
					const w = start();
					const f = start(el('frame'));
					f.destroy();
					assert.equal(Scrollax.instances.length, 1);
					assert.equal(Scrollax.instances[0], w);
					assert.match(el('el').style.transform, /translateY/);
					w.destroy();
					assert.equal(el('el').style.transform, 'rotate(1deg)');
					assert.equal(el('el').style.opacity, '');
				});

				it('restores elements that disappear on reload', () => {
					const { start, el } = setup(MARKUP);
					const s = start();
					el('el').removeAttribute('data-scrollax');
					s.reload();
					assert.equal(el('el').style.transform, '');
				});

				it('does not reload after destroy when a resize is pending', async () => {
					const { window, start } = setup(MARKUP);
					const s = start();
					let loads = 0;
					s.on('load', () => loads++);
					window.dispatchEvent(new window.Event('resize'));
					s.destroy();
					await new Promise((resolve) => setTimeout(resolve, 250));
					assert.equal(loads, 0);
				});

				it('getIndex() accepts elements, indexes and selectors', () => {
					const { start, el } = setup(MARKUP + '<div class="second" data-scrollax-parent="true"></div>');
					const s = start();
					assert.equal(s.getIndex(el('parent')), 0);
					assert.equal(s.getIndex('.second'), 1);
					assert.equal(s.getIndex(1), 1);
					assert.equal(s.getIndex(5), -1);
					assert.equal(s.getIndex(null), -1);
				});
			});

			describe('events', () => {
				it('on() accepts arrays, maps and multiple names', () => {
					const { start } = setup(MARKUP);
					const s = start();
					const calls = [];
					s.on('scroll', [() => calls.push('a'), () => calls.push('b')]);
					s.on({ load: () => calls.push('load') });
					s.on('scroll  load', () => calls.push('both'));
					s.scroll();
					s.reload();
					assert.deepEqual(calls, ['a', 'b', 'both', 'a', 'b', 'both', 'load', 'both']);
				});

				it('one() runs callbacks once, also from a map', () => {
					const { start } = setup(MARKUP);
					const s = start();
					let count = 0;
					s.one({ scroll: () => count++ });
					s.scroll();
					s.scroll();
					assert.equal(count, 1);
				});

				it('off() removes one callback, all callbacks of an event, or everything', () => {
					const { start } = setup(MARKUP);
					const s = start();
					let count = 0;
					const fn = () => count++;
					s.on('scroll load', fn);
					s.off('scroll', fn);
					s.scroll();
					assert.equal(count, 0);
					s.reload();
					assert.equal(count, 1);
					s.off();
					s.reload();
					assert.equal(count, 1);
				});

				it('triggers initialized, load, scroll and destroy', () => {
					const { start } = setup(MARKUP);
					const events = [];
					const record = function (name) { events.push(name); };
					const s = start(undefined, {}, { initialized: record, load: record, scroll: record, destroy: record });
					s.destroy();
					assert.deepEqual(events, ['scroll', 'load', 'initialized', 'destroy']);
				});
			});

			describe('reduced motion', () => {
				it('does not apply parallax and restores styles when motion is reduced', () => {
					const ctx = setup(MARKUP, { reducedMotion: false });
					ctx.start();
					assert.match(ctx.el('el').style.transform, /translateY/);
					ctx.window.setReducedMotion(true);
					ctx.window.Scrollax.instances[0].scroll();
					assert.equal(ctx.el('el').style.transform, '');
					assert.equal(ctx.el('el').style.opacity, '');
					ctx.window.setReducedMotion(false);
					ctx.window.Scrollax.instances[0].scroll();
					assert.match(ctx.el('el').style.transform, /translateY\(-100%\)/);
				});

				it('can be told to ignore the preference', () => {
					const ctx = setup(MARKUP, { reducedMotion: true });
					ctx.start(undefined, { respectReducedMotion: false });
					assert.match(ctx.el('el').style.transform, /translateY/);
				});
			});

			describe('performance trick', () => {
				it('freezes the frame content, but never the frame itself', () => {
					const markup = '<div id="frame"><div data-scrollax-parent="true"></div></div>';
					const { start, el, document, window } = setup(markup);
					start(el('frame'), { performanceTrick: true });
					el('frame').dispatchEvent(new window.Event('scroll'));
					assert.ok(el('frame').classList.contains('scrollax-performance'));
					const css = document.head.querySelector('style').textContent;
					const pointerRule = css.split('\n').find((rule) => rule.includes('pointer-events'));
					assert.ok(!/(^|,\s*)\.scrollax-performance\s*(,|\{)/.test(pointerRule), pointerRule);
				});

				it('injects no stylesheet when the trick is off', () => {
					const { start, document } = setup(MARKUP);
					start();
					assert.equal(document.head.querySelectorAll('style').length, 0);
				});
			});

			if (jquery) {
				describe('jQuery proxy', () => {
					it('creates instances and calls methods with arguments', () => {
						const { window } = setup(MARKUP);
						const $ = window.jQuery;
						$(window).Scrollax();
						const s = window.Scrollax.instances[0];
						$(window).Scrollax('set', 'offset', 100);
						assert.equal(s.options.offset, 100);
						$(window).Scrollax('reload');
					});

					it('updates options of an existing instance', () => {
						const { window } = setup(MARKUP);
						const $ = window.jQuery;
						$.Scrollax();
						$.Scrollax({ offset: 50 });
						assert.equal(window.Scrollax.instances.length, 1);
						assert.equal(window.Scrollax.instances[0].options.offset, 50);
					});

					it('can initialize again after destroy', () => {
						const { window } = setup(MARKUP);
						const $ = window.jQuery;
						$(window).Scrollax();
						$(window).Scrollax(false);
						assert.equal(window.Scrollax.instances.length, 0);
						$(window).Scrollax();
						assert.equal(window.Scrollax.instances.length, 1);
					});

					it('accepts jQuery objects as frames', () => {
						const { window, el } = setup('<div id="frame"></div>');
						const s = new window.Scrollax(window.jQuery('#frame')).init();
						assert.equal(s.frame, el('frame'));
					});
				});
			}
		});
	}
}

describe('server side rendering', () => {
	it('can be required without a window', () => {
		const Scrollax = require(path.join(__dirname, '..', 'scrollax.js'));
		assert.equal(typeof Scrollax, 'function');
		const s = new Scrollax();
		assert.equal(s.init(), s);
		assert.equal(s.initialized, false);
	});
});
