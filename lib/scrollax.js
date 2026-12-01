/**
 *  _______ _______  ______  _____                _______ _     _
 *  |______ |       |_____/ |     | |      |      |_____|  \___/
 *  ______| |_____  |    \_ |_____| |_____ |_____ |     | _/   \_
 *
 *  Parallax Scrolling Library
 *  https://iprodev.github.io/Scrollax.js
 *
 *  @version:  2.0.0
 *  @released: December 1, 2026
 *
 *  @author:   iProDev (Hemn Chawroka)
 *             https://iprodev.com/
 *
 *  Licensed under the MIT license.
 *  https://opensource.org/licenses/MIT
 *
 */
/* global define, module, require */
(function (root, factory) {
	'use strict';
	if (typeof define === 'function' && define.amd) {
		// AMD
		define(['jquery'], function ($) {
			return factory(root, $);
		});
	} else if (typeof module === 'object' && module.exports) {
		// CommonJS, jQuery is optional
		var jq = null;
		try {
			jq = require('jquery');
		} catch (error) {
			jq = null;
		}
		module.exports = factory(root, jq);
	} else {
		// Browser global
		factory(root, root.jQuery);
	}
}(typeof window !== 'undefined' ? window : this, function (window, $) {
	'use strict';

	/**
	 * References.
	 */
	var document = window && window.document,
		ObjProto = Object.prototype,
		hasOwn = ObjProto.hasOwnProperty,
		objToString = ObjProto.toString,
		fnToString = Function.prototype.toString,
		objectCtorString = fnToString.call(Object),
		slice = Array.prototype.slice,

		namespace = 'Scrollax',
		dataName = 'scrollax',
		performanceClass = 'scrollax-performance',
		uid = 0,

		// Transform functions, with the unit used for plain numbers
		transformUnits = {
			translate: 'px', translateX: 'px', translateY: 'px', translateZ: 'px', translate3d: 'px',
			rotate: 'deg', rotateX: 'deg', rotateY: 'deg', rotateZ: 'deg',
			skew: 'deg', skewX: 'deg', skewY: 'deg',
			scale: '', scaleX: '', scaleY: '', scaleZ: '', scale3d: ''
		},

		// CSS properties that take plain numbers without a unit
		unitless = { opacity: 1, zIndex: 1, zoom: 1, fontWeight: 1, lineHeight: 1, order: 1, flexGrow: 1, flexShrink: 1 },

		// Numbers inside CSS values. Hex colors are matched only to keep them untouched.
		numberRegExp = /#[0-9a-f]+|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi,
		scaleRegExp = /^scale/,
		colorRegExp = /color$/i,

		// Shared state, created on first use
		support = null,
		motionQuery = null,
		performanceStyle = null,
		jQueries = [];

	// A jQuery factory without a window (server side rendering) is not usable
	if (!($ && $.fn)) {
		$ = null;
	}

	/**
	 * Scrollax
	 *
	 * @class
	 *
	 * @param {Mixed}  frame        Scrolling frame: window (default), selector, element or jQuery object.
	 * @param {Object} options      Options, see Scrollax.defaults.
	 * @param {Object} callbackMap  Callbacks to register before initialization.
	 */
	function Scrollax(frame, options, callbackMap) {
		if (!(this instanceof Scrollax)) {
			return new Scrollax(frame, options, callbackMap);
		}

		var self = this,
			existing;

		setup();
		frame = resolveFrame(frame);

		// The frame is missing: return an instance whose methods do nothing
		if (!frame) {
			warn('Frame is not available!');
			return inert(self, options);
		}

		// Reuse the existing instance instead of binding the frame twice
		existing = getInstance(frame);
		if (existing) {
			warn('Scrollax has been initialized for this frame!');
			return existing;
		}

		var o             = extend({}, Scrollax.defaults, options),
			parents       = [],
			callbacks     = {},
			tracked       = [],
			expando       = dataName + (++uid),
			frameIsWindow = isWindow(frame),
			horizontal    = false,
			reduced       = false,
			loadID        = 0,
			frameID       = 0,
			resizeID      = 0,
			freezeID      = 0,
			frozen        = null,
			layers        = [],
			layerID       = 0;

		// Expose variables
		self.frame       = frame;
		self.options     = o;
		self.parents     = parents;
		self.initialized = false;

		/**
		 * (Re)Loading function.
		 *
		 * Finds parents and parallax elements, then updates their styles.
		 *
		 * @return {Object}
		 */
		function load() {
			// Resolve the body on every load, the script may run before <body> exists
			var container        = frameIsWindow ? document.body : frame,
				parentSelector   = o.parentSelector || '[data-' + dataName + '-parent]',
				elementsSelector = o.elementsSelector || '[data-' + dataName + ']',
				elements, i, l;

			loadID++;
			parents.length = 0;
			horizontal = !!o.horizontal;

			if (container) {
				elements = find(container, parentSelector);
				for (i = 0, l = elements.length; i < l; i++) {
					parents.push(createParent(elements[i], parentSelector, elementsSelector));
				}
			}

			// Give back the original styles of elements that are no longer handled
			releaseUnused();

			if (o.performanceTrick) {
				injectPerformanceStyle();
			}
			else {
				unfreeze();
			}

			update();

			// Trigger :load event
			trigger('load');

			return self;
		}
		self.reload = load;

		/**
		 * Create a parent object with its parallax elements.
		 *
		 * @param {Element} element           Parent element.
		 * @param {String}  parentSelector    Selector of parents.
		 * @param {String}  elementsSelector  Selector of parallax elements.
		 *
		 * @return {Object}
		 */
		function createParent(element, parentSelector, elementsSelector) {
			var parent = {
					element: element,
					// Parent options come from data-scrollax-parent (data-scrollax is kept for backwards compatibility)
					options: extend({}, getInlineOptions(element, 'data-' + dataName), getInlineOptions(element, 'data-' + dataName + '-parent')),
					parallaxElements: [],
					ratio: null
				},
				children = find(element, elementsSelector),
				i, l, child, item;

			for (i = 0, l = children.length; i < l; i++) {
				child = children[i];

				// Nested parents: an element belongs to its closest parent only
				if (closest(child.parentNode, parentSelector, element) !== element) {
					continue;
				}

				item = getInlineOptions(child, 'data-' + dataName);
				item.element = child;
				parent.parallaxElements.push(item);
				getStore(child).seen = loadID;
			}

			return parent;
		}

		/**
		 * Update the parallax styles of all parents.
		 *
		 * All positions are read first and all styles are written afterwards,
		 * so the browser has to compute the layout only once per update.
		 *
		 * @return {Object}
		 */
		function update() {
			var view = getView(),
				l = parents.length,
				ratios = [],
				frameTop = 0,
				frameLeft = 0,
				changed = false,
				frameRect, rect, i;

			if (isMotionReduced()) {
				if (!reduced) {
					reduced = true;
					restoreAll();
				}
				trigger('scroll', view);
				return self;
			}
			reduced = false;

			if (l) {
				if (!frameIsWindow) {
					frameRect = frame.getBoundingClientRect();
					frameTop  = frameRect.top + frame.clientTop;
					frameLeft = frameRect.left + frame.clientLeft;
				}

				// Read
				for (i = 0; i < l; i++) {
					rect = parents[i].element.getBoundingClientRect();
					ratios[i] = getRatio({
						top: rect.top - frameTop,
						bottom: rect.bottom - frameTop,
						left: rect.left - frameLeft,
						right: rect.right - frameLeft
					}, view, getParentOffset(parents[i]), horizontal);
				}

				// Write, only for parents whose ratio has changed
				for (i = 0; i < l; i++) {
					if (parents[i].ratio !== ratios[i]) {
						parents[i].ratio = ratios[i];
						applyParent(parents[i]);
						changed = true;
					}
				}

				// Keep the layers while things move, drop them 200ms after the last change
				if (changed && layers.length) {
					clearTimeout(layerID);
					layerID = setTimeout(releaseLayers, 200);
				}
			}

			// Trigger :scroll event
			trigger('scroll', view);

			return self;
		}
		self.scroll = update;

		/**
		 * Schedule an update for the next animation frame.
		 *
		 * @return {Void}
		 */
		function requestUpdate() {
			if (!support.raf) {
				update();
			}
			else if (!frameID) {
				frameID = support.raf.call(window, function () {
					frameID = 0;
					update();
				});
			}
		}

		/**
		 * Frame scroll event handler.
		 *
		 * @return {Void}
		 */
		function onScroll() {
			if (o.performanceTrick) {
				freeze();
			}
			requestUpdate();
		}

		/**
		 * Window resize event handler.
		 *
		 * Positions are updated right away, the DOM is searched again once resizing stops.
		 *
		 * @return {Void}
		 */
		function onResize() {
			requestUpdate();
			clearTimeout(resizeID);
			resizeID = setTimeout(load, 150);
		}

		/**
		 * Visible area and scroll position of the frame.
		 *
		 * @return {Object}
		 */
		function getView() {
			var docEl;

			if (frameIsWindow) {
				docEl = document.documentElement;
				return {
					width: window.innerWidth || docEl.clientWidth,
					height: window.innerHeight || docEl.clientHeight,
					left: window.pageXOffset || docEl.scrollLeft || 0,
					top: window.pageYOffset || docEl.scrollTop || 0
				};
			}

			return {
				width: frame.clientWidth,
				height: frame.clientHeight,
				left: frame.scrollLeft,
				top: frame.scrollTop
			};
		}

		/**
		 * Offset of a parent, falling back to the global option.
		 *
		 * @param {Object} parent
		 *
		 * @return {Number}
		 */
		function getParentOffset(parent) {
			var value = parseFloat(hasOwn.call(parent.options, 'offset') ? parent.options.offset : o.offset);
			return isNaN(value) ? 0 : value;
		}

		/**
		 * Apply the parent ratio to all of its parallax elements.
		 *
		 * @param {Object} parent
		 *
		 * @return {Void}
		 */
		function applyParent(parent) {
			var items = parent.parallaxElements,
				i, l;

			for (i = 0, l = items.length; i < l; i++) {
				applyItem(items[i], parent.ratio);
			}
		}

		/**
		 * Style handler for a parallax element.
		 *
		 * @param {Object} item   Parallax element options.
		 * @param {Number} ratio  Parallax ratio between -1 and 1.
		 *
		 * @return {Void}
		 */
		function applyItem(item, ratio) {
			var element = item.element,
				properties = isPlainObject(item.properties) ? item.properties : (horizontal ? { translateX: '100%' } : { translateY: '100%' }),
				transformValue = '',
				composited = [],
				store, property, value;

			for (property in properties) {
				if (!hasOwn.call(properties, property)) {
					continue;
				}
				value = properties[property];

				if (hasOwn.call(transformUnits, property)) {
					value = scaleValue(value, ratio, scaleRegExp.test(property));
					if (typeof value === 'number') {
						value += transformUnits[property];
					}
					transformValue += (transformValue ? ' ' : '') + property + '(' + value + ')';
				}
				else if (property === 'opacity') {
					// Fades out towards both edges: 1 at rest, 1 - value at the edges
					value = parseFloat(value);
					if (!isNaN(value)) {
						writeStyle(element, property, round(within(1 - value * Math.abs(ratio), 0, 1)));
						composited.push('opacity');
					}
				}
				else if (colorRegExp.test(property)) {
					// Colors can not be scaled
					writeStyle(element, property, value);
				}
				else {
					value = scaleValue(value, ratio, false);
					if (typeof value === 'number') {
						value += unitless[property] ? '' : 'px';
					}
					writeStyle(element, property, value);
				}
			}

			if (transformValue) {
				writeStyle(element, support.transform, support.gpuHack + transformValue);
				composited.unshift('transform');
			}

			// Promote the element to its own layer only while it is moving.
			// The layer is dropped once scrolling stops, so text is drawn sharp again.
			if (support.willChange && composited.length) {
				store = getStore(element);
				if (!hasOwn.call(store.originals, 'willChange')) {
					store.originals.willChange = element.style.willChange;
				}
				if (Math.abs(ratio) < 1) {
					writeStyle(element, 'willChange', composited.join(', '));
					if (!store.layered) {
						store.layered = true;
						layers.push(element);
					}
				}
				else {
					writeStyle(element, 'willChange', store.originals.willChange);
				}
			}
		}

		/**
		 * Drop the GPU layers of elements that stopped moving.
		 *
		 * @return {Void}
		 */
		function releaseLayers() {
			var i, l, store;

			clearTimeout(layerID);
			for (i = 0, l = layers.length; i < l; i++) {
				store = layers[i][expando];
				if (store && store.layered) {
					store.layered = false;
					writeStyle(layers[i], 'willChange', store.originals.willChange);
				}
			}
			layers = [];
		}

		/**
		 * Style store of an element: original values and the last written values.
		 *
		 * @param {Element} element
		 *
		 * @return {Object}
		 */
		function getStore(element) {
			var store = element[expando];

			if (!store) {
				store = element[expando] = { originals: {}, written: {}, seen: 0 };
				tracked.push(element);
			}

			return store;
		}

		/**
		 * Write a style, keeping its original value and skipping unchanged values.
		 *
		 * @param {Element} element
		 * @param {String}  property
		 * @param {Mixed}   value
		 *
		 * @return {Void}
		 */
		function writeStyle(element, property, value) {
			var store = getStore(element);

			value = String(value);
			if (!hasOwn.call(store.originals, property)) {
				store.originals[property] = element.style[property];
			}
			if (store.written[property] !== value) {
				store.written[property] = value;
				element.style[property] = value;
			}
		}

		/**
		 * Restore the original styles of an element.
		 *
		 * @param {Element} element
		 *
		 * @return {Void}
		 */
		function restore(element) {
			var store = element[expando],
				property;

			if (!store) {
				return;
			}

			for (property in store.originals) {
				if (hasOwn.call(store.originals, property)) {
					element.style[property] = store.originals[property];
				}
			}

			try {
				delete element[expando];
			} catch (error) {
				element[expando] = undefined;
			}
		}

		/**
		 * Restore the elements that were not found by the last load.
		 *
		 * @return {Void}
		 */
		function releaseUnused() {
			var keep = [],
				i, l, element;

			for (i = 0, l = tracked.length; i < l; i++) {
				element = tracked[i];
				if (element[expando] && element[expando].seen === loadID) {
					keep.push(element);
				}
				else {
					restore(element);
				}
			}

			tracked = keep;
		}

		/**
		 * Restore all elements touched by this instance.
		 *
		 * @return {Void}
		 */
		function restoreAll() {
			var i, l;

			clearTimeout(layerID);
			layers = [];

			for (i = 0, l = tracked.length; i < l; i++) {
				restore(tracked[i]);
			}
			tracked = [];

			for (i = 0, l = parents.length; i < l; i++) {
				parents[i].ratio = null;
			}
		}

		/**
		 * Whether parallax should be disabled for users that prefer reduced motion.
		 *
		 * @return {Boolean}
		 */
		function isMotionReduced() {
			return !!(o.respectReducedMotion && motionQuery && motionQuery.matches);
		}

		/**
		 * Freeze pointer events and CSS animations while scrolling.
		 *
		 * @return {Void}
		 */
		function freeze() {
			var target = frameIsWindow ? document.body : frame;

			clearTimeout(freezeID);
			if (target && frozen !== target) {
				unfreeze();
				injectPerformanceStyle();
				target.classList.add(performanceClass);
				frozen = target;
			}
			freezeID = setTimeout(unfreeze, 100);
		}

		/**
		 * Remove the performance freeze.
		 *
		 * @return {Void}
		 */
		function unfreeze() {
			clearTimeout(freezeID);
			if (frozen) {
				frozen.classList.remove(performanceClass);
				frozen = null;
			}
		}

		/**
		 * Get the index of a parent in parents.
		 *
		 * @param {Mixed} parent  Parent element, jQuery object, selector or index.
		 *
		 * @return {Int}  Index, or -1 if not found.
		 */
		function getIndex(parent) {
			var i, l;

			if (parent == null) {
				return -1;
			}

			if (isNumeric(parent)) {
				parent = +parent;
				return parent >= 0 && parent < parents.length && parent % 1 === 0 ? parent : -1;
			}

			if (parent.jquery) {
				parent = parent[0];
			}

			for (i = 0, l = parents.length; i < l; i++) {
				if (typeof parent === 'string' ? matches(parents[i].element, parent) : parents[i].element === parent) {
					return i;
				}
			}

			return -1;
		}
		self.getIndex = getIndex;

		/**
		 * Trigger callbacks for event.
		 *
		 * @param  {String} name Event name.
		 * @param  {Mixed}  arg  Argument passed to callbacks.
		 *
		 * @return {Void}
		 */
		function trigger(name, arg) {
			var list = callbacks[name],
				i, l;

			if (list && list.length) {
				// Callbacks are executed from a copy to not break the execution queue
				// when one of the callbacks unbinds itself or triggers another event.
				list = list.slice();
				for (i = 0, l = list.length; i < l; i++) {
					list[i].call(self, name, arg);
				}
			}
		}

		/**
		 * Registers callbacks.
		 *
		 * @param  {Mixed} name  Event name, space separated event names, or callbacks map.
		 * @param  {Mixed} fn    Callback, or an array of callback functions.
		 *
		 * @return {Object}
		 */
		self.on = function (name, fn) {
			var names, key, i, l;

			if (name && typeof name === 'object') {
				for (key in name) {
					if (hasOwn.call(name, key)) {
						self.on(key, name[key]);
					}
				}
			}
			else if (isArray(fn)) {
				for (i = 0, l = fn.length; i < l; i++) {
					self.on(name, fn[i]);
				}
			}
			else if (typeof fn === 'function') {
				names = splitNames(name);
				for (i = 0, l = names.length; i < l; i++) {
					callbacks[names[i]] = callbacks[names[i]] || [];
					if (callbacks[names[i]].indexOf(fn) === -1) {
						callbacks[names[i]].push(fn);
					}
				}
			}

			return self;
		};

		/**
		 * Registers callbacks to be executed only once.
		 *
		 * @param  {Mixed} name  Event name, space separated event names, or callbacks map.
		 * @param  {Mixed} fn    Callback, or an array of callback functions.
		 *
		 * @return {Object}
		 */
		self.one = function (name, fn) {
			var key, i, l;

			if (name && typeof name === 'object') {
				for (key in name) {
					if (hasOwn.call(name, key)) {
						self.one(key, name[key]);
					}
				}
			}
			else if (isArray(fn)) {
				for (i = 0, l = fn.length; i < l; i++) {
					self.one(name, fn[i]);
				}
			}
			else if (typeof fn === 'function') {
				self.on(name, function proxy() {
					self.off(name, proxy);
					return fn.apply(self, arguments);
				});
			}

			return self;
		};

		/**
		 * Remove callbacks.
		 *
		 * @param  {Mixed} name  Event name(s) or callbacks map. Omit to remove every callback.
		 * @param  {Mixed} fn    Callback, or an array of callback functions. Omit to remove all callbacks of the event.
		 *
		 * @return {Object}
		 */
		self.off = function (name, fn) {
			var names, key, list, index, i, l;

			if (name && typeof name === 'object') {
				for (key in name) {
					if (hasOwn.call(name, key)) {
						self.off(key, name[key]);
					}
				}
				return self;
			}

			if (isArray(fn)) {
				for (i = 0, l = fn.length; i < l; i++) {
					self.off(name, fn[i]);
				}
				return self;
			}

			names = name == null ? objectKeys(callbacks) : splitNames(name);
			for (i = 0, l = names.length; i < l; i++) {
				list = callbacks[names[i]];
				if (!list) {
					continue;
				}
				if (fn === undefined) {
					list.length = 0;
				}
				else if ((index = list.indexOf(fn)) !== -1) {
					list.splice(index, 1);
				}
			}

			return self;
		};

		/**
		 * Updates a single or multiple option values and reloads.
		 *
		 * @param {Mixed} name  Name of the option that should be updated, or object that will extend the options.
		 * @param {Mixed} value New option value.
		 *
		 * @return {Object}
		 */
		self.set = function (name, value) {
			if (isPlainObject(name)) {
				extend(o, name);
			}
			else if (typeof name === 'string' && hasOwn.call(o, name)) {
				o[name] = value;
			}

			if (self.initialized) {
				load();
			}

			return self;
		};

		/**
		 * Destroys instance, restores the original styles and unbinds everything it created.
		 *
		 * @return {Object}
		 */
		self.destroy = function () {
			var instances = Scrollax.instances,
				i;

			// Unbind all events and stop pending work
			unbind(window, 'resize', onResize);
			unbind(frame, 'scroll', onScroll);
			unlisten(motionQuery, requestUpdate);
			if (frameID && support.caf) {
				support.caf.call(window, frameID);
			}
			frameID = 0;
			clearTimeout(resizeID);
			unfreeze();

			// Remove this instance from instances
			for (i = instances.length - 1; i >= 0; i--) {
				if (instances[i] === self) {
					instances.splice(i, 1);
				}
			}

			// Allow the jQuery proxy to initialize this frame again
			for (i = 0; i < jQueries.length; i++) {
				if (jQueries[i].data(frame, dataName) === self) {
					jQueries[i].removeData(frame, dataName);
				}
			}

			restoreAll();
			parents.length = 0;
			self.initialized = false;

			// Trigger :destroy event
			trigger('destroy');

			return self;
		};

		/**
		 * Initialize.
		 *
		 * @return {Object}
		 */
		self.init = function () {
			var other;

			if (self.initialized) {
				return self;
			}

			other = getInstance(frame);
			if (other) {
				warn('Scrollax has been initialized for this frame!');
				return other;
			}

			// Register callbacks map
			self.on(callbackMap);

			load();

			// Bind all events
			bind(window, 'resize', onResize);
			bind(frame, 'scroll', onScroll);
			listen(motionQuery, requestUpdate);

			// Add this instance to all instances
			Scrollax.instances.push(self);

			self.initialized = true;

			// Trigger :initialized event
			trigger('initialized');

			return self;
		};
	}

	/**
	 * Detect browser support once.
	 *
	 * @return {Void}
	 */
	function setup() {
		var style;

		if (support || !document) {
			return;
		}

		style = document.createElement('div').style;
		support = {
			transform: prefixed(style, 'transform') || 'transform',
			willChange: 'willChange' in style,
			raf: window.requestAnimationFrame,
			caf: window.cancelAnimationFrame
		};
		// Browsers without will-change get a GPU layer from a 3D transform
		support.gpuHack = !support.willChange && prefixed(style, 'perspective') ? 'translateZ(0) ' : '';

		motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
	}

	/**
	 * Supported, possibly prefixed, style property name.
	 *
	 * @param {Object} style
	 * @param {String} property
	 *
	 * @return {String|null}
	 */
	function prefixed(style, property) {
		var prefixes = ['', 'webkit'],
			i, name;

		for (i = 0; i < prefixes.length; i++) {
			name = prefixes[i] ? prefixes[i] + property.charAt(0).toUpperCase() + property.slice(1) : property;
			if (style[name] !== undefined) {
				return name;
			}
		}

		return null;
	}

	/**
	 * Turn the frame argument into a window or an element.
	 *
	 * @param {Mixed} frame
	 *
	 * @return {Mixed}  Window, element, or null.
	 */
	function resolveFrame(frame) {
		if (!document) {
			return null;
		}

		if (!frame) {
			return window;
		}

		if (typeof frame === 'string') {
			try {
				frame = document.querySelector(frame);
			} catch (error) {
				frame = $ ? $(frame)[0] : null;
			}
		}
		else if (frame.jquery || (typeof frame.length === 'number' && !frame.nodeType && !isWindow(frame))) {
			frame = frame[0];
		}

		if (frame === document || frame === document.documentElement) {
			return window;
		}

		return frame && (frame.nodeType === 1 || isWindow(frame)) ? frame : null;
	}

	/**
	 * Initialized instance of a frame.
	 *
	 * @param {Mixed} frame
	 *
	 * @return {Object|null}
	 */
	function getInstance(frame) {
		var instances = Scrollax.instances,
			i;

		for (i = 0; i < instances.length; i++) {
			if (instances[i] && instances[i].frame === frame) {
				return instances[i];
			}
		}

		return null;
	}

	/**
	 * Make an instance without a frame safe to use.
	 *
	 * @param {Object} self
	 * @param {Object} options
	 *
	 * @return {Object}
	 */
	function inert(self, options) {
		var noop = function () {
			return self;
		};

		self.frame = null;
		self.options = extend({}, Scrollax.defaults, options);
		self.parents = [];
		self.initialized = false;
		self.init = self.reload = self.scroll = self.destroy = self.set = self.on = self.one = self.off = noop;
		self.getIndex = function () {
			return -1;
		};

		return self;
	}

	/**
	 * Parallax ratio of a parent.
	 *
	 * -1 while entering from the far edge, 0 at the offset line, 1 once it has passed.
	 *
	 * @param {Object}  rect        Parent position relative to the frame.
	 * @param {Object}  view        Frame size.
	 * @param {Number}  offset      Offset of the target area.
	 * @param {Boolean} horizontal
	 *
	 * @return {Number}
	 */
	function getRatio(rect, view, offset, horizontal) {
		var near     = horizontal ? rect.left : rect.top,
			far      = horizontal ? rect.right : rect.bottom,
			size     = far - near,
			viewSize = horizontal ? view.width : view.height,
			ratio;

		if (near > offset) {
			ratio = viewSize > 0 ? -1 + (viewSize - near + offset) / viewSize : -1;
		}
		else {
			ratio = size > 0 ? (size - far + offset) / size : (near < offset ? 1 : 0);
		}

		return round(within(ratio, -1, 1));
	}

	/**
	 * Scale every number of a value by the ratio.
	 *
	 * @param {Mixed}   value
	 * @param {Number}  ratio
	 * @param {Boolean} isScale  Scale functions go from 1 at rest to the value at the edges.
	 *
	 * @return {Mixed}
	 */
	function scaleValue(value, ratio, isScale) {
		if (typeof value === 'number') {
			return round(isScale ? scaleFactor(value, ratio) : value * ratio);
		}

		return String(value).replace(numberRegExp, function (match) {
			if (match.charAt(0) === '#') {
				return match;
			}
			var number = parseFloat(match);
			return round(isScale ? scaleFactor(number, ratio) : number * ratio);
		});
	}

	function scaleFactor(value, ratio) {
		return 1 + (value - 1) * Math.abs(ratio);
	}

	function round(number) {
		return Math.round(number * 10000) / 10000;
	}

	/**
	 * Inject the stylesheet used by the performance trick.
	 *
	 * @return {Void}
	 */
	function injectPerformanceStyle() {
		var selector = '.' + performanceClass;

		if (performanceStyle || !document) {
			return;
		}

		performanceStyle = document.createElement('style');
		performanceStyle.appendChild(document.createTextNode(
			// The frame itself keeps its pointer events, otherwise it could not be scrolled anymore
			selector + ' *, ' + selector + ' *:before, ' + selector + ' *:after { pointer-events: none !important; }\n' +
			selector + ', ' + selector + ' *, ' + selector + ' *:before, ' + selector + ' *:after { -webkit-animation-play-state: paused !important; animation-play-state: paused !important; }'
		));
		(document.head || document.documentElement).appendChild(performanceStyle);
	}

	/**
	 * Get element inline options.
	 *
	 * Reads options like `data-scrollax="properties: { 'translateY': '200%' }"`.
	 * The value is parsed as a plain object literal and never executed as code.
	 *
	 * @param {Element} element
	 * @param {String}  attribute
	 *
	 * @return {Object}
	 */
	function getInlineOptions(element, attribute) {
		var data = element.getAttribute(attribute),
			value;

		if (data === null || !/\S/.test(data)) {
			return {};
		}

		try {
			value = parseLiteral(/^\s*\{/.test(data) ? data : '{' + data + '}');
		} catch (error) {
			// Flags like data-scrollax-parent="true" carry no options
			try {
				value = parseLiteral(data);
			} catch (ignore) {
				warn('Invalid ' + attribute + ' options "' + data + '": ' + error.message);
			}
		}

		return isPlainObject(value) ? value : {};
	}

	/**
	 * Parse a JavaScript object literal made of plain values only.
	 *
	 * Supports objects, arrays, single or double quoted strings, numbers,
	 * true, false, null and unquoted keys. Anything else throws a SyntaxError.
	 *
	 * @param {String} source
	 *
	 * @return {Mixed}
	 */
	function parseLiteral(source) {
		var index = 0,
			literals = { 'true': true, 'false': false, 'null': null },
			escapes = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' };

		function fail() {
			throw new SyntaxError('Unexpected ' + (index < source.length ? '"' + source.charAt(index) + '"' : 'end of input') + ' at position ' + index);
		}

		function peek() {
			while (index < source.length && /\s/.test(source.charAt(index))) {
				index++;
			}
			return source.charAt(index);
		}

		function expect(character) {
			if (peek() !== character) {
				fail();
			}
			index++;
		}

		function match(regExp) {
			var result = regExp.exec(source.slice(index));
			if (!result) {
				fail();
			}
			index += result[0].length;
			return result[0];
		}

		function parseString() {
			var quote = source.charAt(index++),
				result = '',
				character;

			while (index < source.length) {
				character = source.charAt(index++);

				if (character === quote) {
					return result;
				}

				if (character === '\\') {
					character = source.charAt(index++);
					if (character === 'u') {
						result += String.fromCharCode(parseInt(match(/^[0-9a-fA-F]{4}/), 16));
					}
					else {
						result += hasOwn.call(escapes, character) ? escapes[character] : character;
					}
				}
				else {
					result += character;
				}
			}

			fail();
		}

		function parseNumber() {
			return parseFloat(match(/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/));
		}

		function isQuote(character) {
			return character === '\'' || character === '"';
		}

		function isNumberStart(character) {
			return /[\d.+\-]/.test(character);
		}

		function parseKey() {
			var character = peek();
			return isQuote(character) ? parseString() : isNumberStart(character) ? String(parseNumber()) : match(/^[A-Za-z_$][\w$]*/);
		}

		function parseObject() {
			var result = {}, key, value;

			expect('{');
			while (peek() !== '}') {
				key = parseKey();
				expect(':');
				value = parseValue();
				if (key !== '__proto__') {
					result[key] = value;
				}
				if (peek() !== ',') {
					break;
				}
				index++;
			}
			expect('}');

			return result;
		}

		function parseArray() {
			var result = [];

			expect('[');
			while (peek() !== ']') {
				result.push(parseValue());
				if (peek() !== ',') {
					break;
				}
				index++;
			}
			expect(']');

			return result;
		}

		function parseValue() {
			var character = peek(), word;

			if (character === '{') {
				return parseObject();
			}
			if (character === '[') {
				return parseArray();
			}
			if (isQuote(character)) {
				return parseString();
			}
			if (isNumberStart(character)) {
				return parseNumber();
			}

			word = match(/^[A-Za-z_$][\w$]*/);
			if (!hasOwn.call(literals, word)) {
				index -= word.length;
				fail();
			}

			return literals[word];
		}

		var result = parseValue();
		if (peek()) {
			fail();
		}

		return result;
	}

	/**
	 * Find elements, with jQuery selector extensions when jQuery is available.
	 *
	 * @param {Element} container
	 * @param {String}  selector
	 *
	 * @return {Array}
	 */
	function find(container, selector) {
		try {
			return slice.call(container.querySelectorAll(selector));
		} catch (error) {
			if ($) {
				return $(container).find(selector).get();
			}
			warn('Invalid selector "' + selector + '"');
			return [];
		}
	}

	/**
	 * Whether an element matches a selector.
	 *
	 * @param {Element} element
	 * @param {String}  selector
	 *
	 * @return {Boolean}
	 */
	function matches(element, selector) {
		var fn = element.matches || element.webkitMatchesSelector || element.msMatchesSelector;

		try {
			return fn.call(element, selector);
		} catch (error) {
			return !!($ && $(element).is(selector));
		}
	}

	/**
	 * Closest element matching a selector, starting at node and not going above stop.
	 *
	 * @param {Node}    node
	 * @param {String}  selector
	 * @param {Element} stop
	 *
	 * @return {Element|null}
	 */
	function closest(node, selector, stop) {
		while (node && node.nodeType === 1) {
			if (matches(node, selector)) {
				return node;
			}
			if (node === stop) {
				break;
			}
			node = node.parentNode;
		}

		return null;
	}

	/**
	 * Shallow extend, own properties only. Undefined values are skipped like jQuery.extend does.
	 *
	 * @param {Object} target
	 *
	 * @return {Object}
	 */
	function extend(target) {
		var i, source, key;

		for (i = 1; i < arguments.length; i++) {
			source = arguments[i];
			if (!source) {
				continue;
			}
			for (key in source) {
				if (hasOwn.call(source, key) && key !== '__proto__' && source[key] !== undefined) {
					target[key] = source[key];
				}
			}
		}

		return target;
	}

	function isPlainObject(value) {
		var proto, Ctor;

		if (!value || objToString.call(value) !== '[object Object]') {
			return false;
		}

		proto = Object.getPrototypeOf(value);
		if (proto === null) {
			return true;
		}

		Ctor = hasOwn.call(proto, 'constructor') && proto.constructor;
		return typeof Ctor === 'function' && fnToString.call(Ctor) === objectCtorString;
	}

	function isArray(value) {
		return objToString.call(value) === '[object Array]';
	}

	function isNumeric(value) {
		return (typeof value === 'number' || typeof value === 'string') && value !== '' && !isNaN(value);
	}

	function isWindow(value) {
		return value != null && value === value.window;
	}

	function within(number, min, max) {
		return number < min ? min : number > max ? max : number;
	}

	function splitNames(name) {
		var names = String(name).split(/\s+/),
			result = [],
			i;

		for (i = 0; i < names.length; i++) {
			if (names[i]) {
				result.push(names[i]);
			}
		}

		return result;
	}

	function objectKeys(object) {
		var keys = [], key;

		for (key in object) {
			if (hasOwn.call(object, key)) {
				keys.push(key);
			}
		}

		return keys;
	}

	function bind(element, type, fn) {
		element.addEventListener(type, fn, false);
	}

	function unbind(element, type, fn) {
		element.removeEventListener(type, fn, false);
	}

	function listen(query, fn) {
		if (query) {
			if (query.addEventListener) {
				query.addEventListener('change', fn);
			}
			else if (query.addListener) {
				query.addListener(fn);
			}
		}
	}

	function unlisten(query, fn) {
		if (query) {
			if (query.removeEventListener) {
				query.removeEventListener('change', fn);
			}
			else if (query.removeListener) {
				query.removeListener(fn);
			}
		}
	}

	/**
	 * Send warning message to the browser.
	 *
	 * @param {String} message
	 *
	 * @return {Void}
	 */
	function warn(message) {
		var console = window && window.console;

		if (console && console.warn) {
			console.warn(namespace + ': ' + message);
		}
	}

	/**
	 * Register the jQuery plugin: $(frame).Scrollax() and $.Scrollax().
	 *
	 * Done automatically when jQuery is available while Scrollax loads.
	 *
	 * @param {Function} jq  jQuery.
	 *
	 * @return {Function} Scrollax.
	 */
	function useJQuery(jq) {
		if (!jq || !jq.fn) {
			return Scrollax;
		}

		if (!$) {
			$ = jq;
		}
		if (jQueries.indexOf(jq) === -1) {
			jQueries.push(jq);
		}

		jq.fn.Scrollax = function (options, callbackMap) {
			var hasOptions = isPlainObject(options),
				method, args;

			if (!hasOptions) {
				if (typeof options === 'string' || options === false) {
					method = options === false ? 'destroy' : options;
					args = slice.call(arguments, 1);
				}
				options = {};
			}

			// Apply to all elements
			return this.each(function (i, element) {
				var plugin = jq.data(element, dataName);

				if (method) {
					// Call method
					if (plugin && typeof plugin[method] === 'function') {
						plugin[method].apply(plugin, args);
					}
				}
				else if (plugin) {
					// Update an existing instance
					if (hasOptions) {
						plugin.set(options);
					}
					if (callbackMap) {
						plugin.on(callbackMap);
					}
				}
				else {
					// Create a new instance
					plugin = new Scrollax(element, options, callbackMap).init();
					if (plugin.initialized) {
						jq.data(element, dataName, plugin);
					}
				}
			});
		};

		jq.Scrollax = function (options, callbackMap) {
			return jq(window).Scrollax(options, callbackMap);
		};

		return Scrollax;
	}

	Scrollax.version = '2.0.0';
	Scrollax.instances = [];
	Scrollax.useJQuery = useJQuery;

	// Default options
	Scrollax.defaults = {
		horizontal:           false, // Enable for horizontal scrolling.
		offset:               0,     // Target area offset from start (top in vert., left in hor.).
		parentSelector:       null,  // Select only PARENTs that match this selector.
		elementsSelector:     null,  // Select only PARALLAX_ELEMENTS that match this selector.
		performanceTrick:     false, // Freeze CSS animations and pointer events while scrolling.
		respectReducedMotion: true   // Disable parallax when the user prefers reduced motion.
	};

	if ($) {
		useJQuery($);
	}

	// Expose the Scrollax
	if (document) {
		window.Scrollax = Scrollax;
	}

	return Scrollax;
}));
