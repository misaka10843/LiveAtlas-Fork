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
import {computed, ref, onMounted, onUnmounted, watch} from "vue";
import {LayerGroup, Popup} from 'leaflet';
import {LiveAtlasChat, LiveAtlasPlayer} from "@/index";
import {useStore} from "@/store";
import {PlayerMarker} from "@/leaflet/marker/PlayerMarker";

const props = defineProps<{
	player: LiveAtlasPlayer;
	layerGroup: LayerGroup;
}>();

const store = useStore();
const componentSettings = computed(() => store.state.components.players.markers);
const currentMap = computed(() => store.state.currentMap);
const currentWorld = computed(() => store.state.currentWorld);
const chatBalloonsEnabled = computed(() => store.state.components.chatBalloons);

let chatBalloonCutoff = 0;
const markerVisible = ref(false);
const chatBalloonVisible = ref(false);
const chatBalloonTimeout = ref<null | ReturnType<typeof setTimeout>>(null);

const marker = new PlayerMarker(props.player, {
	compact: store.state.ui.compactPlayerMarkers,
	imageSize: componentSettings.value!.imageSize,
	showHealth: componentSettings.value!.showHealth,
	showArmor: componentSettings.value!.showArmor,
	showYaw: componentSettings.value!.showYaw,
	pane: 'players',
});

const chatBalloon = new Popup({
	autoClose: false,
	autoPan: false,
	keepInView: false,
	closeButton: false,
	closeOnEscapeKey: false,
	closeOnClick: false,
	className: 'leaflet-popup--chat',
	minWidth: 0,
});

const playerChat = computed(() => {
	const messages: LiveAtlasChat[] = [];
	if (!chatBalloonsEnabled.value) return messages;

	for (const message of store.state.chat.messages) {
		if (message.timestamp <= chatBalloonCutoff) break;
		if (messages.length === 5) break;
		if (message.type === 'chat' && message.playerAccount === props.player.name) {
			messages.push(message);
		}
	}

	if (!messages.length && store.state.chat.messages.length) {
		chatBalloonCutoff = store.state.chat.messages[0].timestamp;
	}
	return messages;
});

const closeChatBalloon = () => {
	props.layerGroup.removeLayer(chatBalloon);
	chatBalloonVisible.value = false;
	if (playerChat.value[0]) {
		chatBalloonCutoff = playerChat.value[0].timestamp;
	}
};

const updateChatBalloon = () => {
	const content = playerChat.value.reduceRight<string>((previousValue, currentValue) => {
		const span = document.createElement('span');
		span.appendChild(document.createTextNode(currentValue.message || ''));
		return previousValue + span.outerHTML;
	}, '');

	if (content != chatBalloon.getContent() || !chatBalloonVisible.value) {
		chatBalloon.setContent(content);

		if (!chatBalloonVisible.value) {
			props.layerGroup.addLayer(chatBalloon);
			chatBalloonVisible.value = true;
			chatBalloonCutoff = playerChat.value[playerChat.value.length - 1].timestamp - 1;
		}

		if (chatBalloonTimeout.value) {
			clearTimeout(chatBalloonTimeout.value);
		}
		chatBalloonTimeout.value = setTimeout(() => closeChatBalloon(), 8000);
	}
};

const enableLayer = () => {
	if (currentMap.value && !markerVisible.value) {
		const latLng = currentMap.value.locationToLatLng(props.player.location);
		props.layerGroup.addLayer(marker);
		marker.setLatLng(latLng);
		chatBalloon.setLatLng(latLng);
		markerVisible.value = true;
		chatBalloonCutoff = new Date().getTime();
	}
};

const disableLayer = () => {
	if (markerVisible.value) {
		props.layerGroup.removeLayer(marker);
		props.layerGroup.removeLayer(chatBalloon);
		markerVisible.value = false;
		closeChatBalloon();
		if (chatBalloonTimeout.value) {
			clearTimeout(chatBalloonTimeout.value);
		}
	}
};

// Watchers
watch(() => props.player, (newValue) => {
	if (currentMap.value && currentWorld.value && newValue.location.world === currentWorld.value.name) {
		if (!markerVisible.value) {
			enableLayer();
		} else {
			const latLng = currentMap.value.locationToLatLng(newValue.location);
			marker.setLatLng(latLng);
			chatBalloon.setLatLng(latLng);
		}
	} else if (markerVisible.value) {
		disableLayer();
	}
}, { deep: true });

watch(playerChat, (newValue) => {
	if (chatBalloonsEnabled.value && markerVisible.value && newValue.length) {
		updateChatBalloon();
	}
});

watch(currentWorld, (newValue) => {
	if (newValue && newValue.name === props.player.location.world) {
		enableLayer();
	} else if (markerVisible.value) {
		disableLayer();
	}
});

watch(currentMap, (newValue) => {
	if (newValue) {
		const latLng = newValue.locationToLatLng(props.player.location);
		marker.setLatLng(latLng);
		chatBalloon.setLatLng(latLng);
	}
});

onMounted(() => {
	if (currentMap.value && currentWorld.value && currentWorld.value.name === props.player.location.world) {
		enableLayer();
	}
});

onUnmounted(() => disableLayer());
</script>

<template>
	<!-- No template -->
</template>
