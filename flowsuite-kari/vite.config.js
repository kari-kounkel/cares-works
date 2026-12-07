import {defineConfig,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({mode})=>{
 const config={...loadEnv(mode,process.cwd(),''),...process.env};
 if(config.VITE_KARI_LOCAL!=='true'&&(!/^https:\/\/iavbdjouaqgpsyorkjdv\.supabase\.co\/?$/.test(config.VITE_SUPABASE_URL||'')||!config.VITE_SUPABASE_ANON_KEY))throw Error('Hosted KARI requires its reviewed Supabase URL and publishable browser key.');
 return {plugins:[react()],build:{outDir:'dist'},server:{fs:{strict:true,deny:['**/.git/**','**/.env*','**/private/**','**/tools/**','**/test/**','**/schema.sql']},proxy:{'/api':'http://127.0.0.1:5211'}}};
});
