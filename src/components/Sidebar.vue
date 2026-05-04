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
	<section class="sidebar" role="none" ref="sidebarElement">
		<header class="sidebar__buttons">
			<button v-if="mapCount > 1 || serverCount > 1" type="button"
              class="button--maps" data-section="maps"
              :title="mapCount > 1 ? messageWorlds : messageServers"
              :aria-label="mapCount > 1 ? messageWorlds : messageServers"
              :aria-expanded="mapsVisible"
              @click="handleSectionClick" @keydown="handleSectionKeydown">
				<SvgIcon :name="mapCount > 1 ? 'maps' : 'servers'"></SvgIcon>
			</button>
			<button v-if="markerUIEnabled" type="button"
              class="button--markers" data-section="markers"
              :title="messageMarkers"
              :aria-label="messageMarkers"
              :aria-expanded="markersVisible"
              @click="handleSectionClick" @keydown="handleSectionKeydown">
				<SvgIcon name="marker_point"></SvgIcon>
			</button>
			<button v-if="playerMakersEnabled" type="button"
              class="button--players" data-section="players"
              :title="messagePlayers" :aria-label="messagePlayers" :aria-expanded="playersVisible"
              @click="handleSectionClick" @keydown="handleSectionKeydown">
				<SvgIcon name="players"></SvgIcon>
			</button>
		</header>
		<div class="sidebar__content" @keydown="handleSidebarKeydown">
			<ServersSection v-if="serverCount > 1" :hidden="!mapsVisible"></ServersSection>
			<WorldsSection v-if="mapCount > 1" :hidden="!mapsVisible"></WorldsSection>
			<MarkersSection v-if="previouslyVisible.has('markers')" :hidden="!markersVisible"></MarkersSection>
			<PlayersSection v-if="playerMakersEnabled && previouslyVisible.has('players')" :hidden="!playersVisible"></PlayersSection>
			<FollowTargetSection v-if="following" :hidden="!followVisible" :target="following"></FollowTargetSection>
		</div>
	</section>
</template>

<script setup lang="ts">
import {computed, nextTick, ref, watch} from "vue";
import {useI18n} from "vue-i18n";
import {LiveAtlasSidebarSection} from "@/index";
import {useStore} from "@/store";
import {MutationTypes} from "@/store/mutation-types";
import FollowTargetSection from './sidebar/FollowTargetSection.vue';
import PlayersSection from "@/components/sidebar/PlayersSection.vue";
import ServersSection from "@/components/sidebar/ServersSection.vue";
import WorldsSection from "@/components/sidebar/WorldsSection.vue";
import MarkersSection from "@/components/sidebar/MarkersSection.vue";
import SvgIcon from "@/components/SvgIcon.vue";
import {handleKeyboardEvent} from "@/util/events";
import {focus} from "@/util";
import "@/assets/icons/players.svg";
import "@/assets/icons/maps.svg";
import "@/assets/icons/servers.svg";
import "@/assets/icons/marker_point.svg";

const {t} = useI18n();
const store = useStore();
const sidebarElement = ref<HTMLElement | null>(null);

// Computed properties
const firstLoad = computed(() => store.state.firstLoad);
const currentlyVisible = computed(() => store.state.ui.visibleElements);
const previouslyVisible = computed(() => store.state.ui.previouslyVisibleElements);
const smallScreen = computed(() => store.state.ui.smallScreen);
const mapCount = computed(() => store.state.maps.size);
const serverCount = computed(() => store.state.servers.size);
const following = computed(() => store.state.followTarget);

const messageWorlds = computed(() => t('worldsHeading'));
const messageServers = computed(() => t('serversHeading'));
const messageMarkers = computed(() => t('markersHeading'));
const messagePlayers = computed(() => store.getters.playersHeading);

const markerUIEnabled = computed(() => store.getters.markerUIEnabled);
const playerMakersEnabled = computed(() => store.getters.playerMarkersEnabled);

const playersVisible = computed(() => currentlyVisible.value.has('players'));
const mapsVisible = computed(() => currentlyVisible.value.has('maps'));
const markersVisible = computed(() => currentlyVisible.value.has('markers'));
const followVisible = computed(() => {
	return (!smallScreen.value && following.value)
		|| (smallScreen.value && playersVisible.value);
});

// Methods
const focusSection = (section: LiveAtlasSidebarSection) => {
	focus(`[data-section=${section}] .section__heading button`);
};

const handleSidebarKeydown = (e: KeyboardEvent) => {
	if (!e.target || !(e.target as HTMLElement).matches('.section__heading button')) {
		return;
	}

	const sectionHeadings: HTMLElement[] = Array.from(sidebarElement.value!
		.querySelectorAll('.sidebar__section:not([hidden]) .section__heading button'));
	handleKeyboardEvent(e, sectionHeadings);
};

const handleSectionKeydown = (e: KeyboardEvent) => {
	const section = (e.target as HTMLElement).dataset.section as LiveAtlasSidebarSection;

	if (e.key === 'ArrowDown' && section) {
		if (currentlyVisible.value.has(section)) {
			focusSection(section);
		} else {
			store.commit(MutationTypes.SET_UI_ELEMENT_VISIBILITY, {
				element: section,
				state: true
			});
		}
	}
};

const handleSectionClick = (e: MouseEvent) => {
	const section = (e.currentTarget as HTMLElement).dataset.section as LiveAtlasSidebarSection;
	if (section) {
		store.commit(MutationTypes.TOGGLE_UI_ELEMENT_VISIBILITY, section);
	}
};

// Watchers
watch(playersVisible, (newValue) => {
	if (newValue && !firstLoad.value) {
		nextTick(() => focusSection('players'));
	}
});

watch(mapsVisible, (newValue) => {
	if (newValue && !firstLoad.value) {
		nextTick(() => focusSection('maps'));
	}
});

watch(markersVisible, (newValue) => {
	if (newValue && !firstLoad.value) {
		nextTick(() => focusSection('markers'));
	}
});
</script>

<style lang="scss">
.sidebar {
	position: fixed;
	z-index: 110;
	top: 0;
	right: 0;
	bottom: 0;
	display: flex;
	flex-direction: column;
	padding: var(--ui-element-spacing);
	font-size: 1.5rem;
	will-change: transform;
	pointer-events: none;

	ul, ol, li {
		padding: 0;
		list-style: none;
		margin: 0;
	}

	.sidebar__buttons {
		display: flex;
		flex-direction: row;
		flex-shrink: 0;
		align-items: center;
		justify-content: flex-end;
		margin-bottom: var(--ui-element-spacing);
		pointer-events: auto;
		align-self: flex-end;

		button {
			width: var(--ui-button-size);
			height: var(--ui-button-size);
			box-shadow: var(--box-shadow);

			& + button {
				margin-left: var(--ui-element-spacing);
			}
		}

		@media (max-width: 480px) {
			flex-direction: column;
			align-items: flex-end;
			margin: 0;
			position: absolute;
			right: var(--ui-element-spacing);
			top: var(--ui-element-spacing);

			button + button {
				margin-left: 0;
				margin-top: var(--ui-element-spacing);
			}
		}
	}

	.sidebar__content {
		position: relative;
		display: flex;
		flex-direction: column;
		flex-shrink: 1;
		min-height: 0;
		overflow: auto;
		pointer-events: auto;
		margin-right: -0.5rem;
		padding: 0.3rem 0.5rem 0 0.3rem;
		width: 26rem;
        align-items: flex-end;
		overscroll-behavior: contain;
		will-change: transform;

		&:not(:hover):not(:focus-within) {
			scrollbar-color: var(--background-base) transparent;
		}

		&:not(:hover):not(:focus-within)::-webkit-scrollbar-thumb {
			background-color: var(--background-base);
		}
	}

	@media (max-width: 480px) {
		padding-right: 7rem;
		padding-top: 0.8rem;
	}

	@media (max-width: 400px) {
		padding-right: 6.5rem;
		padding-top: 0.3rem;
		padding-bottom: 0.3rem;
	}

	@media print {
		display: none;
	}
}
</style>
