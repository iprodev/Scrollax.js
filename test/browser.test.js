'use strict';

// Checks that need a real layout engine. They run in Chrome when it is installed
// (set CHROME_PATH to point at it), and are skipped otherwise.

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { builds, jqueries } = require('./helpers');

const chromePath = [
	process.env.CHROME_PATH,
	'/usr/bin/google-chrome',
	'/usr/bin/google-chrome-stable',
	'/usr/bin/chromium',
	'/usr/bin/chromium-browser',
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find((file) => file && fs.existsSync(file));

const CSS = '<style>body{margin:0} .p{height:600px;position:relative} .e{width:100px;height:50px}</style>';

describe('browser', { skip: chromePath ? false : 'Chrome not found, set CHROME_PATH' }, () => {
	let browser;

	before(async () => {
		const puppeteer = require('puppeteer-core');
		browser = await puppeteer.launch({ executablePath: chromePath, args: ['--no-sandbox'], headless: true });
	});

	after(async () => {
		if (browser) {
			await browser.close();
		}
	});

	async function open(body, { jquery = null, build = 'scrollax.min.js' } = {}) {
		const page = await browser.newPage();
		await page.setViewport({ width: 1000, height: 800 });
		await page.setContent('<!DOCTYPE html><html><head>' + CSS + '</head><body>' + body + '</body></html>');
		if (jquery) {
			await page.addScriptTag({ content: jquery });
		}
		await page.addScriptTag({ content: builds[build] });
		return page;
	}

	const nextFrames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

	for (const [jqName, jquery] of [['no jQuery', null], ['jQuery 3', jqueries['jQuery 3']]]) {
		it(`follows the scroll position with ${jqName}`, async () => {
			const page = await open(`<div style="height:800px"></div>
				<div class="p" data-scrollax-parent="true"><div class="e" id="el" data-scrollax="properties: { translateY: '100px' }"></div></div>
				<div style="height:3000px"></div>`, { jquery });
			await page.evaluate((useJQuery) => {
				if (useJQuery) {
					window.jQuery.Scrollax();
				} else {
					new Scrollax().init();
				}
			}, !!jquery);

			const transformAt = async (y) => {
				await page.evaluate((top) => window.scrollTo(0, top), y);
				await nextFrames(page);
				return page.evaluate(() => document.getElementById('el').style.transform);
			};

			// Parent top in the viewport = 800 - y. Entering: -1 + (800 - top) / 800
			assert.match(await transformAt(0), /translateY\(-100px\)/);
			assert.match(await transformAt(400), /translateY\(-50px\)/);
			assert.match(await transformAt(800), /translateY\(0px\)/);
			// Leaving: (600 - bottom) / 600 with bottom = 600 - (y - 800)
			assert.match(await transformAt(1100), /translateY\(50px\)/);
			assert.match(await transformAt(2000), /translateY\(100px\)/);
			await page.close();
		});
	}

	it('never mirrors or collapses scaled elements', async () => {
		const page = await open(`<div style="height:400px"></div>
			<div class="p" data-scrollax-parent="true"><div class="e" id="el" data-scrollax="properties: { scaleX: 2 }"></div></div>`);
		const matrix = await page.evaluate(() => {
			new Scrollax().init();
			return getComputedStyle(document.getElementById('el')).transform;
		});
		assert.equal(matrix, 'matrix(1.5, 0, 0, 1, 0, 0)');
		await page.close();
	});

	it('keeps a frame scrollable with the performance trick', async () => {
		const page = await open(`<div style="height:200px"></div>
			<div id="frame" style="height:400px;overflow:auto;position:relative">
				<div class="p" data-scrollax-parent="true"><div class="e" data-scrollax="properties: { translateY: '50%' }"></div></div>
				<div style="height:3000px"></div>
			</div><div style="height:3000px"></div>`);
		await page.evaluate(() => { new Scrollax('#frame', { performanceTrick: true }).init(); });
		await page.mouse.move(500, 400);
		for (let i = 0; i < 6; i++) {
			await page.mouse.wheel({ deltaY: 120 });
			await new Promise((resolve) => setTimeout(resolve, 40));
		}
		await new Promise((resolve) => setTimeout(resolve, 300));
		const result = await page.evaluate(() => ({ frame: document.getElementById('frame').scrollTop, page: window.scrollY }));
		assert.ok(result.frame > 500, 'frame.scrollTop = ' + result.frame);
		assert.equal(result.page, 0);
		await page.close();
	});

	it('turns parallax off and on with prefers-reduced-motion', async () => {
		const page = await open(`<div style="height:400px"></div>
			<div class="p" data-scrollax-parent="true"><div class="e" id="el" data-scrollax="properties: { translateY: '100%' }"></div></div>`);
		const transform = () => page.evaluate(() => document.getElementById('el').style.transform);

		await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
		await page.evaluate(() => { new Scrollax().init(); });
		assert.equal(await transform(), '');

		await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
		await nextFrames(page);
		assert.match(await transform(), /translateY\(-50%\)/);

		await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
		await nextFrames(page);
		assert.equal(await transform(), '');
		await page.close();
	});

	it('promotes elements to a layer only while they move', async () => {
		const page = await open(`<div class="p" data-scrollax-parent="true"><div class="e" id="el" data-scrollax="properties: { skewY: '10deg', opacity: 1 }">text</div></div>
			<div style="height:3000px"></div>`);
		await page.evaluate(() => { new Scrollax().init(); });
		const willChange = () => page.evaluate(() => document.getElementById('el').style.willChange);
		const scrollTo = async (y) => {
			await page.evaluate((top) => window.scrollTo(0, top), y);
			await nextFrames(page);
		};
		const idle = () => new Promise((resolve) => setTimeout(resolve, 400));

		await scrollTo(100);
		assert.equal(await willChange(), 'transform, opacity');

		// Scrolling stopped while the element is still in view: the layer is dropped so text is sharp
		await idle();
		assert.equal(await willChange(), '');

		await scrollTo(200);
		assert.equal(await willChange(), 'transform, opacity');

		// Out of range: no layer at all
		await scrollTo(2000);
		assert.equal(await willChange(), '');
		await page.close();
	});
});
