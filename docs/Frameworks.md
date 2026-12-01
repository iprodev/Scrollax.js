# Using Scrollax with frameworks

Scrollax works with Vue, React, Svelte, Angular and other single page apps. jQuery is not needed. Keep three things in mind:

1. **Initialize after the elements are in the DOM**, in the mounted / effect hook of the component, never at import time.
2. **Call `.reload()` when parallax elements are added or removed**, for example after a route change or when a list renders new items. Scrollax looks for `data-scrollax-parent` and `data-scrollax` elements only when it loads.
3. **Destroy the instance when the component unmounts.** `.destroy()` removes the listeners and restores the original styles.

Importing Scrollax is safe during server side rendering (Nuxt, Next.js, SvelteKit, ...). It does nothing until it runs in a browser.

There is one instance per frame. Creating a second instance for the same frame returns the first one, so create the window instance once, in your layout or root component, and reload it when the page changes.

## Vue 3

```vue
<script setup>
import { onMounted, onBeforeUnmount, nextTick, watch } from 'vue';
import { useRoute } from 'vue-router';
import Scrollax from 'scrollax';

let scrollax = null;
const route = useRoute();

onMounted(() => {
	scrollax = new Scrollax().init();
});

// The new page is rendered on the next tick
watch(() => route.fullPath, () => nextTick(() => scrollax && scrollax.reload()));

onBeforeUnmount(() => {
	scrollax.destroy();
});
</script>

<template>
	<section data-scrollax-parent="true">
		<img src="hero.jpg" data-scrollax="properties: { translateY: '30%' }">
	</section>
</template>
```

With the Options API, use `mounted()`, `this.$nextTick()` and `beforeUnmount()` (`beforeDestroy()` in Vue 2) the same way.

## React

```jsx
import { useEffect } from 'react';
import Scrollax from 'scrollax';

export default function Hero() {
	useEffect(() => {
		const scrollax = new Scrollax().init();
		return () => scrollax.destroy();
	}, []);

	return (
		<section data-scrollax-parent="true">
			<img src="hero.jpg" data-scrollax="properties: { translateY: '30%' }" />
		</section>
	);
}
```

When the parallax elements depend on state, reload after they render:

```jsx
useEffect(() => {
	Scrollax.instances.forEach((instance) => instance.reload());
}, [items]);
```

With the Next.js App Router, put this code in a client component (`'use client'`).

## When the page scrolls inside a container

Many app layouts scroll an element (for example `<main style="overflow: auto">`) instead of the window. Scrollax only listens to the frame you give it, so pass that element:

```js
new Scrollax(document.querySelector('main')).init();
```

In React, use a ref: `new Scrollax(mainRef.current).init()`.

If parallax does not move at all, check which element actually scrolls. In the browser console, `document.scrollingElement.scrollTop` stays `0` when the window is not the one scrolling.
