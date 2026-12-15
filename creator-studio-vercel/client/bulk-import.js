globalThis.StudioBulkImport=(()=>{
  const limits={documents:200,fileBytes:25*1024*1024,archiveBytes:100*1024*1024,totalBytes:150*1024*1024,xmlBytes:2*1024*1024};
  function titleFromFile(name){
    return name.split(/[/\\]/).at(-1).replace(/\.docx$/i,'').trim();
  }
  function parseText(name,text){
    const title=titleFromFile(name);
    if(text.length>40500)return {title,intro:'',concept:'',readError:'Dokumentet har for meget tekst. Brug højst 40.500 tegn pr. dokument.'};
    const sections={intro:[],concept:[]};
    const sectionKeys={intro:'intro',koncept:'concept'};
    const seen=new Set();
    let current='',warning='';
    for(const line of text.replace(/\r\n?/g,'\n').split('\n')){
      const header=line.match(/^\s*(?:#{1,6}\s*)?(?:\*{1,2})?(intro|koncept)\s*(?:\*{1,2})?(?:\s*[:–—-]\s*(.*))?\s*$/i);
      if(header){
        current=sectionKeys[header[1].toLowerCase()];
        if(seen.has(current))warning='En overskrift optræder flere gange. Kontrollér opdelingen.';
        seen.add(current);
        if(header[2])sections[current].push(header[2]);
      }else if(current)sections[current].push(line);
    }
    const intro=sections.intro.join('\n').trim();
    const concept=sections.concept.join('\n').trim();
    if(!seen.has('intro')||!seen.has('concept'))warning='Intro og Koncept kunne ikke genkendes. Fordel teksten manuelt før import.';
    return {title,intro,concept:seen.size?concept:text.trim(),warning};
  }
  function validate(row){
    if(row.readError)return row.readError;
    const fields=VideoBrief.fields(row.title,row.intro,row.concept);
    if(fields.error)return fields.error;
    if(!fields.title)return 'Skriv en titel.';
    if(!fields.intro||!fields.concept)return 'Udfyld både Intro og Koncept.';
    if(!row.channel)return 'Vælg kanal.';
    return '';
  }
  function key(row){
    return row.channel+'\n'+row.title.trim().normalize('NFC').toLocaleLowerCase('da');
  }
  function readDocx(data){
    const parts=fflate.unzipSync(data,{filter(file){
      if(file.name!=='word/document.xml')return false;
      if(file.originalSize>limits.xmlBytes)throw Error('Dokumentets tekst er for stor.');
      return true;
    }});
    const documentXML=parts['word/document.xml'];
    if(!documentXML)throw Error('Word-filen mangler dokumenttekst.');
    const xml=new DOMParser().parseFromString(new TextDecoder().decode(documentXML),'application/xml');
    if(xml.getElementsByTagName('parsererror').length)throw Error('Word-filen har ugyldig dokumenttekst.');
    const word='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    function paragraphText(node){
      if(node.namespaceURI===word){
        if(['pPr','del','instrText'].includes(node.localName))return '';
        if(node.localName==='t')return node.textContent;
        if(node.localName==='tab')return '\t';
        if(['br','cr'].includes(node.localName))return '\n';
      }
      return Array.from(node.childNodes).map(paragraphText).join('');
    }
    return Array.from(xml.getElementsByTagNameNS(word,'p')).map(paragraphText).join('\n');
  }
  async function readFiles(files,onProgress=()=>{},cancelled=()=>false){
    if(typeof fflate==='undefined')throw Error('Word-læseren kunne ikke indlæses. Genindlæs siden og prøv igen.');
    const rows=[];
    let totalBytes=0,ignored=0,documents=0;
    function add(name,data,readError=''){
      documents++;
      if(documents>limits.documents)throw Error('Vælg højst 200 Word-dokumenter ad gangen.');
      let parsed;
      try{parsed=readError?{title:titleFromFile(name),intro:'',concept:'',readError}:parseText(name,readDocx(data))}
      catch{parsed={title:titleFromFile(name),intro:'',concept:'',readError:'Word-filen kunne ikke læses. Kontrollér at den kan åbnes som .docx.'}}
      rows.push({id:crypto.randomUUID(),source:name,...parsed,selected:!parsed.readError&&!parsed.warning,channel:'',imported:false});
      onProgress(rows.length);
    }
    for(const file of files){
      if(cancelled())return {rows:[],ignored};
      const name=file.webkitRelativePath||file.name;
      if(/(?:^|\/)__MACOSX\//.test(name)||/(?:^|\/)~\$/.test(name)){ignored++;continue}
      if(!/\.(docx|zip)$/i.test(name)){ignored++;continue}
      if(file.size>limits.archiveBytes)throw Error('Filen er over 100 MB. Del importen op i mindre portioner.');
      const data=new Uint8Array(await file.arrayBuffer());
      if(/\.docx$/i.test(name)){
        totalBytes+=file.size;
        if(totalBytes>limits.totalBytes)throw Error('Filerne er for store tilsammen. Del importen op.');
        add(name,data,file.size>limits.fileBytes?'Word-filen er over 25 MB.':'' );
      }else{
        let archive;
        try{
          let count=documents;
          archive=fflate.unzipSync(data,{filter(entry){
            if(!/\.docx$/i.test(entry.name)||/(?:^|\/)__MACOSX\//.test(entry.name)||/(?:^|\/)~\$/.test(entry.name)){ignored++;return false}
            if(++count>limits.documents)throw Error('Vælg højst 200 Word-dokumenter ad gangen.');
            totalBytes+=entry.originalSize;
            if(entry.originalSize>limits.fileBytes||totalBytes>limits.totalBytes)throw Error('ZIP-filen indeholder for store dokumenter. Del importen op.');
            return true;
          }});
        }catch(error){throw Error('ZIP-filen kunne ikke åbnes. '+(error.code==null?error.message:'Download filen igen, eller vælg Word-filerne direkte.'))}
        for(const [entryName,entryData] of Object.entries(archive)){
          if(cancelled())return {rows:[],ignored};
          add(name+' / '+entryName,entryData);
          await new Promise(resolve=>setTimeout(resolve,0));
        }
      }
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    return {rows,ignored};
  }
  return {limits,titleFromFile,parseText,validate,key,readFiles};
})();
