import {readFileSync as read,writeFileSync as write,cpSync as copy,mkdirSync,rmSync} from 'node:fs';
const json=name=>JSON.parse(read('server/'+name+'.json','utf8'));
const binary=(path,data)=>write('dist/'+path,Buffer.from(data,'base64'));
rmSync('dist',{recursive:true,force:true});
mkdirSync('dist');
copy('public','dist',{recursive:true});
copy('client','dist',{recursive:true,filter:path=>!path.endsWith('/analytics.js')});
copy('node_modules/fflate/umd/index.js','dist/zip.js');
copy('node_modules/@supabase/supabase-js/dist/umd/supabase.js','dist/supabase.js');
for(const [path,data] of Object.entries(json('app-icons')))binary(path,data);
for(const [path,{data}] of Object.entries(json('channel-logos')))binary(path,data);
for(const [name,path] of [['vault-open','vault-open.wav'],['capybara-moods','capybara-moods.webp'],['day-victory-video','day-victory-cutout.mp4']])binary(path,json(name).data);
write('dist/manifest.webmanifest',JSON.stringify({name:'Creator Studio',short_name:'Studio',start_url:'/',display:'standalone',theme_color:'#101114',background_color:'#101114',icons:[192,512].map(n=>({src:'/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png'}))}));
const scripts=[];
let html=read('client/index.html','utf8').replace('<!-- overlay-creator -->',()=>read('client/overlay-creator.html','utf8').replace('id="overlay-creator-widget"','id="overlay-creator-widget" data-badge-proxy="/graphics-badge/"'))
 .replace(/<script (type="module" )?src="([^"]+)"><\/script>/g,(_,mod,src)=>{scripts.push({src,type:mod?'module':'text/javascript'});return ''});
if(!scripts.some(s=>s.src==='app.js'))throw Error('Missing app');
write('dist/index.html',html.replace('<body>','<link rel="stylesheet" href="/mads.css"><body hidden>').replace('</body>', '<script src="/supabase.js"></script><script src="/session.js"></script></body>'));
write('dist/start.json',JSON.stringify(scripts));
