// Visual adapter for committed clothing/oxygen state. No resources or input here.
export function createClothingState(T,root){
 const group=new T.Group();group.name='ExpeditionClothingState';root.add(group);
 const dark=new T.MeshStandardMaterial({color:0x17252a,roughness:.92});
 const fabric=new T.MeshStandardMaterial({color:0x8f2420,roughness:.92,side:T.DoubleSide});
 const opening=new T.Mesh(new T.BoxGeometry(.075,.38,.015),dark);opening.position.set(0,1.18,.226);group.add(opening);
 const flaps=[];for(const sign of [-1,1]){const flap=new T.Mesh(new T.BoxGeometry(.047,.4,.025),fabric);flap.position.set(sign*.055,1.18,.232);group.add(flap);flaps.push(flap);}
 const mask=new T.Mesh(new T.SphereGeometry(.063,12,8),new T.MeshStandardMaterial({color:0x5c7778,roughness:.62,transparent:true,opacity:.88}));mask.scale.set(1,.78,.52);mask.position.set(0,1.635,.13);group.add(mask);
 const hosePoints=[new T.Vector3(.04,1.62,.14),new T.Vector3(.17,1.45,.21),new T.Vector3(.22,1.12,.16),new T.Vector3(.20,1.1,-.32)];
 const hose=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(hosePoints),14,.012,6,false),dark);group.add(hose);
 return {update({ventOpen=false,oxygenMask=false}={}){opening.visible=ventOpen;flaps.forEach((f,i)=>{f.visible=ventOpen;f.rotation.y=(i?1:-1)*.6;});mask.visible=hose.visible=oxygenMask;},destroy(){group.removeFromParent();group.traverse(o=>{o.geometry?.dispose();});for(const m of new Set([dark,fabric,mask.material]))m.dispose();}};
}
