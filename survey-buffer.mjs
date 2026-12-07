// Static hosts can serve .gz as a file or already decoded via Content-Encoding.
export async function surveyBuffer(response, packed){
 const source=await response.arrayBuffer();
 if(!packed)return source;
 const tag=new Uint8Array(source,0,Math.min(2,source.byteLength));
 if(tag[0]!==31||tag[1]!==139)return source;
 return new Response(new Blob([source]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
