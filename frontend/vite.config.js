import {defineConfig} from 'vite';
import tailwindcss from '@tailwindcss/vite';
import {prepaint} from '@doshi-experiments/design-system/vite';

// prepaint() puts the shared appearance script where index.html marks it, before any
// stylesheet, so the saved Light or Dark is on the root at first paint.
export default defineConfig({
  plugins:[tailwindcss(), prepaint()],
  base:'./', server:{proxy:{'/api':'http://127.0.0.1:8040'}},
  build:{rollupOptions:{onwarn(warning,warn){
    if(warning.code==='MODULE_LEVEL_DIRECTIVE' && warning.message.includes('use client')) return;
    warn(warning);
  }}},
});
