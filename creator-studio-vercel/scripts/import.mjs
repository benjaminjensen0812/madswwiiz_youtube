import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {connect} from '../server/database.mjs';
const file=process.argv[2];
if(!file)throw Error('Angiv stien til workspace-eksporten (.json eller .sqlite).');
let videos,meta;
if(file.toLowerCase().endsWith('.json')){
 const backup=JSON.parse(await readFile(file,'utf8'));
 if(backup.version!==1||!Array.isArray(backup.videos)||!Array.isArray(backup.meta))throw Error('Ugyldig workspace-eksport.');
 ({videos,meta}=backup);
}else{
 const source=new DatabaseSync(file,{readOnly:true});
 try {
  videos=source.prepare('SELECT id,data,version FROM studio_videos ORDER BY rowid').all();
  meta=source.prepare('SELECT id,value FROM studio_meta').all();
 }finally{source.close()}
}
meta=meta.filter(row=>/^(appearance$|todo:|template:|reaction-channel:|inspiration-channel:)/.test(row.id));
for(const row of videos){
 if(typeof row.id!=='string'||typeof row.data!=='string'||!Number.isInteger(row.version)||JSON.parse(row.data)?.id!==row.id)throw Error('Ugyldig videopost i eksporten.');
}
for(const row of meta){
 if(typeof row.value!=='string')throw Error('Ugyldig indstilling i eksporten.');
 JSON.parse(row.value);
}
const sql=connect(process.env.DATABASE_URL);
try{
 await sql.begin(async tx=>{
  await tx.unsafe('LOCK TABLE creator.studio_videos, creator.studio_meta IN EXCLUSIVE MODE');
  const [present]=await tx`SELECT EXISTS(SELECT 1 FROM creator.studio_videos) OR EXISTS(SELECT 1 FROM creator.studio_meta WHERE id!='initialized') AS occupied`;
  if(present.occupied)throw Error('Afbrudt. Måldatabasen indeholder allerede data.');
  for(const row of videos)await tx`INSERT INTO creator.studio_videos(id,data,version) VALUES(${row.id},${row.data},${row.version})`;
  for(const row of meta)await tx`INSERT INTO creator.studio_meta(id,value) VALUES(${row.id},${row.value})`;
 });
 console.log('Overført',videos.length,'videoer og',meta.length,'andre poster.');
}finally{await sql.end()}
