const webJapan='https://web-japan.org/trends/cn/17_culture/pop170810.html';
const reporter='https://www.washimo-web.jp/Omunibus/Arekore-Kiminonawa.htm';
const still=(src,url,label,credit,caption)=>({type:'image',src,url,source:url,label,credit,caption,linkLabel:'查看画面出处'});
const anime=(localSrc,anchorId,anchorName,real,caption)=>({title:'《你的名字。》与现场',anchorId,anchorName,source:webJapan,caption,real,work:still(localSrc,reporter,'动画画面 · 展板实拍','© 2016「君の名は。」製作委員会 · Washimo 在飞驒古川樱花物产馆拍摄',anchorName+'在动画中的构图，展板现场翻拍。')});
export const comparisons={
 'hida-furukawa-station':[
  {...anime('./field-atlas/media/frames/hida-bridge-aligned.webp','bridge','北侧跨线桥',{src:'./field-atlas/media/frames/hida-bridge-real-hd.webp',portraitSrc:'./field-atlas/media/frames/hida-bridge-real-portrait.webp',caption:'从北侧跨线桥俯看两条站台。',credit:'Asturio Cantabrio · CC BY-SA 4.0',source:'https://commons.wikimedia.org/wiki/File:JR_Hida_Furukawa_Station_ac_(1).jpg'},'同机位俯瞰高山本线双站台，左右拖动拉幕可见铁轨、站台与远端跨线通道一一重合。'),work:{...still('./field-atlas/media/frames/hida-bridge-aligned.webp',reporter,'动画画面 · 展板实拍','© 2016「君の名は。」製作委員会 · Washimo 在飞驒古川樱花物产馆拍摄','北侧跨线桥在动画中的构图，展板现场翻拍。'),portraitSrc:'./field-atlas/media/frames/hida-bridge-work-portrait.webp'}},
  anime('./field-atlas/media/frames/hida-shrine.jpg','shrine','气多若宫神社',{src:'./field-atlas/content/media/hida/shrine.webp',caption:'气多若宫神社的参道与台阶。',source:'https://www.hida-kankou.jp/courses/73'},'泷在这里向人打听消息。树林遮住了殿宇，人物背后的长石阶透露了位置。')
 ],
 paris:[{title:'《盗梦空间》的桥廊',anchorId:'trail-start',anchorName:'比尔阿克姆桥',source:'https://www.extstreet.com/Inception.html',caption:'约 32 分 30 秒，两人走在桥柱之间。对照铁柱的间距与上层铁路，能认出拍摄地点。',real:{src:'./assets/activity-preview/panorama-stills/paris.webp',caption:'桥廊的夜间实拍，与电影拍摄方向、时段有所差别。'},work:still('./field-atlas/media/frames/paris-inception.jpg','https://www.extstreet.com/Inception.html','电影画面','《Inception》2010 · 取景索引 Ext.Street','Cobb 与 Ariadne 在比尔阿克姆桥下。')}],
 'philadelphia-rocky-steps':[{title:'洛奇跑上哪一段台阶？',anchorId:'place',anchorName:'艺术博物馆东侧台阶',source:'https://www.visitphilly.com/articles/philadelphia/quintessential-rocky-tour-of-philadelphia/',caption:'约 1 小时 13 分，训练中的洛奇来到台阶旁。回看现场，上方的平台连着通向市区的长轴线。',real:{src:'./assets/interest-issue/arts-rocky-east-steps.avif',caption:'费城艺术博物馆东侧台阶正面，实拍角度与电影不同。'},work:still('./field-atlas/media/frames/philadelphia-rocky-steps.jpg','https://www.extstreet.com/Rocky.html','电影画面','《Rocky》1976 · 取景索引 Ext.Street','训练段落的台阶地点，画面摄于天色较暗时。')}]
};

import {pilgrimagePairs} from './pilgrimage-pairs.mjs';
import {JAPAN_SEEDS} from '../japan-places.mjs';
for(const [id,rows] of Object.entries(pilgrimagePairs)){
 const title=JAPAN_SEEDS.find(p=>p.id===id)?.title || '你的名字。';
 for(const row of rows){
  const ep=row.ep==null?'':(/^\d+$/.test(String(row.ep))?'第 '+row.ep+' 集':String(row.ep));
  const seconds=row.seconds;
  const time=Number.isFinite(seconds)?[...(seconds>=3600?[Math.floor(seconds/3600)]:[]),String(Math.floor(seconds/60)%60).padStart(2,'0'),String(seconds%60).padStart(2,'0')].join(':'):'';
  row.title='《'+title+'》与现场';row.work.label=['作品画面',ep,time].filter(Boolean).join(' · ');
 }
 comparisons[id]=rows;
}
