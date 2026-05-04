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
	<input ref="searchInput" v-if="filteredPlayers && search" class="section__search" type="text" name="search"
         v-model="searchQuery" :placeholder="messagePlayersSearchPlaceholder" @keydown="onKeydown">
	<RadioList v-if="filteredPlayers.length" name="player" :aria-labelledby="ariaLabelledby">
		<PlayerListItem v-for="player in filteredPlayers" :key="player.name" :player="player"></PlayerListItem>
	</RadioList>
	<div v-else-if="searchQuery" class="section__skeleton">{{ messageSkeletonPlayersSearch }}</div>
	<div v-else class="section__skeleton">{{ messageSkeletonPlayers }}</div>
</template>

<script setup lang="ts">
import {ref, computed, watch} from "vue";
import {useI18n} from "vue-i18n";
import {LiveAtlasPlayer} from "@/index";
import {useStore} from "@/store";
import PlayerListItem from "./PlayerListItem.vue";
import RadioList from "@/components/util/RadioList.vue";

const props = defineProps({
	search: {
		type: Boolean,
		default: true,
	},
	players: {
		type: Array as () => LiveAtlasPlayer[],
		required: true,
	},
	ariaLabelledby: {
		type: String,
		default: '',
	}
});

const {t} = useI18n();
const store = useStore();
const messageSkeletonPlayers = computed(() => t('playersSkeleton'));
const messageSkeletonPlayersSearch = computed(() => t('playersSearchSkeleton'));
const messagePlayersSearchPlaceholder = computed(() => t('playersSearchPlaceholder'));

const searchQuery = ref("");
const searchInput = ref<HTMLInputElement | null>(null);

const filteredPlayers = computed(() => {
	const query = searchQuery.value.toLowerCase();
	return query ? props.players.filter(p => {
		return p.name.toLowerCase().indexOf(query) > -1;
	}) : props.players;
});

const onKeydown = (e: KeyboardEvent) => {
	e.stopImmediatePropagation();
};

watch(searchQuery, () => {
	if (searchInput.value && searchInput.value.nextElementSibling) {
		searchInput.value.nextElementSibling.scrollIntoView();
	}
});
</script>
