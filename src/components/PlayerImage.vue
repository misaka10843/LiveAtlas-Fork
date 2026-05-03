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
	<img width="16" height="16" :src="image" alt="" />
</template>

<script setup lang="ts">
import {onMounted, ref, computed, watch} from "vue";
import {LiveAtlasPlayer} from "@/index";
import {useStore} from "@/store";
import {getPlayerImage} from "@/util/images";
import defaultImage from '@/assets/images/player_face.png';

const props = defineProps<{
	player: LiveAtlasPlayer | string;
}>();

const store = useStore();
const image = ref(defaultImage);

const name = computed(() => typeof props.player === 'string' ? props.player : props.player.name);
const imagesEnabled = computed(() => store.state.components.players.showImages);
const imageUrl = computed(() => store.state.components.players.imageUrl);

const updatePlayerImage = async () => {
	image.value = defaultImage;

	if (imagesEnabled.value) {
		try {
			const result = await getPlayerImage(props.player, 'small');
			image.value = result.src;
		} catch (e) {
			// Ignore errors, stay with default image
		}
	}
};

watch(name, () => updatePlayerImage());
watch(imageUrl, () => updatePlayerImage());
onMounted(() => updatePlayerImage());
</script>
