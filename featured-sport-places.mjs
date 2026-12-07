// Additional points for the two themed collections. Coordinates locate a court,
// island, or reef; these preview-only records do not confer training or access.
const records=[
 {id:'shanghai-qizhong-court',name:'上海旗忠中央球场',activity:'tennis',country:'CN',countryName:'中国',region:'asia',regionName:'亚洲',city:'上海',
  lat:31.042088,lon:121.355522,scope:'tennis-court',location:'https://en.wikipedia.org/wiki/Qizhong_Forest_Sports_City_Arena',info:'https://en.rolexshanghaimasters.com/en/faqs',
  subject:'旗忠森林体育城中央球场',story:'从中央球场向上看，上海旗忠网球中心的屋顶以白玉兰花瓣为造型。这里是上海大师赛的场地。',aliases:['上海大师赛','Shanghai Masters','Qi Zhong Stadium']},
 {id:'sanya-wuzhizhou',name:'蜈支洲岛珊瑚海域',activity:'diving',country:'CN',countryName:'中国',region:'asia',regionName:'亚洲',city:'三亚',
  lat:18.309444,lon:109.762778,scope:'island-reference',location:'https://www.wikidata.org/wiki/Q8039419',info:'https://www.visitsanya.com/zh/destination/三亚蜈支洲岛旅游区',
  subject:'蜈支洲岛与海洋牧场',story:'海南海棠湾外的蜈支洲岛以珊瑚礁与潜水活动闻名。图钉定位岛屿，周边水域有珊瑚修复和海洋牧场实践。',aliases:['蜈支洲岛','海南潜水','Wuzhizhou']},
 {id:'shark-yolanda-reef',name:'鲨鱼礁与约兰达礁',activity:'diving',country:'EG',countryName:'埃及',region:'africa',regionName:'非洲',city:'穆罕默德角',
  lat:27.72521,lon:34.25889,scope:'dive-site',location:'https://www.padi.com/dive-site/egypt/shark-yolanda-reef-ras-mohammed/',info:'https://www.padi.com/dive-site/egypt/shark-yolanda-reef-ras-mohammed/',
  subject:'红海穆罕默德角的双礁',story:'西奈半岛南端的两座礁体相邻。鲨鱼礁一侧是陡峭的礁壁，约兰达礁附近散落着沉船遗物。',aliases:['Ras Mohammed','Shark Reef','Yolanda Reef','红海潜水']},
];
export const FEATURED_SPORT_PLACES=records.map(p=>({
 id:p.id,name:p.name,shortName:p.name,lat:p.lat,lon:p.lon,country:p.country,countryName:p.countryName,parentCity:p.city,
 kind:p.activity==='tennis'?'city':'diving',region:p.regionName+' · '+p.countryName,regionCode:p.region,continent:p.region,continentName:p.regionName,
 locationScope:p.scope,coordinateStatus:'approximate-reference',geoSourceUrl:p.location,sourceUrl:p.info,searchAliases:p.aliases,
 activityType:p.activity,experienceType:p.activity,experienceLabel:p.activity==='tennis'?'网球':'潜水',
 playable:false,previewOnly:true,contentStatus:'preview',duration:'地点预览',abilities:[],skills:[],
 description:p.story,subtitle:p.subject,teaser:p.subject,challengeTitle:p.subject,
 previewProfile:{activity:p.activity,focus:{label:p.name,lat:p.lat,lon:p.lon,scope:p.scope,sourceUrl:p.location},keyPoints:[],route:null,extent:null,heading:null,sourceUrls:[p.info],coverage:'geographic-reference',subject:p.subject,limitations:'地点参照坐标，用于场景探索。'},
}));
export const FEATURED_SPORT_READINGS=Object.fromEntries(records.map(p=>[p.id,{chapters:[{
 id:'place',title:p.subject,paragraphs:[p.story],facts:[],sourceCheckedAt:'2026-11-05',sourceUrls:[...new Set([p.info,p.location])],
}]}]));
