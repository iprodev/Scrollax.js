'use strict';

const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const builds = {
	'scrollax.js': read('scrollax.js'),
	'scrollax.min.js': read('scrollax.min.js')
};

const jqueries = {
	'no jQuery': null,
	'jQuery 3': read('node_modules/jquery/dist/jquery.js'),
	'jQuery 4': read('node_modules/jquery4/dist/jquery.js')
};

// The viewport is 1000x800 and not scrolled. Element rects come from `rects`, by id.
// A parent at top 400 gives a ratio of -0.5 (entering), at top 0 a ratio of 0 (rest).
function createWindow(markup, options) {
	options = options || {};
	const warnings = [];
	const virtualConsole = new VirtualConsole();
	virtualConsole.on('warn', (message) => warnings.push(String(message)));
	virtualConsole.on('jsdomError', () => {});

	const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', {
		runScripts: 'outside-only',
		pretendToBeVisual: true,
		virtualConsole
	});
	const window = dom.window;
	const document = window.document;
	const rects = Object.assign({ parent: { top: 400, height: 600 } }, options.rects);

	Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
	Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
	window.Element.prototype.getBoundingClientRect = function () {
		const r = rects[this.id] || { top: 0, height: 0 };
		const left = r.left || 0;
		const width = r.width === undefined ? 1000 : r.width;
		return { top: r.top, bottom: r.top + r.height, left, right: left + width, width, height: r.height };
	};

	if (options.reducedMotion !== undefined) {
		const listeners = [];
		const query = {
			matches: options.reducedMotion,
			addEventListener: (type, fn) => listeners.push(fn),
			removeEventListener: (type, fn) => listeners.splice(listeners.indexOf(fn), 1)
		};
		window.matchMedia = () => query;
		window.setReducedMotion = (value) => {
			query.matches = value;
			listeners.slice().forEach((fn) => fn({ matches: value }));
		};
	}

	if (options.bodyLater) {
		document.documentElement.removeChild(document.body);
	} else {
		document.body.innerHTML = markup;
	}

	return {
		window,
		document,
		warnings,
		rects,
		el: (id) => document.getElementById(id),
		addBody() {
			const body = document.createElement('body');
			body.innerHTML = markup;
			document.documentElement.appendChild(body);
		},
		load(build, jquery) {
			if (jquery) {
				window.eval(jquery);
			}
			window.eval(builds[build]);
			return window.Scrollax;
		}
	};
}

const PARENT = (props, parentAttr = 'true') =>
	`<div id="parent" data-scrollax-parent="${parentAttr}"><div id="el" data-scrollax="properties: ${props}"></div></div>`;

const MARKUP = PARENT(`{ 'translateY': '200%', 'opacity': 1.5 }`);

module.exports = { builds, jqueries, createWindow, PARENT, MARKUP };
