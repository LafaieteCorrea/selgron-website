# Sessao 2026-04-27 — "aplicativo selgron"

Retomada da depuracao do APK release que crashava no boot. Apelido para
recuperar essa sessao em conversas futuras: **"aplicativo selgron"**.

## Estado anterior (2026-04-24)

APK release crashava em Hermes com cadeia de polyfills:
1. `ReferenceError: Property 'FormData' doesn't exist` — resolvido com
   `polyfills.ts` importando `react-native/Libraries/Network/FormData`.
2. `TypeError: Cannot assign to property 'protocol' which has only a
   getter` em `react-native-url-polyfill` — pendente, monkey-patch em
   `URL.prototype` nao havia resolvido.

## Diagnostico final

**Causa raiz**: corrida de ordem de imports.

`react-native/Libraries/Core/setUpXHR.js:35` faz:
```js
polyfillGlobal('URL', () => require('../Blob/URL').URL);
```

Isso instala lazy a `URL` minimal do RN (`react-native/Libraries/Blob/URL.js`),
que tem `get protocol()` mas NAO tem `set protocol()`. Quando o
supabase faz `url.protocol = 'https:'`, crasha.

A ordem que estava no `index.ts`:
1. `import './polyfills'` → instala `URL` do `whatwg-url-without-unicode`
   (com getter+setter)
2. `import { registerRootComponent } from 'expo'` → carrega
   `InitializeCore` → `setUpXHR.js` roda `polyfillGlobal('URL', ...)`
   → SOBREESCREVE nosso URL com a versao minimal do RN

Resultado: o `URL` final em runtime era o do RN, sem setter → crash
em `[runtime not ready]` antes do React montar.

## Fix (commit d4ed360)

`index.ts`: invertida a ordem dos primeiros dois imports. Agora
`expo` vem ANTES de `./polyfills`. Assim o `InitializeCore` do RN
roda primeiro, e nosso `setupURLPolyfill()` substitui o URL minimal
pelo whatwg DEPOIS, vencendo a corrida.

`App.tsx`: removido `import './polyfills'` redundante (delegado ao
entry).

## Workaround MAX_PATH para build local

Junction `C:\sp` parou de evitar `Filename longer than 260 characters`
porque o CMake do `react-native-safe-area-context` resolve o junction
para o path real antes de gravar nos Makefiles.

Solucao: usar `subst` (drive virtual) que NAO eh resolvido pelo CMake.
Mapear o diretorio PAI do projeto (e nao o projeto direto), porque
o `expo-modules-autolinking` tem bug onde nao acha `package.json` na
raiz de drive (`Q:\package.json` nunca eh checado, loop para antes).

```powershell
subst Q: C:\Users\lafaiete\Documents
Set-Location Q:\project-selgron-website-main\android
.\gradlew.bat assembleRelease --no-daemon
```

## Validacao

APK build OK em 8m40s. Instalado no emulador Pixel 8 (API 34).
Tela de login Selgron (logo "SELGRON 35 anos", "Plataforma Interna -
Selgron", campos Email/Senha, botao Entrar) renderizou normal.
Sem `FATAL`, sem `TypeError`, sem `ReactNativeJS error` no logcat.

APK universal (x86_64 + arm64-v8a + armeabi-v7a) em:
`Q:\project-selgron-website-main\android\app\build\outputs\apk\release\app-release.apk`
~100MB. Funciona em qualquer Android com "Fontes desconhecidas"
habilitado.

## Commits da sessao

- `d4ed360` — Fix: ordem do polyfill URL (importar depois do expo)

## Arquivos chave

- `index.ts:1-13` — entry com a ordem correta + comentario explicando
- `App.tsx:1-3` — comentario indicando que o polyfill eh feito no entry
- `polyfills.ts` — instala FormData global + tentativa de patch URL
  (defesa em profundidade, ja nao eh estritamente necessario depois
  do fix de ordem)
- `node_modules/react-native/Libraries/Core/setUpXHR.js:35` — onde RN
  faz polyfillGlobal de URL
- `node_modules/react-native/Libraries/Blob/URL.js:163` — URL minimal
  do RN (sem setter de protocol)
- `node_modules/react-native-url-polyfill/index.js:11` — setupURLPolyfill
- `node_modules/whatwg-url-without-unicode/lib/URL.js:149-167` — URL
  com getter+setter de protocol que queriamos manter como global
