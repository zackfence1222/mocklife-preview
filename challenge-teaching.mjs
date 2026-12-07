// Presentation only: onboarding never changes resources or simulates a move.
const illustrations={
 bridge:'<path d="m55 64 28-55m70 55L125 9M63 48h83M70 34h69M77 21h55"/><circle class="lesson-contact" cx="104" cy="47" r="9"/><path class="lesson-motion" d="M104 42V24m-5 6 5-6 5 6"/>',
 wall:'<path d="M111 5v58M77 62l16-20-4-16 16-20M139 62l-10-23 9-19-10-14"/><circle class="lesson-contact" cx="96" cy="40" r="6"/><circle class="lesson-contact" cx="125" cy="21" r="6"/><path class="lesson-motion" d="m102 36 17-11m-8 0 8 0-3 8"/>',
 ridge:'<path d="m45 62 24-29 21 12 22-35 25 30 30 22M49 14h28m-6-4 6 4-6 4M151 21h27m-6-4 6 4-6 4"/><circle class="lesson-contact" cx="112" cy="23" r="5"/><path class="lesson-contact" d="m112 29-6 12m4-7 11 5m-13 1-8 10m8-10 8 7"/>',
 slip:'<path d="M35 44h138m-85-11v22m38-22v22"/><circle class="lesson-contact" cx="145" cy="44" r="8"/><path class="lesson-motion" d="M132 20H99m7-6-7 6 7 6"/>',
};
export function challengeTeaching(key,{bridgeFootsteps=false,ridgePosture=false,trainingResources=null,trainingSchedule=false,blockedAction=''}={}){
 const data={
  bridge:{title:'冰瀑梯桥',action:bridgeFootsteps?'按住前进，松手踩稳':'按住前进，松手扶绳',button:'走上梯桥',rules:[bridgeFootsteps?'松手后先踩稳已经迈出的这一步，再扶绳站住。小晃动由分身自行稳住。':'身体往右偏，就向左拖；回中后收小拖幅。','松手仍耗时、耗体力。越界持续0.6秒会救回桥头，另扣6体力、增加2疲劳。']},
  wall:{title:'洛子冰壁',action:'先选择这一段的步幅',button:'观察支点',rules:['沿同一根固定绳：小步稳上较省力；大步跨上少抓一次，但单次更费力。两者不是不同地理路线。','看支点在左上还是右上，向它滑动后松手；每次只抓一个点。太短或伸错方向会收回，站稳后再滑。体力不足时先恢复或下撤。']},
  ridge:{title:'顶峰山脊',action:'看风，再按住前进',risk:'停步仍耗氧，须留足返程余量。',button:'接近山脊',rules:[ridgePosture?'直立快走较省时；低姿慢行更稳，但整段更耗氧。姿态按钮或键盘C切换，换姿0.4秒也耗氧。':'逆风拖动增加支撑，风太强时松手压低身体。','逆风横拖增加支撑，身体、负重与天气共同影响稳定。失衡达到10会救回上一旗点，消耗保留；到中间旗点须松手再按。下一段及返程预算应一起检查。']},
  slip:{title:'脚下打滑',action:'向左拖，回到稳区',risk:'回到现场后开始计时。',button:'稳住脚步',rules:['把橙色重心标记带回中央稳区，并保持0.8秒。','有4秒应对。失败先救回冰片入口，再从雪道绕行；身体消耗保留。']},
 }[key];
 if(!data)throw new RangeError('Unknown challenge teaching');
 const resources=trainingResources;
 const training=resources?`<p>本关训练：体力${resources.stamina} · 疲劳${resources.fatigue} · 受冷${resources.coldLoad}${key==='ridge'?` · 所选满氧${resources.oxygenSeconds}秒`:''}。${trainingSchedule?'使用训练时刻':'时刻按预计抵达估算'}，前段消耗不带入。</p>`:'';
 const risk=blockedAction||data.risk;
 const brief=`<div class="lesson-brief"><svg class="lesson-scene-sketch" viewBox="0 0 208 70" aria-hidden="true">${illustrations[key]}</svg><p class="lesson-action">${blockedAction?'先处理当前限制':data.action}</p></div>`;
 const rules=`<details class="lesson-rules"><summary>操作与风险详情</summary>${data.rules.map(text=>`<p>${text}</p>`).join('')}${training}</details>`;
 return {title:data.title,button:blockedAction?'查看现场选择':data.button,html:brief+(risk?`<p class="lesson-risk">${risk}</p>`:'')+rules};
}
