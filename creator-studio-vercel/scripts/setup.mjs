import {readFile} from 'node:fs/promises';
import {connect} from '../server/database.mjs';
const sql=connect(process.env.DATABASE_URL);
try{await sql.unsafe(await readFile('supabase/setup.sql','utf8'),[],{simple:true});console.log('Databasen er klar.')}
finally{await sql.end()}
