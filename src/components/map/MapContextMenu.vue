<!--
  - Copyright 2022 James Lyne
  -
  - Licensed under the Apache License, Version 2.0 (the "License");
  - you may not use this file except in compliance with the License.
  - You may obtain a copy of the License at
  -
  - http://www.apache.org/licenses/LICENSE-2.0
  -
  - Unless required by applicable law or agreed to in writing, software
  - distributed under the License is distributed on an "AS IS" BASIS,
  - WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
  - See the License for the specific language governing permissions and
  - limitations under the License.
  -->

<template>
	<nav role="none" id="map-context-menu" ref="menuElement" :style="style" @keydown="handleKeydown">
		<ul class="menu" role="menu">
			<li role="none">
				<!--suppress HtmlUnknownAttribute -->
				<button type="button" role="menuitem" v-clipboard:copy="locationCopy"
                v-clipboard:success="copySuccess"
                v-clipboard:error="copyError">{{ locationLabel }}
				</button>
			</li>
			<li role="none">
				<!--suppress HtmlUnknownAttribute -->
				<button type="button" role="menuitem"
                v-clipboard:copy="url"
                v-clipboard:success="copySuccess"
                v-clipboard:error="copyError">{{ messageCopyLink }}
				</button>
			</li>
			<li role="none">
				<button type="button" role="menuitem" @click.prevent="pan">{{ messageCenterHere }}</button>
			</li>
			<WorldListItem v-if="currentMap && mapCount > 1" :world="currentMap.appendedWorld || currentMap.world" name="context"></WorldListItem>
		</ul>
	</nav>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, watch, CSSProperties, ref, nextTick} from "vue";
import {useI18n} from "vue-i18n";
import {LeafletMouseEvent} from "leaflet";
import {useStore} from "@/store";
import LiveAtlasLeafletMap from "@/leaflet/LiveAtlasLeafletMap";
import WorldListItem from "@/components/list/WorldListItem.vue";
import {clipboardError, clipboardSuccess, getUrlForLocation} from "@/util";
import {handleKeyboardEvent} from "@/util/events";

const props = defineProps<{
	leaflet: LiveAtlasLeafletMap;
}>();

const {t, te} = useI18n();
const store = useStore();
const event = ref<LeafletMouseEvent | null>(null);
const lastMouseMoveEvent = ref<LeafletMouseEvent | null>(null);

const messageCopyLink = computed(() => t('contextMenuCopyLink'));
const messageCenterHere = computed(() => t('contextMenuCenterHere'));

const menuElement = ref<HTMLElement | null>(null);
const menuVisible = computed(() => !!event.value);

const currentMap = computed(() => store.state.currentMap);
const currentWorld = computed(() => store.state.currentWorld);
const currentZoom = computed(() => store.state.currentZoom);
const mapCount = computed(() => {
	if (!currentMap.value) return 0;
	return currentMap.value.appendedWorld ?
		currentMap.value.appendedWorld.maps.size : currentMap.value.world.maps.size;
});

const worldDisplayName = computed(() => {
	if (!currentWorld.value) return '';
	const key = `worlds.${currentWorld.value.name.replace(/:/g, '_')}`;
	return te(key) ? t(key) : currentWorld.value.displayName;
});

const location = computed(() => {
	if (!event.value || !currentMap.value) return {x: 0, y: 0, z: 0};
	return currentMap.value.latLngToLocation(event.value.latlng, 64);
});

const locationLabel = computed(() => `X: ${Math.round(location.value.x)}, Z: ${Math.round(location.value.z)}`);
const locationCopy = computed(() => `${Math.round(location.value.x)}, ${Math.round(location.value.z)}`);

const url = computed(() => {
	if (!currentMap.value) return '';
	const currentUrl = new URL(window.location.href);
	currentUrl.hash = getUrlForLocation(currentMap.value, location.value, currentZoom.value);
	return currentUrl.toString();
});

const style = computed<CSSProperties>(() => {
	if (!event.value || !menuElement.value) {
		return {
			'visibility': 'hidden',
			'left': '-1000px',
		};
	}

	const x = Math.min(
		window.innerWidth - menuElement.value.offsetWidth - 10,
		event.value.originalEvent.clientX
	);
	const y = Math.min(
		window.innerHeight - menuElement.value.offsetHeight - 10,
		event.value.originalEvent.clientY
	);

	return {
		'transform': `translate(${x}px, ${y}px)`
	};
});

const closeContextMenu = () => { event.value = null; };

const handleEsc = (e: KeyboardEvent) => {
	if (e.key === "Escape" && menuVisible.value) {
		closeContextMenu();
	}
};

const handleKeydown = (e: KeyboardEvent) => {
	if (menuElement.value) {
		handleKeyboardEvent(e, Array.from(menuElement.value.querySelectorAll('button, input')));
	}
};

const focusFirstItem = () => {
	if (menuElement.value) {
		const firstItem = menuElement.value.querySelector('button');
		if (firstItem) firstItem.focus();
	}
};

const pan = () => {
	if (event.value) {
		props.leaflet.panTo(event.value.latlng);
		props.leaflet.getContainer().focus();
	}
};

const copySuccess = clipboardSuccess(store);
const copyError = clipboardError(store);

watch(event, value => {
	if (value) {
		props.leaflet.closePopup();
		nextTick(() => menuElement.value && focusFirstItem());
	}
});

const onLeafletContextMenu = (e: LeafletMouseEvent) => {
	if (e.originalEvent.target && (e.originalEvent.target as HTMLElement).closest('.leaflet-control')) {
		return;
	}
	e.originalEvent.stopImmediatePropagation();
	e.originalEvent.preventDefault();
	event.value = e;
};

const onLeafletMouseMove = (e: LeafletMouseEvent) => {
	lastMouseMoveEvent.value = e;
};

const onWindowContextMenu = (e: MouseEvent) => {
	if (e.target && e.target instanceof HTMLElement && e.target.classList.contains('leaflet-zoom-animated')) {
		e.preventDefault();
		e.stopImmediatePropagation();
		if (lastMouseMoveEvent.value) {
			event.value = lastMouseMoveEvent.value;
		}
	}
};

onMounted(() => {
	window.addEventListener('click', closeContextMenu);
	window.addEventListener('keyup', handleEsc);
	window.addEventListener('contextmenu', onWindowContextMenu);

	props.leaflet.on('movestart', closeContextMenu);
	props.leaflet.on('zoomstart', closeContextMenu);
	props.leaflet.on('contextmenu', onLeafletContextMenu);
	props.leaflet.on('mousemove', onLeafletMouseMove);
});

onUnmounted(() => {
	window.removeEventListener('click', closeContextMenu);
	window.removeEventListener('keyup', handleEsc);
	window.removeEventListener('contextmenu', onWindowContextMenu);

	props.leaflet.off('movestart', closeContextMenu);
	props.leaflet.off('zoomstart', closeContextMenu);
	props.leaflet.off('contextmenu', onLeafletContextMenu);
	props.leaflet.off('mousemove', onLeafletMouseMove);
});
</script>

<style lang="scss" scoped>
	#map-context-menu {
		position: fixed;
		z-index: 150;
		min-width: 15rem;
		max-width: 22.5rem;
		top: 0;
		left: 0;

		ul {
			background-color: var(--background-base);
			box-shadow: var(--box-shadow);
			color: var(--text-base);
			border-radius: var(--border-radius);
			padding: 0.5rem;
			position: relative;
			z-index: 1;

			.location-world {
				display: block;
				padding: 0.5rem 1rem;
				font-weight: bold;
				color: var(--text-muted);
			}
		}

		::v-deep(.world) {
			padding: 0.2rem 0 0.2rem 0.8rem;
			margin-bottom: 0;

			li {
				width: 2.8rem;
				height: 2.8rem;
			}
		}

		@media screen and (max-width: 767px) {
			bottom: 0.5rem;
			top: auto;
			left: 0;
			right: 0;
			margin: auto;
			width: 90vw;
			max-width: 40rem;
			overflow: auto;
			transform: none !important;

			&:before {
				content: '';
				position: fixed;
				top: auto;
				right: 0;
				bottom: 0;
				left: 0;
				display: block;
				height: 40rem;
				background-image: linear-gradient(0deg, var(--background-dark), transparent);
				z-index: -1;
			}
		}
	}
</style>
