import { createApp } from 'vue';
import { createVuetify } from 'vuetify';
import { VApp, VAutocomplete, VBtn, VDialog, VIcon, VPagination, VSelect } from 'vuetify/components';
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg';
import 'vuetify/styles';
import './styles.css';
import App from './App.vue';

const filterDefaults = {
  variant: 'outlined', density: 'compact', rounded: 'lg', bgColor: 'white',
  color: 'primary', hideDetails: true,
  menuProps: { contentClass: 'filter-menu', maxHeight: 288 },
  listProps: { density: 'compact' },
};

const vuetify = createVuetify({
  components: { VApp, VAutocomplete, VBtn, VDialog, VIcon, VPagination, VSelect },
  icons: { defaultSet: 'mdi', aliases, sets: { mdi } },
  theme: { defaultTheme: 'shelf', themes: { shelf: { dark: false, colors: {
    primary: '#345c43', background: '#f6f7f9', surface: '#ffffff',
    'on-surface': '#29313f', 'on-background': '#29313f',
  } } } },
  defaults: {
    VBtn: { variant: 'text', rounded: 'lg' },
    VSelect: filterDefaults,
    VAutocomplete: filterDefaults,
  },
});
createApp(App).use(vuetify).mount('#app');
