// Stable asset URLs are shared with older releases and their caches.
export function geometryURL(value,base){
  const url=new URL(value,base);
  const path=url.pathname;
  const journey=/\/assets\/journey\/[\w-]+\.(?:positions|indices)\.bin$/.test(path);
  const khumbu=/\/assets\/khumbu3d\/(?:physical-r7\/)?[\w.-]+\.(?:positions|indices|uv)\.bin$/.test(path);
  const iceNormals=path.endsWith('/assets/khumbu3d/comfyui-r8/physical-ice.normals.bin');
  const snowPoints=path.endsWith('/assets/snow-trek-pr7/photo-patch/points-clean.f32');
  if(journey||khumbu||iceNormals||snowPoints)url.pathname+='.lz4';
  return url;
}
// Decode one LZ4 block into its predicted byte planes. Offsets always refer
// to completed output, including when a match repeats its own prefix.
function lz4Block(source, read, size) {
  const plain=new Uint8Array(size);
  let written=0;
  function length(value) {
    if(value===15){
      let next;
      do{
        if(read>=source.length)throw Error('地形包不完整');
        next=source[read++];
        value+=next;
      }while(next===255);
    }
    return value;
  }
  while(read<source.length){
    const token=source[read++],literal=length(token>>4);
    if(read+literal>source.length||written+literal>size)throw Error('地形文字段越界');
    plain.set(source.subarray(read,read+literal),written);
    read+=literal;
    written+=literal;
    if(read===source.length)break;
    if(read+2>source.length)throw Error('地形引用不完整');
    const offset=source[read++]|(source[read++]<<8),match=length(token&15)+4;
    if(!offset||offset>written||written+match>size)throw Error('地形引用越界');
    for(let i=0;i<match;i++,written++)plain[written]=plain[written-offset];
  }
  if(written!==size)throw Error('地形包长度不符');
  return plain;
}

function legacyGeometry(source, size) {
  const plain=lz4Block(source,8,size),count=size/4,words=new Uint32Array(count);
  for(let i=0;i<count;i++){
    const delta=plain[i]|plain[count+i]<<8|plain[2*count+i]<<16|plain[3*count+i]<<24;
    words[i]=delta+(i<3?0:words[i-3]);
  }
  return words.buffer;
}

// MLG2 stores the same uint32 bit patterns as MLG1. Float data never enters
// floating point arithmetic. Each component has four byte or eight nibble
// planes; undo ZigZag and the recorded integer differences in reverse order.
export function unpackGeometry(buffer) {
  const source=new Uint8Array(buffer);
  if(source.length<9)throw Error('无效地形包');
  const view=new DataView(buffer),magic=view.getUint32(0),size=view.getUint32(4,true);
  if(magic!==0x4d4c4731&&magic!==0x4d4c4732)throw Error('无效地形包');
  if(size<4||size%4||size>32*1024*1024)throw Error('无效地形长度');
  if(magic===0x4d4c4731)return legacyGeometry(source,size);

  const components=source[8],bits=source[9],order=source[10],start=12+2*order,count=size/4;
  if(components<1||components>3||count%components||bits!==4&&bits!==8||
     order>3||source[11]!==0||source.length<=start)throw Error('无效地形分量');
  const items=count/components,span=bits===8?items:Math.ceil(items/2),planes=32/bits;
  const strides=[];
  for(let i=0;i<order;i++){
    const lag=view.getUint16(12+2*i,true);
    if(lag<1||lag>=items)throw Error('无效地形预测间距');
    strides.push(components*lag);
  }
  const plain=lz4Block(source,start,components*span*planes),words=new Uint32Array(count);
  for(let c=0;c<components;c++){
    const offset=c*span*planes;
    for(let i=0;i<items;i++){
      let value;
      if(bits===8){
        const j=offset+i;
        value=plain[j]|plain[j+span]<<8|plain[j+2*span]<<16|plain[j+3*span]<<24;
      }else{
        const j=offset+(i>>1),shift=(i&1)*4;
        value=0;
        for(let k=0;k<8;k++)value|=((plain[j+k*span]>>shift)&15)<<(4*k);
      }
      words[i*components+c]=order?(value>>>1)^-(value&1):value;
    }
  }
  for(let n=strides.length-1;n>=0;n--){
    const stride=strides[n];
    for(let i=stride;i<count;i++)words[i]+=words[i-stride];
  }
  return words.buffer;
}

export function geometryBytes(url,bytes) {
  return /\.(?:bin|f32)\.lz4$/.test(url.pathname)?unpackGeometry(bytes):bytes;
}
