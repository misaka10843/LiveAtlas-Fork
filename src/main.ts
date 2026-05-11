/*
 * Copyright 2022 James Lyne
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { createApp } from 'vue'
import Notifications from '@kyvg/vue3-notification'
import { VueClipboard } from '@soerenmartius/vue3-clipboard';
import 'modern-normalize/modern-normalize.css';
import 'leaflet/dist/leaflet.css';
import '@/scss/style.scss';

import {store} from "@/store";
import {MutationTypes} from "@/store/mutation-types";
import {ActionTypes} from "@/store/action-types";

import App from './App.vue';
import {loadConfig, registerMapProvider} from "@/util/config";
import SquaremapMapProvider from "@/providers/SquaremapMapProvider";
import {showSplashError} from "@/util/splash";
import ConfigurationError from "@/errors/ConfigurationError";
import {LiveAtlasGlobalConfig} from "@/index";
import {i18n} from "@/i18n";

// Manual SVG sprite injection
const icons = import.meta.glob('./assets/icons/*.svg', { query: '?raw', eager: true, import: 'default' });
const svgSprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
svgSprite.setAttribute('id', 'svg-sprite-component-wrap');
svgSprite.style.display = 'none';

Object.entries(icons).forEach(([path, content]) => {
	const name = path.split('/').pop()!.replace('.svg', '');
	const id = `icon--${name}`;
	const parser = new DOMParser();
	const doc = parser.parseFromString(content as string, 'image/svg+xml');
	const svgElement = doc.querySelector('svg');

	if (svgElement) {
		const symbol = document.createElementNS('http://www.w3.org/2000/svg', 'symbol');
		symbol.setAttribute('id', id);
		symbol.setAttribute('viewBox', svgElement.getAttribute('viewBox') || '0 0 24 24');
		symbol.innerHTML = svgElement.innerHTML;
		svgSprite.appendChild(symbol);
	}
});
document.body.appendChild(svgSprite);

const splash = document.getElementById('splash');

if(splash) {
	splash.addEventListener('transitionend', e => {
		if(e.target === splash && splash.style.opacity === '0') {
			splash.hidden = true;
		}
	});
}

console.info(`LiveAtlas version ${store.state.version} - https://github.com/JLyne/LiveAtlas`);

store.subscribe((mutation: any, state: any) => {
	if(mutation.type === 'toggleSidebarSectionCollapsedState' || mutation.type === 'setSidebarSectionCollapsedState') {
		localStorage.setItem('uiSettings', JSON.stringify({
			sidebar: state.ui.sidebar,
		}));
	}
});

registerMapProvider('squaremap', SquaremapMapProvider);

const config = window.liveAtlasConfig;
window.liveAtlasLoaded = true;

// Apply static translations from i18n
document.title = (i18n.global as any).t('pageTitle');
const noscript = document.querySelector('noscript');
if (noscript) noscript.innerHTML = `<strong>${(i18n.global as any).t('noscript')}</strong>`;

(async() => {
	try {
		config.servers = Object.fromEntries(loadConfig(config)) as any;
		await store.dispatch(ActionTypes.INIT, config);

		// Ensure store.state.servers is a Map before use
		if (!(store.state.servers instanceof Map)) {
			store.commit(MutationTypes.SET_SERVERS, new Map(Object.entries(store.state.servers)));
		}

		const servers = store.state.servers as Map<string, any>;

		if (servers.size > 1) {
			const lastSegment = window.location.pathname.split('/').pop(),
				serverName = lastSegment && servers.has(lastSegment) ? lastSegment : servers.keys().next().value;

			//Update url if server doesn't exist
			if (serverName !== lastSegment) {
				window.history.replaceState({}, '', serverName + window.location.hash);
			}

			store.commit(MutationTypes.SET_CURRENT_SERVER, serverName);
		} else {
			store.commit(MutationTypes.SET_CURRENT_SERVER, servers.keys().next().value);
		}

		const app = createApp(App)
			.use(store)
			.use(i18n)
			.use(Notifications)
			.use(VueClipboard);

		// app.config.performance = true;
		app.mount('#app');
	} catch (e) {
		if (e instanceof ConfigurationError) {
			console.error('LiveAtlas configuration is invalid:', e);
			showSplashError('LiveAtlas configuration is invalid:\n' + e, true);
		} else {
			console.error('LiveAtlas failed to load:', e);
			showSplashError('LiveAtlas failed to load:\n' + e, true);
		}
	}
})();
