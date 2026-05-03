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
	<Map></Map>
	<ChatBox v-if="chatBoxEnabled" v-show="chatBoxEnabled && chatVisible"></ChatBox>
	<LoginModal v-if="loginEnabled" v-show="loginModalVisible" :required="loginRequired"></LoginModal>
	<Sidebar></Sidebar>
	<notifications position="bottom center" :speed="250" :max="3" :ignoreDuplicates="true" classes="notification" />
</template>

<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {notify} from "@kyvg/vue3-notification";
import {LiveAtlasServerDefinition, LiveAtlasUIElement} from "@/index";
import {useStore} from "@/store";
import {MutationTypes} from "@/store/mutation-types";
import {ActionTypes} from "@/store/action-types";
import Map from './components/Map.vue';
import Sidebar from './components/Sidebar.vue';
import ChatBox from './components/ChatBox.vue';
import {parseUrl} from '@/util';
import {hideSplash, showSplash, showSplashError} from '@/util/splash';
import LoginModal from "@/components/login/LoginModal.vue";
import {clearPlayerImageCache} from "@/util/images";

const store = useStore();
let loadingTimeout: null | ReturnType<typeof setTimeout> = null;

const title = computed(() => store.getters.pageTitle);
const currentUrl = computed(() => store.getters.url);
const currentServer = computed(() => store.state.currentServer);
const configurationHash = computed(() => store.state.configurationHash);
const chatBoxEnabled = computed(() => store.state.components.chatBox);
const chatVisible = computed(() => store.state.ui.visibleElements.has('chat'));
const playerImageUrl = computed(() => store.state.components.players.imageUrl);

const loggedIn = computed(() => store.state.loggedIn);
const loginRequired = computed(() => store.state.loginRequired);
const loginEnabled = computed(() => store.getters.loginEnabled);

const loginModalVisible = computed(() => store.state.ui.visibleModal === 'login'
	&& (!loginRequired.value || !store.state.ui.visibleElements.has('maps')));

const loading = ref(false);
const loadingAttempts = ref(0);

const loadConfiguration = async () => {
	try {
		clearTimeout(Number(loadingTimeout));
		showSplash(!loadingAttempts.value);
		loading.value = true;

		await store.dispatch(ActionTypes.LOAD_CONFIGURATION, undefined);
		await store.dispatch(ActionTypes.START_UPDATES, undefined);

		requestAnimationFrame(() => {
			hideSplash();
			const mapEl = document.getElementById('#app');
			if (mapEl) {
				(mapEl as HTMLElement).focus();
			}
		});
	} catch (e: any) {
		if (!(e instanceof DOMException && e.name === 'AbortError') && !loginRequired.value) {
			const errorMsg = `Failed to load server configuration for '${store.state.currentServer!.id}'`;
			console.error(`${errorMsg}:`, e);
			showSplashError(`${errorMsg}\n${e}`, false, ++loadingAttempts.value);

			clearTimeout(Number(loadingTimeout));
			loadingTimeout = setTimeout(() => loadConfiguration(), 1000);
		}
	} finally {
		loading.value = false;
	}
};

const handleUrl = () => {
	const url = new URL(window.location.href);
	const parsed = parseUrl(url);

	if (parsed) {
		if (parsed.legacy) {
			url.searchParams.delete('worldname');
			url.searchParams.delete('world');
			url.searchParams.delete('mapname');
			url.searchParams.delete('x');
			url.searchParams.delete('y');
			url.searchParams.delete('z');
			url.searchParams.delete('zoom');
			history.replaceState({}, '', url.toString());
		}
		store.commit(MutationTypes.SET_PARSED_URL, parsed);
	}
};

const onResize = () => {
	store.commit(MutationTypes.SET_SCREEN_SIZE, {width: window.innerWidth, height: window.innerHeight});
};

const onKeydown = (e: KeyboardEvent) => {
	if (!e.ctrlKey || !e.shiftKey) return;

	let element: LiveAtlasUIElement;
	if (store.state.ui.visibleModal && (!loginRequired.value || e.key !== 'M')) return;

	switch (e.key) {
		case 'M': element = 'maps'; break;
		case 'I': element = 'markers'; break;
		case 'C': element = 'chat'; break;
		case 'P': element = 'players'; break;
		case 'L': element = 'layers'; break;
		default: return;
	}

	e.preventDefault();
	store.commit(MutationTypes.TOGGLE_UI_ELEMENT_VISIBILITY, element);
};

// Watchers
watch(title, (newTitle) => document.title = newTitle);
watch(currentUrl, (url) => window.history.replaceState({}, '', url));

watch(currentServer, (newServer?: LiveAtlasServerDefinition) => {
	if (!newServer) return;
	clearPlayerImageCache();
	loadingAttempts.value = 0;
	window.history.replaceState({}, '', newServer.id);
	loadConfiguration();
}, { deep: true });

watch(configurationHash, async (newHash, oldHash) => {
	if (newHash && oldHash) {
		await loadConfiguration();
	}
});

watch(loggedIn, async () => {
	if (!loading.value) {
		console.log('Login state changed. Reloading configuration');
		await loadConfiguration();
	}
});

watch(loginRequired, (newValue) => {
	if (newValue) {
		store.commit(MutationTypes.SET_UI_ELEMENT_VISIBILITY, {
			element: 'maps',
			state: false,
		});
		store.dispatch(ActionTypes.LOGIN, null);
		notify('Login required');
		showSplashError('Login required', true, 1);
	} else {
		store.commit(MutationTypes.HIDE_UI_MODAL, 'login');
	}
});

watch(playerImageUrl, () => {
	clearPlayerImageCache();
});

// Init
handleUrl();
onResize();

onMounted(() => {
	window.addEventListener('resize', onResize);
	window.addEventListener('keydown', onKeydown);
	window.addEventListener('hashchange', handleUrl);
	loadConfiguration();
});

onBeforeUnmount(() => {
	store.dispatch(ActionTypes.STOP_UPDATES, undefined);
	clearTimeout(Number(loadingTimeout));
	window.removeEventListener('resize', onResize);
	window.removeEventListener('keydown', onKeydown);
	window.removeEventListener('hashchange', handleUrl);
});
</script>
