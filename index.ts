// IMPORTANTE: 'expo' precisa rodar PRIMEIRO. Ele dispara o InitializeCore
// do React Native, que via setUpXHR.js faz polyfillGlobal('URL', ...) com
// a versao limitada do RN (sem setter de protocol). Se importarmos
// './polyfills' antes, nosso URL do whatwg-url eh SOBREESCRITO pelo RN
// e o supabase crasha em release com:
//   "TypeError: Cannot assign to property 'protocol' which has only a getter"
import { registerRootComponent } from 'expo';
import './polyfills';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
