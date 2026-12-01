# Events

You can register callbacks to Scrollax events in multiple ways.

Passing in a callbackMap on Scrollax object creation:

```js
var frame = new Scrollax('#frame', options, {
	load: fn,
	scroll: [fn1, fn2] // Multiple callbacks
}).init();
```

With `.on()`, `.one()` and `.off()` methods:

```js
var frame = new Scrollax('#frame', options);

// Register a callback to multiple events
frame.on('load scroll', fn);

// Register a callback that will be executed only once
frame.one('load', fn);

// Initiate Scrollax instance
frame.init();
```

Events via `jQuery.fn.scrollax`:

```js
$('#frame').Scrollax('on', 'load scroll', fn);
```

More usage examples can be found in the [on, one, and off methods documentation](Methods.md).

## Common arguments

#### this

The `this` value in all callbacks is the scrollax object triggering the event. With it you have access to all [Scrollax object properties](Properties.md).

#### 1st argument

All callbacks receive the event name as the first argument.

---

Example:

```js
scrollax.on('load', function (eventName) {
	console.log(eventName);    // 'load'
	console.log(this.parents); // Scrollax parents list
});
```

## Events

### initialized

Event triggered when Scrollax has been initiated.

Callback arguments:

1. **eventName** `String` Event name.

---

### load

Event triggered on first scrollax load, and on each `.reload()` method call.

Callback arguments:

1. **eventName** `String` Event name.

**NOTE**: The `this.parents` array in this event contains the parents list as it is after the reload. See [Properties](Properties.md) for its structure.

---

### scroll

Event triggered after the parallax styles have been updated, once per animation frame while the frame scrolls.

Callback arguments:

1. **eventName** `String` Event name.
2. **view** `Object` Visible area and scroll position of the frame: `{ width, height, left, top }`.

---

### destroy

Event triggered when Scrollax has been destroyed.

Callback arguments:

1. **eventName** `String` Event name.