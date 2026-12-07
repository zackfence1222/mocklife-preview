// zone is a fraction of the demo's uphill section, measured in route distance.
// It places an optional reading near relevant terrain; it does not locate a
// historical event or a present-day rope, camp or crevasse on the game mesh.
export const ROUTE_STORIES = [
  {
    id: 'khumbu-icefall-doctors',
    sectionId: 'bc-c1',
    zone: [0.18, 0.41],
    year: '1997 年起',
    label: '昆布冰瀑',
    title: '每个攀登季，都要重新找路',
    look: '顺着路旗找下一处梯桥。你只跨一次，开路队却要反复回来，确认这条路还能走。',
    body: '冰川始终在移动，一条昨天还能走的路，今天可能就得绕开。自1997年起，尼泊尔的萨加玛塔污染控制委员会受托维护冰瀑通路；被称为“冰瀑医生”的队员，要在整个攀登季反复巡查。',
    source: {
      label: 'SPCC · 昆布冰瀑开路与维护',
      url: 'https://www.spcc.org.np/our-engagement/khumbu-icefall-route-construction',
    },
  },
  {
    id: 'western-cwm-rope-bridge',
    sectionId: 'c1-c2',
    zone: [0.22, 0.75],
    year: '1952 年',
    label: '西冰斗',
    title: '要走进这条谷，先得跨过一道缝',
    look: '回望谷口，再转身朝谷底伸展的方向看。',
    body: '1952年春，瑞士队前面横着一道几乎贯穿冰川的大裂隙。队员让·阿斯佩尔等人设法架起绳桥，此后队伍才得以穿过西冰斗，探出通往南坳的路。这里讲的是进入冰斗的历史，裂隙会随冰川移动。',
    source: {
      label: '《美国高山年鉴》· 1952年瑞士探险队记录',
      url: 'https://publications.americanalpineclub.org/articles/12195339700',
    },
  },
  {
    id: 'lhotse-ang-nyima',
    sectionId: 'c2-c3',
    zone: [0.30, 0.70],
    year: '1953 年 5 月',
    label: '洛子壁',
    title: '从帐篷门口向下凿阶',
    look: '侧过身看坡面。沿陡壁向上与横着切过它，坡度在眼前是什么样子？',
    body: '5月12日，安·尼玛和乔治·洛在洛子壁凿冰、固定绳索。洛记得，他们交替遇到陡峭的青冰和齐膝深的积雪。第二天，开路队又从帐篷门口向下凿阶，让后面的负重队能通过。',
    source: {
      label: '乔治·洛 · 《喜马拉雅杂志》洛子壁亲历',
      url: 'https://www.himalayanclub.org/hj/18/1/everest-1953-1/',
    },
  },
  {
    id: 'south-col-two-silhouettes',
    sectionId: 'c3-c4',
    zone: [0.29, 0.73],
    year: '1953 年 5 月 26 日',
    label: '通往南坳',
    title: '云隙里出现了两个人影',
    look: '朝南坳上方的山脊望去，留意坡面与天际线相接的地方。',
    body: '希拉里回忆，他和丹增横向走近南坳时，曾从云隙中看见两个小点在南峰移动。那是先一组的埃文斯和布尔迪永。当天下午，两人撤回南坳，把氧气设备出的问题和南峰上的情形告诉了下一组。',
    source: {
      label: '埃德蒙·希拉里 · 《喜马拉雅杂志》冲顶回忆',
      url: 'https://www.himalayanclub.org/hj/18/1/everest-1953-1/',
    },
  },
  {
    id: 'summit-ridge-oxygen-tube',
    sectionId: 'c4-summit',
    zone: [0.16, 0.41],
    year: '1953 年 5 月 29 日',
    label: '东南山脊',
    title: '走在前面的人停了下来',
    look: '顺着山脊往高处看，再回望此前走过的坡面。',
    body: '在南峰以上，希拉里发现丹增落后，喘得厉害。他检查氧气装置，发现出气管被冰堵住。清掉冰后，丹增的呼吸随即缓解，两人继续前进。这是首登当天发生在更高处的一幕。',
    source: {
      label: '埃德蒙·希拉里 · 《高山杂志》首登自述',
      url: 'https://www.alpinejournal.org.uk/Contents/Contents_1954_files/AJ59%201954%20235-238%20Hillary%20Everest%20%284%29.pdf',
    },
  },
];

// Regional trade-off as described in NASA's April 2015 publication. This
// is an explanatory section diagram, never a historical track or game fork.
export const KHUMBU_ROUTE_CHANGE = Object.freeze({
 title:'短的一线，为什么要改？',
 rim:{name:'北侧边缘',gain:'在冰瀑里走的时间较短',cost:'靠近西肩，暴露在上方坠冰之下'},
 central:{name:'中央一带',gain:'离西肩更远',cost:'绕行冰塔，穿过更多裂隙'},
 event:'2014 年 4 月 18 日，西肩的冰块崩落，击中了从大本营向一号营地运送装备的队伍，16 位尼泊尔向导遇难。',
 change:'2015 年提出的方案把通路往中央移。它减少了一种暴露，也让开路人面对另一种困难。',
 source:{label:'NASA · 事发地区与拟议路线原图',url:'https://science.nasa.gov/earth/earth-observatory/return-to-everest-85710/'}
});
