'use strict';
importScripts('film.js?v=5');
self.onmessage=async ({data:{bitmap,settings,selected,quality}})=>{
 let output;
 try{
  output=new OffscreenCanvas(bitmap.width,bitmap.height);
  const context=output.getContext('2d',{willReadFrequently:true});
  context.drawImage(bitmap,0,0);bitmap.close();bitmap=null;
  if(selected!=='original')PocketFilm.render(output,settings,selected,false);
  const blob=await output.convertToBlob({type:'image/jpeg',quality});
  self.postMessage({blob});
 }catch(e){self.postMessage({error:true});}
 finally{if(bitmap)bitmap.close();if(output){output.width=1;output.height=1;}}
};
