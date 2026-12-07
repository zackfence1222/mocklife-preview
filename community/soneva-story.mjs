const footage = {name:'The Luxury Travel Expert · Soneva Jani 实拍',url:'https://www.youtube.com/watch?v=P2eKSeWyfvE'};
const still = './scene-visits/tabuhan/journey/media/arrival.jpg';
const villa = './scene-visits/covers/r03-water-villa.webp';

export const sonevaDiveStory = {
  id:'soneva-villa-to-reef', placeId:'soneva-jani-water-villa',
  placeName:'马尔代夫 · Soneva Jani 水屋', category:'海岛与水下', format:'潜水手记',
  title:'在马尔代夫睡醒，带上相机去潜水',
  dek:'沿着水屋走到露台，选一双脚蹼。等船到了，今天想留的照片在水面以下。',
  tags:['马尔代夫','水屋','潜水','珊瑚','Tabuhan','Soneva Jani'],
  coverLabel:'马尔代夫 · 诺努环礁', source:footage,
  photoLead:{image:still,imageAlt:'从空中看马尔代夫礁湖上的水屋',caption:'Soneva Jani 抵达航拍。',
    imageCredit:'The Luxury Travel Expert',imageSource:footage,
    imageLicense:{name:'经授权在本试玩站展示',url:'./scene-visits/tabuhan/journey/credits.html'}},
  articleCaptions:['从空中认出礁湖里的水屋。','进到水屋，露台外就换成了一整片海。'],
  beats:[
    {title:'海上这排屋子',text:'先从空中认出水屋，再走进屋里，看海面怎样从窗口延伸到露台。'},
    {title:'这次想拍珊瑚',text:'在屋里带上水下相机，出海后自己游近礁面取景。这趟虚拟旅程把马尔代夫的水屋与印尼 Tabuhan 的调查礁区接在一起。',
      image:villa,imageAlt:'可在其中行走的水屋与礁湖场景',caption:'Soneva Jani 水屋的三维场景。',
      frameLabel:'Soneva Jani 水屋 · 三维场景',imageCredit:'MockLife · R03 场景取景',
      imageSource:{name:'水屋与水下素材',url:'./scene-visits/tabuhan/journey/credits.html'}},
  ],
};
