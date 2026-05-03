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
	<SidebarSection name="players" class="players">
		<template v-slot:heading>{{ messageHeading }}</template>
		<template v-slot:default>
			<PlayerList :players="players" :search="searchEnabled" aria-labelledby="players-heading">
			</PlayerList>
		</template>
	</SidebarSection>
</template>

<script setup lang="ts">
import {computed} from "vue";
import {useStore} from "@/store";
import SidebarSection from "@/components/sidebar/SidebarSection.vue";
import PlayerList from "@/components/list/PlayerList.vue";

const store = useStore();
const messageHeading = computed(() => store.getters.playersHeading);
const searchEnabled = computed(() => store.state.ui.playersSearch);
const players = computed(() => store.state.sortedPlayers);
</script>

<style lang="scss" scoped>
	::v-deep(.menu) {
		scroll-margin-top: 8.2rem;
	}
</style>
