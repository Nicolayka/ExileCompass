import { createApp } from 'vue';
import App from './App.vue';
import SettingsView from './SettingsView.vue';
import BuildWindow from './BuildWindow.vue';
import './styles.css';

// Оверлей, настройки и редактор билдов используют общую сборку с отдельными представлениями.
const view = new URLSearchParams(window.location.search).get('view');
createApp(view === 'builds' ? BuildWindow : view === 'settings' ? SettingsView : App).mount('#app');
