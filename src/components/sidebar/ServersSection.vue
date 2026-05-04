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
	<SidebarSection v-if="servers.size > 1" name="servers">
		<template v-slot:heading>{{ heading }}</template>
		<template v-slot:default>
			<ServerList :servers="servers" aria-labelledby="servers-heading"></ServerList>
		</template>
	</SidebarSection>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import {useI18n} from 'vue-i18n';
import {useStore} from "@/store";
import SidebarSection from "@/components/sidebar/SidebarSection.vue";
import ServerList from "@/components/list/ServerList.vue";

const {t} = useI18n();
const store = useStore();
const heading = computed(() => t('serversHeading'));
const servers = computed(() => store.state.servers);
</script>
