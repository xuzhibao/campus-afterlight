// The field radio also sits beside the wound chart, outside the title's HUD mask.
export function watchRadio(banner,status,title,sound){
 let fade;
 function show(text,error=false){
  // A late field report must not cover the book. A failed load on the book
  // itself still needs its warning.
  if(!error&&!title.classList.contains('hidden'))return;
  clearTimeout(fade);
  banner.hidden=false;
  banner.textContent=text;
  banner.className=error?'show error':'show';
  fade=setTimeout(()=>{banner.className='';},3300);
  status.textContent=text;
  sound(!error);
 }
 function retire(){
  clearTimeout(fade);
  // Skip the field's fade-out: even the first cover frame is interactive.
  banner.hidden=true;
  banner.className='';
  if(status.textContent===banner.textContent)status.textContent='';
  banner.textContent='';
 }
 return {show,retire};
}
