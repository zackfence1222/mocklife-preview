const coverBase = './assets/national-trails/covers/cygnes';
export const CYGNES_TRAIL = Object.freeze({
  discoveryHints:false,
  name:'巴黎天鹅岛', short:'塞纳河中的林荫长岛', walkArea:'天鹅岛林荫道', area:'巴黎', english:'Allée des Cygnes · Île aux Cygnes',
  country:'FR', countryName:'法国', continent:'europe', continentName:'欧洲', region:'法兰西岛', activity:'citywalk',
  start:'比尔哈凯姆桥梯口', end:'自由女神像前的岛尖', lat:48.8555794, lon:2.2875833, 
  invitation:'从比尔哈凯姆桥下到河中央，沿塞纳河走到岛尖。',
  about:'十九世纪修筑的船运堤坝后来成为一条林荫散步道。北端是比尔哈凯姆双层桥，中段是鲁埃勒铁路桥，西南端的自由女神像迎着下游。',
  dataNote:'步道、岛岸、房屋轮廓与树木位置均已登记。桥梁构件、树冠、沿岸立面和模拟行人根据现场类型重建。',
  source:'https://www.paris.fr/lieux/allee-des-cygnes-2875', factSources:['https://opendata.paris.fr/explore/dataset/les-arbres/','https://geoservices.ign.fr/bdtopo'],
  aliases:['Île aux Cygnes','Allée des Cygnes','天鹅岛','鲁埃勒','Pont Rouelle','Statue de la Liberté','格勒内勒桥'],
  surface:'gravel',wind:2.1,tint:'#c9be9e',vista:{label:'看向自由女神像',target:[2.2797012,48.8500236],pitch:.19},
  cover:{path:coverBase+'-thumb.webp',largePath:coverBase+'.webp',creditsFile:coverBase+'-credits.json',subject:'巴黎天鹅岛与塞纳河两岸',position:'50% 52%',width:464,height:348,author:'Adrian Pingstone',license:'Public domain',sourceUrl:'https://commons.wikimedia.org/wiki/File:Paris_View_from_the_Eiffel_Tower_third_floor_Ile_aux_Cygnes.jpg'},
  subject:'巴黎天鹅岛与塞纳河两岸',focus:'50% 52%',thumbHeight:348
});
