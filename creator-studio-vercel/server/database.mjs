import postgres from 'postgres';
export function connect(url) {
  if(!url) throw Error('DATABASE_URL mangler');
  return postgres(url,{ssl:'require',prepare:false,max:2,idle_timeout:15,connect_timeout:10});
}
// Only static statements from the server modules pass through this adapter.
export function translate(statement){
  let n=0;
  return statement.replace(/\bstudio_(videos|meta)\b(?!\.)/g,'creator.studio_$1')
    .replaceAll("json_extract(value,'$.version')","(value::jsonb->>'version')::integer")
    .replaceAll("json_extract(value,'$.deleted')=0","(value::jsonb->>'deleted')::boolean IS FALSE")
    .replace('CAST(studio_meta.value AS INTEGER)','CAST(studio_meta.value AS BIGINT)')
    .replaceAll('?',()=>'$'+(++n));
}
export function database(sql){
  return {
    prepare(statement){
      const query=translate(statement);
      let params=[];
      const execute=(connection=sql)=>connection.unsafe(query,params);
      return {
        bind(...values){params=values;return this},execute,
        async all(){return {results:await execute()}},
        async first(){return (await execute())[0]??null},
        async run(){return {meta:{changes:(await execute()).count}}}
      };
    },
    batch(items){return sql.begin(async tx=>{for(const item of items)await item.execute(tx)})}
  };
}
