globalThis.StudioRichText=(()=>{
  const allowed=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','UL','OL','LI','TABLE','THEAD','TBODY','TR','TH','TD','BLOCKQUOTE','H2','H3']);
  const blocked=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH','TEMPLATE']);
  function clean(html){
    const source=new DOMParser().parseFromString(html,'text/html');
    const result=document.createElement('div');
    function copy(node,parent){
      if(node.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(node.textContent));return}
      if(node.nodeType!==Node.ELEMENT_NODE||blocked.has(node.tagName))return;
      const target=allowed.has(node.tagName)?document.createElement(node.tagName):parent;
      if(target!==parent)parent.append(target);
      for(const child of node.childNodes)copy(child,target);
    }
    for(const node of source.body.childNodes)copy(node,result);
    return result.innerHTML;
  }
  function show(element,video,field){
    const formatted=video.richText?.[field];
    if(formatted&&formatted.text===(video[field]||''))element.innerHTML=clean(formatted.html);
    else element.textContent=video[field]||'';
  }
  function read(element){
    return {text:element.innerText.replace(/\r\n/g,'\n').trim(),html:clean(element.innerHTML)};
  }
  function store(element,video,field){
    const value=read(element);
    if(value.text.length>20000||value.html.length>100000)return false;
    video[field]=value.text;
    video.richText={...video.richText,[field]:value};
    return true;
  }
  function editable(element,label){
    element.contentEditable='true';
    element.setAttribute('role','textbox');
    element.setAttribute('aria-label',label);
    element.setAttribute('aria-multiline','true');
    element.classList.add('studioRichText');
    element.addEventListener('paste',event=>{
      event.preventDefault();
      const html=event.clipboardData.getData('text/html');
      if(html)document.execCommand('insertHTML',false,clean(html));
      else document.execCommand('insertText',false,event.clipboardData.getData('text/plain'));
    });
    element.addEventListener('drop',event=>event.preventDefault());
  }
  function toolbar(editor,richFields,anchor,prefix){
    const $=selector=>document.querySelector(selector);
    const formatTools=document.createElement('div');
    formatTools.className='ideaFormattingToolbar';
    formatTools.setAttribute('role','toolbar');
    formatTools.setAttribute('aria-label','Tekstformatering');
    anchor.after(formatTools);
    let richSelection=null,activeRichField=richFields[0];
    document.addEventListener('selectionchange',()=>{
      const selection=document.getSelection();
      if(!editor.open||!selection?.rangeCount)return;
      const field=richFields.find(element=>element.contains(selection.anchorNode)&&element.contains(selection.focusNode));
      if(field){activeRichField=field;richSelection=selection.getRangeAt(0).cloneRange()}
    });
    function restoreRichSelection(){
      activeRichField.focus();
      const selection=document.getSelection();
      if(richSelection&&activeRichField.contains(richSelection.commonAncestorContainer)){
        selection.removeAllRanges();selection.addRange(richSelection);
      }
    }
    for(const [command,label,text] of [
      ['bold','Fed skrift','B'],['italic','Kursiv','I'],['underline','Understreget','U'],
      ['insertUnorderedList','Punktliste','• Liste'],['insertOrderedList','Nummereret liste','1. Liste'],
      ['removeFormat','Fjern formatering','Ryd formatering']
    ]){
      const button=document.createElement('button');
      button.type='button';
      button.className='quiet';
      button.textContent=text;
      button.setAttribute('aria-label',label);
      button.title=label;
      button.onmousedown=event=>event.preventDefault();
      button.onclick=()=>{restoreRichSelection();document.execCommand(command,false);activeRichField.dispatchEvent(new Event('input',{bubbles:true}))};
      formatTools.append(button);
    }
    const tableDialog=document.createElement('dialog');
    tableDialog.id=prefix+'TableDialog';
    tableDialog.innerHTML='<form id="'+prefix+'TableForm"><h2>Indsæt tabel</h2><label>Rækker<input id="'+prefix+'TableRows" type="number" min="1" max="20" value="3" required></label><label>Kolonner<input id="'+prefix+'TableColumns" type="number" min="1" max="10" value="3" required></label><div class="templateActions"><button type="submit" class="primary">Indsæt tabel</button><button type="button" class="quiet" id="'+prefix+'CancelTable">Annuller</button></div></form>';
    document.body.append(tableDialog);
    const tableButton=document.createElement('button');
    tableButton.type='button';
    tableButton.className='quiet';
    tableButton.textContent='▦ Tabel';
    tableButton.onmousedown=event=>event.preventDefault();
    tableButton.onclick=()=>tableDialog.showModal();
    formatTools.append(tableButton);
    $('#'+prefix+'CancelTable').onclick=()=>tableDialog.close();
    $('#'+prefix+'TableForm').onsubmit=event=>{
      event.preventDefault();
      const rows=Number($('#'+prefix+'TableRows').value),columns=Number($('#'+prefix+'TableColumns').value);
      if(!Number.isInteger(rows)||rows<1||rows>20||!Number.isInteger(columns)||columns<1||columns>10)return;
      tableDialog.close();
      restoreRichSelection();
      const markup='<table><tbody>'+Array.from({length:rows},()=>'<tr>'+Array.from({length:columns},()=>'<td><br></td>').join('')+'</tr>').join('')+'</tbody></table><p><br></p>';
      document.execCommand('insertHTML',false,markup);
      activeRichField.dispatchEvent(new Event('input',{bubbles:true}));
    };

    return {reset(){richSelection=null;activeRichField=richFields[0]}};
  }
  return {clean,show,read,store,editable,toolbar};
})();
