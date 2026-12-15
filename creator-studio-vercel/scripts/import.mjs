import {DatabaseSync} from 'node:sqlite';
import {connect} from '../server/database.mjs';
if(!process.argv[2])throw Error('Angiv stien til en lokal SQLite-kopi.');
const source=new DatabaseSync(process.argv[2],{readOnly:true});
const videos=source.prepare('SELECT id,data,version FROM studio_videos ORDER BY rowid').all();
const meta=source.prepare("SELECT id,value FROM studio_meta WHERE id='appearance' OR id LIKE 'todo:%' OR id LIKE 'template:%' OR id LIKE 'reaction-channel:%' OR id LIKE 'inspiration-channel:%'").all();
source.close();
for(const row of [...videos,...meta])JSON.parse(row.data??row.value);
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
