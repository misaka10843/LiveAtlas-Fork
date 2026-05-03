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
	<MapMarkers :layer-group="layerGroup" :set="markerSet"></MapMarkers>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, watch} from "vue";
import {LiveAtlasMarkerSet} from "@/index";
import {useStore} from "@/store";
import LiveAtlasLeafletMap from "@/leaflet/LiveAtlasLeafletMap";
import LiveAtlasLayerGroup from "@/leaflet/layer/LiveAtlasLayerGroup";
import MapMarkers from "@/components/map/marker/MapMarkers.vue";

const props = defineProps<{
	leaflet: LiveAtlasLeafletMap;
	markerSet: LiveAtlasMarkerSet;
}>();

const store = useStore();

const markerSettings = computed(() => store.state.components.markers);

const layerGroup = new LiveAtlasLayerGroup({
	id: props.markerSet.id,
	minZoom: props.markerSet.minZoom,
	maxZoom: props.markerSet.maxZoom,
	showLabels: props.markerSet.showLabels || store.state.components.markers.showLabels,
	priority: props.markerSet.priority,
});

watch(() => props.markerSet, (newValue) => {
	if (newValue && layerGroup) {
		layerGroup.update({
			id: props.markerSet.id,
			minZoom: props.markerSet.minZoom,
			maxZoom: props.markerSet.maxZoom,
			showLabels: props.markerSet.showLabels || store.state.components.markers.showLabels,
			priority: props.markerSet.priority,
		});

		if (newValue.hidden) {
			props.leaflet.getLayerManager()
				.addHiddenLayer(layerGroup, newValue.label, props.markerSet.priority);
		} else {
			props.leaflet.getLayerManager()
				.addLayer(layerGroup, true, newValue.label, props.markerSet.priority);
		}
	}
}, { deep: true });

onMounted(() => {
	if (props.markerSet.hidden) {
		props.leaflet.getLayerManager()
			.addHiddenLayer(layerGroup, props.markerSet.label, props.markerSet.priority);
	} else {
		props.leaflet.getLayerManager()
			.addLayer(layerGroup, true, props.markerSet.label, props.markerSet.priority);
	}
});

onUnmounted(() => {
	props.leaflet.getLayerManager().removeLayer(layerGroup);
});
</script>
