// A participant owns stable body and learned technique presets. Runtime stamina,
// fatigue, cold and oxygen belong to the run; they are deliberately absent here.
// These are explicit game presets, not measured physical or medical conclusions.
import {BODY_PROFILES} from './rules.mjs?build=v21.2-20261105-route-stories';

const freezeRows=rows=>Object.freeze(rows.map(row=>Object.freeze(row)));
export const BODY_METRICS=freezeRows([
  {id:'endurance',name:'耐力',label:'耐力',unit:'分',max:100,active:true,description:'持续活动时的消耗效率。',influence:'同样的行走和攀爬，耐力较好时体力消耗和疲劳积累更慢。'},
  {id:'strength',name:'力量',label:'力量',unit:'分',max:100,active:true,description:'支撑、上移与发力的身体基础。',influence:'参与冰壁触点可达距离与攀爬消耗；它不代表会使用冰镐。'},
  {id:'balance',name:'平衡',label:'平衡',unit:'分',max:100,active:true,description:'受到扰动时维持重心的身体基础。',influence:'影响梯桥纠偏与山脊稳定；疲劳、受冷和负重仍会削弱发挥。'},
  {id:'agility',name:'敏捷',label:'敏捷',unit:'分',max:100,active:true,description:'身体调整姿态和转换动作的灵活程度。',influence:'参与行进和上移动作速度，不替代玩家的方向判断。'},
  {id:'carryCapacityKg',name:'负重基准',label:'负重基准',unit:'kg',max:null,active:true,description:'计算装备负荷的身体参照值，并非免费负重额度。',influence:'同样的装备重量，对负重基准较低的分身造成更大的动作与消耗负担。'},
  {id:'coldTolerance',name:'耐寒',label:'耐寒',unit:null,max:null,active:false,description:'相同冷暴露下，身体积累受冷负荷的差异。',influence:'预留维度；本版采用统一身体基准，受冷差异来自环境、装备与行动时间。'},
  {id:'heatTolerance',name:'耐热',label:'耐热',unit:null,max:null,active:false,description:'相同热暴露下，身体积累热负荷的差异。',influence:'预留维度；海岛与炎热城市玩法接入后再参与计算。'},
  {id:'mobilityRange',name:'活动范围',label:'活动范围',unit:null,max:null,active:false,description:'特定越障与攀爬动作需要的身体活动范围。',influence:'预留维度；当前没有独立判定，不展示虚构分数。'},
]);

export const SKILL_CATEGORIES=freezeRows([
  {id:'climbing',name:'攀登与冰雪',label:'攀登与冰雪',description:'冰壁、固定绳和山地攀登中的具体动作。',active:true},
  {id:'water',name:'水域活动',label:'水域活动',description:'海岛、湖泊和开放水域中的活动。',active:false},
  {id:'land',name:'陆地运动',label:'陆地运动',description:'骑行、越障和特殊地形移动。',active:false},
  {id:'exploration',name:'探索与记录',label:'探索与记录',description:'城市与自然场景中的定向和记录。',active:false},
  {id:'camp',name:'营地与应急',label:'营地与应急',description:'营地、补给和应急任务中的具体技能。',active:false},
]);

export const SKILLS=freezeRows([
  {id:'iceTool',category:'climbing',name:'冰镐使用',label:'冰镐使用',active:true,description:'朝冰壁支点完成抓点、上移与身体转移的技术。',influence:'本版用于贴壁短线的斜滑方向容错；仍需足够力量、抓地与体力。'},
  {id:'fixedRope',category:'climbing',name:'固定绳操作',label:'固定绳操作',active:true,description:'沿固定绳移动后，把身体重量稳定交到新脚点的技术。',influence:'本版用于外侧绳线的抓稳时间；不会扩大身体可达距离。'},
  {id:'rockMovement',category:'climbing',name:'岩壁移动',label:'岩壁移动',active:false,description:'岩壁上的选点、落脚与身体转移。',influence:'等待岩壁攀登任务接入。'},
  {id:'cramponTravel',category:'climbing',name:'冰爪行进',label:'冰爪行进',active:false,description:'穿着冰爪在雪冰面上行走的技术。',influence:'等待独立冰爪操作接入；当前抓地收益来自装备。'},
  {id:'swimming',category:'water',name:'基础游泳',label:'基础游泳',active:false,description:'水中漂浮、推进与换气的基础技能。',influence:'等待游泳挑战接入；不能据此推断可应对任意风浪。'},
  {id:'openWater',category:'water',name:'开放水域应对',label:'开放水域应对',active:false,description:'面对水流、浪与方向变化时的水域技术。',influence:'等待开放水域任务接入。'},
  {id:'snorkel',category:'water',name:'浮潜装备使用',label:'浮潜装备使用',active:false,description:'使用面镜、呼吸管和脚蹼的技术。',influence:'等待浮潜场景接入。'},
  {id:'scuba',category:'water',name:'水肺装备使用',label:'水肺装备使用',active:false,description:'使用水肺装备完成特定水下活动的技术。',influence:'等待水下场景接入。'},
  {id:'paddling',category:'water',name:'桨艇操作',label:'桨艇操作',active:false,description:'使用船桨控制方向与推进的技术。',influence:'等待桨艇任务接入。'},
  {id:'cycling',category:'land',name:'骑行',label:'骑行',active:false,description:'骑行中的控制、换向与地形应对。',influence:'等待骑行场景接入。'},
  {id:'obstacleTravel',category:'land',name:'越障',label:'越障',active:false,description:'在明确障碍上选择动作并完成身体转移。',influence:'等待越障任务接入；普通步行直接可用。'},
  {id:'skiing',category:'land',name:'滑雪',label:'滑雪',active:false,description:'雪上转向、速度与姿态控制。',influence:'等待滑雪任务接入。'},
  {id:'navigation',category:'exploration',name:'导航定向',label:'导航定向',active:false,description:'结合地图、地形和路标判断前进方向。',influence:'等待需要玩家定向的路线接入。'},
  {id:'terrainReading',category:'exploration',name:'地形辨识',label:'地形辨识',active:false,description:'从地形线索辨认可通行路径。',influence:'等待独立地形判断任务接入。'},
  {id:'photography',category:'exploration',name:'摄影',label:'摄影',active:false,description:'在光照、遮挡与取景约束下完成拍摄目标。',influence:'等待摄影挑战接入；不影响普通行走能力。'},
  {id:'campSetup',category:'camp',name:'营地搭建',label:'营地搭建',active:false,description:'根据场地与天气完成营地布置。',influence:'等待营地操作接入。'},
  {id:'supplyPlanning',category:'camp',name:'补给规划',label:'补给规划',active:false,description:'为路线分配水、食物与可携带资源。',influence:'等待独立补给规划任务接入。'},
  {id:'emergencyResponse',category:'camp',name:'应急处置',label:'应急处置',active:false,description:'在游戏事件中采取适合当前情境的应急动作。',influence:'等待具体事件规则接入。'},
]);

export const TECHNIQUE_PROFILES=Object.freeze({
  guided:Object.freeze({id:'guided',name:'入门档案',label:'入门档案',description:'已学习基础动作，按清楚的支点方向一步一步前进。',source:'游戏预设',skills:Object.freeze({iceTool:1,fixedRope:1})}),
  practiced:Object.freeze({id:'practiced',name:'熟练档案',label:'熟练档案',description:'同一身体，冰壁抓点容错更宽、沿绳抓稳更快。',source:'游戏预设',skills:Object.freeze({iceTool:2,fixedRope:2})}),
});

const levelNames=['未掌握','入门','熟练','精通'];
export function getSkillInfo(skillId,tier=null){
  const def=SKILLS.find(skill=>skill.id===skillId);
  if(!def)return null;
  const valid=typeof tier==='number'&&Number.isInteger(tier)&&tier>=0&&tier<=3;
  const value=def.active&&valid?tier:null;
  let effect=def.influence;
  if(value!==null&&skillId==='iceTool')effect=value>=2?'贴壁短线的方向容错更宽，仍须朝目标斜滑。':'贴壁短线需要清楚地朝目标方向斜滑。';
  if(value!==null&&skillId==='fixedRope')effect=`外侧绳线抓稳需${[.7,.5,.3,.2][value]}秒；身体与装备约束保持生效。`;
  const sceneLabel=({iceTool:'洛子壁单关练习',fixedRope:'洛子壁浅脚沿'})[skillId];
  const sceneEffect=skillId==='fixedRope'
    ? (value>=2?'浅脚沿更容易踩稳。负重、冰爪和手脚疲劳仍会影响落脚。':'浅脚沿的落脚余量较小。手臂累了，可以转到深脚窝歇手。')
    : effect;
  return {...def,tier:value,levelLabel:!def.active?'尚未接入':value===null?'未评估':levelNames[value],effect,sceneLabel,sceneEffect,source:'游戏预设'};
}

export function getParticipant({bodyId='agile',techniqueId='guided'}={}){
  const safeBody=Object.hasOwn(BODY_PROFILES,bodyId)?bodyId:'agile';
  const safeTechnique=Object.hasOwn(TECHNIQUE_PROFILES,techniqueId)?techniqueId:'guided';
  const technique=TECHNIQUE_PROFILES[safeTechnique];
  return {bodyId:safeBody,bodyName:safeBody==='endurance'?'耐力型':'敏捷型',body:structuredClone(BODY_PROFILES[safeBody]),
    techniqueId:safeTechnique,techniqueName:technique.name,techniqueDescription:technique.description,
    skills:{...technique.skills},source:'游戏预设'};
}

// The selected route reads one leaf skill. Parent categories never add bonuses.
// Missing fields in a v4.3 save explicitly retain the entry-level rules.
export function getWallTechnique(run,path=run?.local?.path){
  const skillId=path==='far'?'fixedRope':'iceTool';
  const raw=run?.skills?.[skillId];
  const tier=typeof raw==='number'&&Number.isInteger(raw)&&raw>=0&&raw<=3?raw:1;
  const skill=getSkillInfo(skillId,tier);
  return {skillId,name:skill.name,tier,levelLabel:skill.levelLabel,
    aimThreshold:skillId==='iceTool'?[.34,.25,.16,.12][tier]:.25,
    bearingSeconds:skillId==='fixedRope'?[.7,.5,.3,.2][tier]:.5,effect:skill.effect};
}
