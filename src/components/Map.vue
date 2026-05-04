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
	<div ref="mapContainer" class="map" :style="{backgroundColor: mapBackground }" v-bind="$attrs" :aria-label="mapTitle">
		<template v-if="leaflet">
			<TileLayer v-for="[name, map] in maps" :key="`${map.world.name}_${name}`" :options="map" :leaflet="leaflet"></TileLayer>

			<TileLayerOverlay v-for="[name, overlay] in overlays" :key="`${currentMap!.world.name}_${currentMap!.name}_${name}`" :options="overlay" :leaflet="leaflet"></TileLayerOverlay>
			<PlayersLayer v-if="playerMarkersEnabled" :leaflet="leaflet"></PlayersLayer>
			<MarkerSetLayer v-for="[name, markerSet] in markerSets" :key="name" :markerSet="markerSet" :leaflet="leaflet"></MarkerSetLayer>

			<LogoControl v-for="logo in logoControls" :key="JSON.stringify(logo)" :options="logo" :leaflet="leaflet"></LogoControl>
			<CoordinatesControl v-if="coordinatesControlEnabled" :leaflet="leaflet"></CoordinatesControl>
			<LinkControl v-if="linkControlEnabled" :leaflet="leaflet"></LinkControl>
			<ClockControl v-if="clockControlEnabled" :leaflet="leaflet"></ClockControl>

			<LoginControl v-if="loginEnabled" :leaflet="leaflet"></LoginControl>
			<ChatControl v-if="chatBoxEnabled" :leaflet="leaflet"></ChatControl>
		</template>
	</div>

	<MapContextMenu v-if="contextMenuEnabled && leaflet" :leaflet="leaflet"></MapContextMenu>
</template>

<script setup lang="ts">
import {computed, ref, shallowRef, onMounted, onUnmounted, watch, nextTick} from "vue";
import {useI18n} from "vue-i18n";
import {CRS, LatLng, LatLngBounds, PanOptions, ZoomPanOptions} from 'leaflet';
import {LiveAtlasLocation, LiveAtlasPlayer, LiveAtlasMapViewTarget} from "@/index";
import {useStore} from '@/store';
import {MutationTypes} from "@/store/mutation-types";
import {ActionTypes} from "@/store/action-types";
import TileLayer from "@/components/map/layer/TileLayer.vue";
import PlayersLayer from "@/components/map/layer/PlayersLayer.vue";
import MarkerSetLayer from "@/components/map/layer/MarkerSetLayer.vue";
import CoordinatesControl from "@/components/map/control/CoordinatesControl.vue";
import ClockControl from "@/components/map/control/ClockControl.vue";
import LinkControl from "@/components/map/control/LinkControl.vue";
import ChatControl from "@/components/map/control/ChatControl.vue";
import LogoControl from "@/components/map/control/LogoControl.vue";
import LiveAtlasLeafletMap from "@/leaflet/LiveAtlasLeafletMap";
import {LoadingControl} from "@/leaflet/control/LoadingControl";
import MapContextMenu from "@/components/map/MapContextMenu.vue";
import LoginControl from "@/components/map/control/LoginControl.vue";
import TileLayerOverlay from "@/components/map/layer/TileLayerOverlay.vue";

const {t} = useI18n();
const store = useStore();
const mapContainer = ref<HTMLElement | null>(null);
const leaflet = shallowRef<LiveAtlasLeafletMap | undefined>(undefined);

// State & Computed
const markerSets = computed(() => store.state.markerSets);
const configuration = computed(() => store.state.configuration);
const playerMarkersEnabled = computed(() => store.getters.playerMarkersEnabled);
const coordinatesControlEnabled = computed(() => store.getters.coordinatesControlEnabled);
const clockControlEnabled = computed(() => store.getters.clockControlEnabled);
const linkControlEnabled = computed(() => store.state.components.linkControl);
const chatBoxEnabled = computed(() => store.state.components.chatBox);
const loginEnabled = computed(() => store.state.components.login);
const contextMenuEnabled = computed(() => !store.state.ui.disableContextMenu);
const logoControls = computed(() => store.state.components.logoControls);

const currentWorld = computed(() => store.state.currentWorld);
const currentMap = computed(() => store.state.currentMap);
const mapBackground = computed(() => store.getters.mapBackground);

const followTarget = computed(() => store.state.followTarget);
const viewTarget = computed(() => store.state.viewTarget);
const parsedUrl = computed(() => store.state.parsedUrl);
const mapTitle = computed(() => t('mapTitle'));

const maps = computed(() => store.state.currentWorld?.maps || new Map());
const overlays = computed(() => store.state.currentMap?.overlays || new Map());

// Scheduled view state
const scheduledView = ref<LiveAtlasMapViewTarget | null>(null);

// Methods
const handleKeydown = (e: KeyboardEvent) => {
	if (e.key === 'Escape' && leaflet.value) {
		e.preventDefault();
		leaflet.value.getContainer().focus();
	}
};

const setView = (target: LiveAtlasMapViewTarget) => {
	const currentWorldVal = store.state.currentWorld;
	const currentMapName = store.state.currentMap?.name;
	const targetWorld = target.location.world ? store.state.worlds.get(target.location.world) : currentWorldVal;

	if (!leaflet.value) {
		console.warn('Ignoring setView as leaflet not initialised');
		return;
	}

	if (!targetWorld) {
		console.warn(`Ignoring setView with unknown world ${target.location.world}`);
		return;
	}

	if ((targetWorld !== currentWorldVal) || (target.map && currentMapName !== target.map)) {
		const map = store.state.maps.get(`${targetWorld.name}_${target.map}`);
		const mapName = map ? map.name : targetWorld.maps.values().next().value.name;

		scheduledView.value = target;

		try {
			store.commit(MutationTypes.SET_CURRENT_MAP, {worldName: targetWorld.name, mapName});
		} catch (e) {
			console.warn(`Failed to handle map setView`, e);
			scheduledView.value = null;
		}
	} else {
		console.debug('Moving to', JSON.stringify(target));
		if (typeof target.zoom !== 'undefined') {
			leaflet.value.setZoom(target.zoom, target.options as ZoomPanOptions);
		}

		if ('min' in target.location) { // Bounds
			leaflet.value.fitBounds(new LatLngBounds(
				store.state.currentMap?.locationToLatLng(target.location.min) as LatLng,
				store.state.currentMap?.locationToLatLng(target.location.max) as LatLng,
			), target.options);
		} else { // Location
			const location = store.state.currentMap?.locationToLatLng(target.location) as LatLng;
			leaflet.value.panTo(location, target.options as PanOptions);
		}
	}
};

const updateFollow = (player: LiveAtlasPlayer, newFollow: boolean) => {
	const currentWorldVal = store.state.currentWorld;
	let map = undefined;

	if (player.hidden) {
		console.warn(`Cannot follow ${player.name}. Player is hidden from the map.`);
		return;
	}

	if (!currentWorldVal || currentWorldVal.name !== player.location.world || newFollow) {
		map = store.state.configuration.followMap;
	}

	setView({
		location: player.location,
		map,
		zoom: (newFollow) ? store.state.configuration.followZoom : undefined,
	});
};

// Watchers
watch(followTarget, (newValue, oldValue) => {
	if (newValue) {
		updateFollow(newValue, !oldValue || newValue.name !== oldValue.name);
	}
}, { deep: true });

watch(viewTarget, (newValue) => {
	if (newValue) {
		if (currentWorld.value && newValue.location.world === currentWorld.value.name) {
			store.commit(MutationTypes.CLEAR_VIEW_TARGET, undefined);
		}
		setView(newValue);
	}
}, { deep: true });

watch(currentMap, (newValue, oldValue) => {
	if (newValue) {
		store.state.currentMapProvider!.populateMap(newValue);

		if (leaflet.value) {
			let target = scheduledView.value;

			if (!target && oldValue) {
				target = {location: oldValue.latLngToLocation(leaflet.value.getCenter(), 64) as LiveAtlasLocation};
			} else if (!target) {
				target = {location: {x: 0, y: 0, z: 0} as LiveAtlasLocation};
			}

			target.options = {
				animate: false,
				noMoveStart: false,
			};

			setView(target);
			scheduledView.value = null;
		}
	}
});

watch(currentWorld, (newValue, oldValue) => {
	if (newValue) {
		store.state.currentMapProvider!.populateWorld(newValue);
		let target = scheduledView.value || {} as LiveAtlasMapViewTarget;

		if (store.state.followTarget && store.state.followTarget.location.world === newValue.name) {
			return;
		} else if (store.state.viewTarget && store.state.viewTarget.location.world === newValue.name) {
			store.commit(MutationTypes.CLEAR_VIEW_TARGET, undefined);
			return;
		} else if (store.state.parsedUrl?.location) {
			target.location = store.state.parsedUrl.location;
			if (!oldValue) {
				if (typeof store.state.parsedUrl?.zoom !== 'undefined') {
					target.zoom = store.state.parsedUrl?.zoom;
				} else if (typeof store.state.currentMap?.defaultZoom !== 'undefined') {
					target.zoom = store.state.currentMap?.defaultZoom;
				} else {
					target.zoom = store.state.configuration.defaultZoom;
				}
			}
			store.commit(MutationTypes.CLEAR_PARSED_URL, undefined);
		} else {
			target.location = store.state.currentMap?.center || newValue.center;
		}

		if (target.zoom == null) {
			if (typeof store.state.currentMap?.defaultZoom !== 'undefined') {
				target.zoom = store.state.currentMap?.defaultZoom;
			} else {
				target.zoom = store.state.configuration.defaultZoom;
			}
		}

		scheduledView.value = target;
	}
});

watch(parsedUrl, (newValue) => {
	if (!newValue || !currentMap.value || !leaflet.value) {
		return;
	}

	setView({
		location: {...newValue.location, world: newValue.world},
		map: newValue.map,
		zoom: newValue.zoom,
		options: {
			animate: false,
			noMoveStart: true,
		}
	});
}, { deep: true });

// Lifecycle
onMounted(() => {
	leaflet.value = new LiveAtlasLeafletMap(mapContainer.value!, Object.freeze({
		zoom: configuration.value.defaultZoom,
		center: new LatLng(0, 0),
		fadeAnimation: false,
		zoomAnimation: true,
		zoomControl: true,
		preferCanvas: true,
		attributionControl: false,
		crs: CRS.Simple,
		worldCopyJump: false,
	})) as LiveAtlasLeafletMap;

	window.addEventListener('keydown', handleKeydown);

	leaflet.value.createPane('vectors');
	leaflet.value.addControl(new LoadingControl({
		position: 'topleft',
		delayIndicator: 500,
	}));

	leaflet.value.on('moveend', () => {
		if (currentMap.value && leaflet.value) {
			store.commit(MutationTypes.SET_CURRENT_LOCATION, currentMap.value
				.latLngToLocation(leaflet.value.getCenter(), 64));
		}
	});

	leaflet.value.on('zoomend', () => {
		if (leaflet.value) {
			store.commit(MutationTypes.SET_CURRENT_ZOOM, leaflet.value.getZoom());
		}
	});

	// Trigger initial map load if currentMap is already set
	if (currentMap.value) {
		store.state.currentMapProvider!.populateMap(currentMap.value);
	}
});

onUnmounted(() => {
	window.removeEventListener('keydown', handleKeydown);
	if (leaflet.value) {
		leaflet.value.remove();
	}
});
</script>

<style lang="scss" scoped>
	@use '../scss/mixins' as *;

	.map {
		width: 100%;
		height: 100%;
		background: transparent;
		z-index: 0;
		cursor: default;
		box-sizing: border-box;
		position: relative;

/* &:focus:before {
			content: '';
			position: absolute;
			top: 0;
			right: 0;
			bottom: 0;
			left: 0;
			border: 0.2rem solid var(--outline-focus);
			display: block;
			z-index: 2000;
			pointer-events: none;
		} */

		@include focus-reset {
			&:before {
				content: none;
			}
		}
	}
</style>
