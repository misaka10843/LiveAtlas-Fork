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

<script setup lang="ts">
import {computed, onUnmounted, watch} from "vue";
import {useStore} from "@/store";
import {LiveAtlasTileLayerOptions} from "@/leaflet/tileLayer/LiveAtlasTileLayer";
import LiveAtlasLeafletMap from "@/leaflet/LiveAtlasLeafletMap";

const props = defineProps<{
	options: LiveAtlasTileLayerOptions;
	leaflet: LiveAtlasLeafletMap;
}>();

const store = useStore();

const active = computed(() => {
	const currentMap = store.state.currentMap;
	return currentMap && currentMap.name === props.options.name && currentMap.world.name === props.options.world.name;
});

const layer = store.state.currentMapProvider!.createTileLayer(Object.freeze(JSON.parse(JSON.stringify(props.options))));

const enableLayer = () => {
	console.log('Enabling TileLayer:', props.options.name);
	props.leaflet.addLayer(layer);
};

const disableLayer = () => {
	console.log('Disabling TileLayer:', props.options.name);
	layer.remove();
};

watch(active, (newValue, oldValue) => {
	console.log(`TileLayer ${props.options.name} active changed: ${oldValue} -> ${newValue}`);
	newValue ? enableLayer() : disableLayer();
});

if (active.value) {
	enableLayer();
}

onUnmounted(() => disableLayer());
</script>

<template>
	<!-- This component doesn't render anything -->
</template>
