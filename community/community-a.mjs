// Demo bylines for original commentary. Match on the existing story id so
// frame captions, photographers, source links, licences and artefacts stay
// with the photographs. Each note names its visual and factual references.
export const voices = [
  { id: 'zhou-replays', name: '阿周看回放', bio: '喜欢把比赛停在胜负还没分的时候，也翻老游戏的说明书。' },
  { id: 'li-storyboard', name: '梨子画分镜', bio: '看动画时老走神，想知道摄影机摆在哪儿。' },
  { id: 'jiu-bside', name: '阿玖的唱片袋', bio: '唱片翻过来读封套，演出看到谢幕才舍得走。' },
  { id: 'xu-worktable', name: '小许的工作台', bio: '遇见做得漂亮的东西，总想看一眼做它的工具。' },
  { id: 'dou-crust', name: '豆豆挑脆边', bio: '煎饼爱吃边，逛菜摊最想知道这一样该怎么下锅。' },
];

export const posts = [
  // desk-ti6-hall.avif (frames[0].caption and date); artifact.rounds; source.
  {
    id: 'seattle-ti6-comeback', voice: 'zhou-replays', format: '逐局回放',
    title: '记得 Wings 举盾，还记得谁先拿一分吗？',
    body: '西雅图这张看台照里，头顶的大屏比台上的人醒目多了。要给一个没看过 TI6 的朋友讲这场决赛，我会把比分停在 0 比 1。让他先选一队，再往下看。',
    beats: [
      { title: '比分左边是谁', text: '左边是 Wings，右边是 Digital Chaos。第一局结束，领先的是右边。逐局往后翻，哪一局结束时，领先的一方第一次换到了左边？' },
      { title: '照片的日历早了三格', text: '场馆照拍于 2016 年 8 月 10 日。8 月 13 日才是这场决赛。把两段记录放在一起，可以挑一个看得见大屏的座位，再读那天的比分。' },
    ],
  },
  // objects-fenway-monster-ladder.avif and objects-fenway-game-evening.avif;
  // artifact (frame 0 hit region), detail and MLB source.
  {
    id: 'boston-fenway-ladder', voice: 'zhou-replays', format: '看台找物',
    title: '芬威留着一架会改球路的梯子',
    body: '计分牌上方那一小排横档，离远一点就会和绿墙混在一起。这是芬威球场的一架梯子。假如你守在外场，一颗球撞上横档拐了个弯，你是停下来等裁判，还是赶紧去追？',
    beats: [
      { title: '顺着计分牌往上找', text: '先找红袜图案，再看它右边那一竖窄窄的横档。墙顶原先装过拦球网，这把梯子是留给上去捡球的工作人员的。' },
      { title: '我的选择是追', text: '按芬威的场地规则，撞梯之后球仍在比赛中。1963 年迪克·斯图尔特那一球就撞过梯子。等守备方把球追回来，他已经绕完四个垒了。' },
    ],
  },
  // arts-frisco-brown-box.avif, particularly the cables and console switches;
  // detail and Smithsonian source document the original, caption the replica.
  {
    id: 'frisco-switches-before-cartridges', voice: 'zhou-replays', format: '双人开局',
    title: '来打双人吗？先研究一下这排开关',
    body: '我和朋友要是分这套游戏机，展柜里靠前的两个木纹小盒正好一人一个。最忙的是后面那个大盒子。数数面板上两排开关，光选游戏就够两个人商量一阵。',
    beats: [
      { title: '开局前要对纸卡', text: '早期原型把好几种游戏做进了机器。选好一种，两个人可以分工，一个看纸卡报位置，一个照着拨。轮到控制游戏时，手才回到前面的旋钮上。' },
      { title: '木纹也有做法', text: '弗里斯科展出的是发明人拉尔夫·贝尔制作的复原机。史密森学会的原型档案记着一个小细节，盒子外面那层木纹是带背胶的贴皮。' },
    ],
  },
  // arts-hida-platforms.avif and arts-hida-platform-snow.avif; compare
  // frames[0..1] with Hida City's course in source and detail[0].
  {
    id: 'hida-tracks-through-the-lens', voice: 'li-storyboard', format: '两格分镜',
    title: '把《你的名字。》这一站画成两格',
    body: '第一格我只画飞驒古川站的站台边缘，两条线朝山脚慢慢合拢。第二格换到雪天，从棚子下面看一列车迎面停着。两张图摆在一起，同一站忽然有了两个主角。',
    beats: [
      { title: '远景只留几根线', text: '飞驒市的巡礼路线把跨线桥列作取景点。对着晴天那张，用手遮住山和房子，铁轨与站台仍把目光引向同一处。画这一格，空车站也够用。' },
      { title: '第二格把人放低', text: '看雪地那张，左侧棚檐压暗了画面，亮处的列车一下有了分量。这一格是我用另一张实景照接的分镜。你会把车头留在阴影边，还是画面正中？' },
    ],
  },
  // japan/ui-shimokitazawa-shelter.webp, frames[0], tags and Anitabi
  // location in field-atlas/japan-places.mjs.
  {
    id: 'jp-shimokitazawa-shelter-on-location', voice: 'li-storyboard', format: '场景速写',
    title: '《孤独摇滚！》这间 Live House，先画那道扶手',
    body: '给下北泽这处入口画速写，我第一笔会沿右手的扶手往下拉，第二笔补楼梯尽头那块发亮的招牌。剩下的海报哪怕只画成几块颜色，也看得出舞台藏在地下。',
    beats: [
      { title: '海报贴在了哪一面', text: '楼梯左边是小方砖和成片海报，右边一盆盆绿植还挨着街面。沿扶手向下看到招牌的高度，就能猜出楼梯落下去有多深。' },
      { title: '把两个名字记在草图背面', text: '《孤独摇滚！》第一集里的场馆叫 STARRY。巡礼资料把这个镜头对应到下北泽 SHELTER。照片里能找到的是现实场馆的招牌。' },
    ],
  },
  // arts-abbey-crossing-front.webp and arts-abbey-crossing-side.avif;
  // The Beatles' official cover shoot account linked in source.
  {
    id: 'abbey-six-exposures', voice: 'jiu-bside', format: '唱片封套',
    title: '就这几道白杠，我认出是哪张唱片了',
    body: '把这两张艾比路街景摊在一张唱片大小的方纸上，我想留正对斑马线的那张。车和行人各走各的，可我脑子里那四个人已经排好队了。换到侧面，这个念头就淡了。',
    beats: [
      { title: '两张街景，挑一张当封面', text: '正面照把白条横铺在最前面，远处的树向街心合拢。人行道旁拍的那张，红砖楼沿街排开，视线会跟着往前走。你先认出的是哪张？' },
      { title: '唱片店里看到的是第五张', text: '乐队官网记下了拍封面那天的次数。1969 年 8 月 8 日，四个人来回走了三趟，伊恩·麦克米伦从梯子上拍下六张，最终选中第五张。这里的两张照片给这次取景补了街道的模样。' },
    ],
  },
  // arts-hanoi-water-players.avif and arts-hanoi-water-curtain-call.avif;
  // theatre's account of bamboo rods in detail and source.
  {
    id: 'thang-long-water-curtain', voice: 'jiu-bside', format: '谢幕相册',
    title: '河内水偶戏，我把谢幕也算进正片',
    body: '第一张里几张小脸围在绿帘子前，低头还能看见它们在水里的影子。翻到谢幕照，真人站进了小木人刚刚待过的水池。我喜欢把这两张来回看，第二遍才会留意那双手。',
    beats: [
      { title: '水线以下藏着什么', text: '木偶露在水面的只有半截身子。按升龙剧院介绍的演法，艺人在帘后用藏在水下的竹杆操偶。再看偶身旁边的涟漪，动作忽然有了来处。' },
      { title: '等一等最右边的人', text: '谢幕照里，艺人衣袖、手和长杆终于能在同一眼里看清。沿着右侧的杆子看回池中央，帘前那几步小小的动作，原来要从这么远的地方送过去。' },
    ],
  },
  // everyday-antwerp-ink-ball-press.avif and everyday-antwerp-lead-type-case.avif;
  // museum workshop process in source.
  {
    id: 'antwerp-printing-ink-ball', voice: 'xu-worktable', format: '工具猜想',
    title: '印刷机旁的小圆墩，握把在上面',
    body: '安特卫普这间印刷坊，我最想拿起来掂掂的是桌上那只小圆墩。窄柄朝上，圆肚子贴桌面。猜它怎么用时，可以先去下一张字盘里挑一格铅字，想想要怎么给那么多字一起上墨。',
    beats: [
      { title: '那只圆肚子叫墨球', text: '握住短柄，宽圆的那面就能给排好的一版字上墨。纸随后压上去。小小一个木柄正好握在手里，桌后那台高过人头的印刷机也得等它忙完。' },
      { title: '改个错字还得回这里', text: '字盘里有的格子塞得满满的，有的只剩一排。排字工把铅字一枚一枚取出来，先排成行，再拼成整页。等校样印出来，发现一个错字，又得把它亲手换掉。' },
    ],
  },
  // arts-oortman-dollhouse.avif and arts-oortman-parlour.avif; museum
  // provenance and crafts in detail and Rijksmuseum source.
  {
    id: 'oortman-room-within-room', voice: 'xu-worktable', format: '微缩家具',
    title: '给你一把这间小客厅的椅子，你坐哪儿？',
    body: '柜门一开，三层楼的小房间一起亮相。翻到客厅特写，我开始认真挑座位了。我要靠墙的那把，隔着小桌正好看一整面风景画。再看一次全景，刚才动了多少心思，全在柜子里的一小格。',
    beats: [
      { title: '柜门一合，三层楼都收起来了', text: '这座玩偶屋由阿姆斯特丹的佩特罗内拉·奥尔特曼委托制作。篮子、银器和玻璃件都请了相应的工匠。把客厅缩小，需要做的工种反倒一点也没少。' },
      { title: '椅脚也有自己的影子', text: '侧着放的几把椅子，椅腿在地板上各自投下一点暗影。桌子边上还特意留下了能让人走过去的空隙。看着这个距离，我都快忘了自己根本坐不进去。' },
    ],
  },
  // everyday-singapore-wedding-table-cover.avif and everyday-singapore-wedding-bead-bird.avif;
  // object made in Penang, displayed in Singapore, per museum source/detail.
  {
    id: 'singapore-beaded-wedding-table', voice: 'xu-worktable', format: '针脚放大',
    title: '这一桌的花和鸟，该从哪一边看？',
    body: '站在图的这一头，鸟儿朝着你；顺着桌边换个方向，又有别的鸟正好转过身来。新加坡土生文化馆里的这块槟城婚桌罩，让我想到婚宴同桌的人，各自坐下都有点东西可看。',
    beats: [
      { title: '把手指停在白鸟的弯喙上', text: '看局部，沿着鸟喙向下挪到蓝底和花瓣相交的地方。鸟、花、底色全由细小的玻璃珠拼出来。最费眼的地方，偏偏是一大片看起来普普通通的底色。' },
      { title: '想象桌上摆好了碗', text: '这件桌罩来自槟城，约制于 1920 年。按馆方记录，新人婚后的第一餐会用到这样一张桌子，桌罩上还要再摆银器和瓷器。花鸟是从杯碗之间露出来的。' },
    ],
  },
  // everyday-seoul-mung-bean-frying.avif and everyday-seoul-mung-bean-mill.avif;
  // VisitKorea's vendor listing in source, with recipe particulars in detail.
  {
    id: 'seoul-mung-bean-griddle', voice: 'dou-crust', format: '煎锅边上',
    title: '如果分这张绿豆饼，脆边留给我',
    body: '首尔广藏市场这锅饼，一眼先挑前排那张，绕着边的一圈已经煎深了。翻到石磨那张就有点意外，进锅以前的绿豆浆是很嫩的浅黄色。把两张倒过来看，像把火刚刚点上。',
    beats: [
      { title: '靠边一口，靠中间一口', text: '前面的饼边浸着油，已经变成深金色，中心还能看见磨碎的颗粒。要是分到一角，我会把厚的那头蘸点酱油，薄边留到最后单吃。' },
      { title: '倒回石磨这一张', text: '浅黄色的浆旋出了一圈圈纹路。韩国观光公社介绍的顺姬家，磨好绿豆还会拌进泡菜、蕨菜和猪肉末才下锅。原来刚才那口饼里，能嚼到的不止豆粒。' },
    ],
  },
  // everyday-istanbul-dried-peppers-aubergines.avif and everyday-istanbul-tomato-and-okra.avif;
  // market identification and dried vegetable preparation in source/detail.
  {
    id: 'istanbul-hanging-aubergines', voice: 'dou-crust', format: '认菜小抄',
    title: '菜摊上这串小杯子，可以连杯吃掉',
    body: '伊斯坦布尔的埃及香料市场，把菜也串起来卖。红椒旁那串深紫色的东西，远看像珠子，凑近照片看，颗颗都有一圈浅色的杯口。看到这个形状，我就开始琢磨里面能塞多少米。',
    beats: [
      { title: '看杯口就认得出茄子', text: '干茄壳里面浅，外皮深，朝外的口子最好认。做土耳其酿菜 dolma，可以先把干壳煮软，再填进米、肉末和洋葱。壳和馅最后一口吃下去。' },
      { title: '下一串留给你猜', text: '另一张里，橙红色的一串层层叠起来，旁边的绿色小段挤得更紧。前面是干番茄，后面是秋葵。两张看完，我逛这种摊最想找的还是那只紫皮小杯。' },
    ],
  },
];
