import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../client/channel-statistics.js';
for(const days of [7,30])test(`${days} calendar days: inclusive boundaries, future, duplicates and zero channels`,()=>{
 const now=new Date(2026,11,18,0,1),start=new Date(now);start.setDate(start.getDate()-days+1);
 const date=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const first=date(start);start.setDate(start.getDate()-1);
 const v=(id,publishDate,extra={})=>({id,publishDate,channel:'A',...extra});
 const result=ChannelStatistics.summarize([v('1',first),v('1',first),v('2','2026-12-18'),v('3',date(start)),v('4','2026-12-19'),v('5',first,{inIdeas:true}),v('6',first,{deletedAt:'x'})],['B','A'],days,now);
 assert.equal(result.start,first);assert.deepEqual(result.rows,[{channel:'A',count:2},{channel:'B',count:0}]);
 assert.ok(ChannelStatistics.summarize([],['A','B'],days,now).rows.every(r=>r.count===0));
});
