// 環保小島：初學者版主程式
// 已填入你先前提供的 Teachable Machine 模型網址。
const MODEL_URL = "https://teachablemachine.withgoogle.com/models/-cTwDU-Rn/";
// Firebase 雲端連線設定
const firebaseConfig = {
  apiKey: "AIzaSyAa13in918MwOd4EMqowL-oZ_U-HG7PRgc",
  authDomain: "eco-island-school.firebaseapp.com",
  projectId: "eco-island-school",
  storageBucket: "eco-island-school.firebasestorage.app",
  messagingSenderId: "1054504887734",
  appId: "1:1054504887734:web:40515ed9cb28e84aa78d17",
  measurementId: "G-64TKRM7Z4P"
};

// 啟動 Firebase
firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();
const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "ecoIslandSave_v2";
// AI 辨識錯誤回報紀錄
const REPORT_STORAGE_KEY = "ecoIslandReports_v1";
let aiReports = JSON.parse(
  localStorage.getItem(REPORT_STORAGE_KEY) || "[]"
);
const UNLOCK_COST = 40;
const EXP_PER_CORRECT = 20;
const FOG_COUNT = 6;
const BUILDINGS = {
  house: {
    cost: 60,
    emoji: "🏡",
    name: "溫馨小屋",
    unlockExp: 0
  },

  garden: {
    cost: 40,
    emoji: "🌳",
    name: "綠意庭院",
    unlockExp: 0
  },

  windmill: {
    cost: 80,
    emoji: "🌬️",
    name: "環保風力屋",
    unlockExp: 100
  },

  solar: {
    cost: 100,
    emoji: "☀️",
    name: "太陽能中心",
    unlockExp: 200
  },

  recycling: {
    cost: 120,
    emoji: "♻️",
    name: "資源回收站",
    unlockExp: 300
  }
};
let saveData = {
  nickname: "",
  exp: 0,
  built: [],
  quizDone: [],
  unlockedLand: 0,
  totalRecognitions: 0,
  totalQuizzes: 0,
  totalCorrect: 0,
  totalAnswered: 0,
  totalEarnedExp: 0
};
let model = null;
let webcam = null;
let selectedImage = null;
let currentCategory = null;
let quizIndex = 0;
let quizAnswered = false;
let quizQuestions = [];

const QUIZ_QUESTION_COUNT = 2;
let pendingBuildType = null;
// Firebase 玩家登入與雲端同步狀態
let currentUser = null;
let cloudReady = false;


const knowledge = {
  "一般垃圾": {
    title: "一般垃圾：分類與資源判斷",
    text: "一般垃圾是指不適合資源回收，也不屬於廚餘的廢棄物。不過，物品是否能回收不能只憑外觀判斷，還需要考慮材質、污染程度及所在地的回收規定。",
    questions: [
      {q:"一張衛生紙使用後沾有水分，通常應如何分類？",a:["紙類回收","一般垃圾","紙餐具回收"],correct:1},
      {q:"某物品由多種材質組成，且無法簡單拆解，最適合採取哪種處理方式？",a:["直接認定為紙類","依所在地複合材質處理規定分類","只依外觀最明顯的材質分類"],correct:1},
      {q:"下列哪一種情況最可能使原本可回收的物品失去回收資格？",a:["物品表面有材質標示","物品受到嚴重油污污染","物品曾經被使用過"],correct:1},
      {q:"一件物品仍可正常使用，但外觀有些磨損，較符合哪種環保原則？",a:["立即丟棄並購買新品","優先考慮繼續使用或轉送","拆解後全部當一般垃圾"],correct:1},
      {q:"為什麼不能只依照物品的顏色判斷垃圾分類？",a:["顏色與實際材質不一定有關","相同顏色一定代表相同材質","所有深色物品都不能回收"],correct:0},
      {q:"一件物品標示可回收，但所在地沒有收受該類物品，應如何處理？",a:["不管規定直接放入回收桶","依所在地實際清運規定處理","放入任何一種回收桶即可"],correct:1},
      {q:"垃圾分類的主要目的除了減少垃圾量，還包括什麼？",a:["降低後續資源處理與再利用的困難","讓所有廢棄物都能直接再製","完全避免任何垃圾產生"],correct:0},
      {q:"下列哪個行為最符合源頭減量的概念？",a:["購買商品後再進行分類","選擇耐用且可重複使用的用品","將所有垃圾集中焚燒"],correct:1},
      {q:"某物品原本具有回收價值，但因長期混入其他廢棄物而受到嚴重污染。下列哪個判斷最合理？",a:["只要材質可回收，就不受污染程度影響","實際回收方式還需考慮污染程度及處理條件","只要清洗外觀，就一定能恢復原本的回收價值"],correct:1},
      {q:"某社區增加了回收桶數量，但居民仍大量購買一次性用品。若希望進一步降低垃圾總量，最應優先改善什麼？",a:["持續增加回收桶數量","提高垃圾集中清運的頻率","從消費與使用階段減少不必要的廢棄物"],correct:2},
      {q:"某物品同時具有回收價值與嚴重污染問題，為什麼不能只根據材質決定回收方式？",a:["因為材質不會影響回收","因為污染程度可能影響回收處理的可行性","因為所有受污染物品都會變成廚餘"],correct:1},
      {q:"某社區發現垃圾總量增加，但回收量也同步增加。下列哪個推論最合理？",a:["回收量增加代表垃圾總量必定減少","回收量增加不代表源頭廢棄物產生量已經下降","只要回收量增加，就不需要減少消費"],correct:1},
      {q:"一件產品使用多種材料製造，且拆解成本很高。從產品設計角度，哪種改良最有助於未來回收？",a:["增加更多不同材質","減少不必要的複合材質並提高拆解便利性","使用更多永久性黏著劑"],correct:1},
      {q:"下列哪個情況最能說明「源頭減量」與「資源回收」的差異？",a:["購買可重複使用的水瓶屬於源頭減量，使用後分類回收屬於資源回收","兩者完全相同","源頭減量只適用於食品垃圾"],correct:0},
      {q:"若一項垃圾分類政策只增加回收設施，卻沒有改善民眾分類知識，最可能出現什麼問題？",a:["分類錯誤可能持續發生，影響回收品質","所有垃圾會自動正確分類","一般垃圾會全部變成可回收物"],correct:0}
    ]
  },

  "紙餐具": {
    title: "紙餐具：複合材質與回收判斷",
    text: "紙餐具可能包含防水塗層、塑膠淋膜或其他複合材質，因此不能只因為外觀是紙製品就當作一般紙類回收。回收前應倒空內容物、適當清理，並依所在地規定分類。",
    questions: [
      {q:"紙杯內側有一層防水淋膜，為什麼不能直接認定它是一般紙類？",a:["因為淋膜可能使它成為複合材質","因為白色紙杯不能回收","因為所有紙杯都是塑膠製成"],correct:0},
      {q:"紙餐盒內殘留大量食物油污，最適當的處理方式是？",a:["直接與乾淨紙張混合","先依規定清理，並依所在地分類方式處理","泡水後就一定能當一般紙類回收"],correct:1},
      {q:"下列哪個因素最能影響紙餐具的回收方式？",a:["餐具的顏色","是否含有其他材質及污染程度","餐具的購買價格"],correct:1},
      {q:"一個紙碗外觀看起來乾淨，但內層有塑膠防水膜，應注意什麼？",a:["外觀是紙就一定能當普通紙回收","應依其材質及地方規定分類","只要沒有食物就能當作純紙張"],correct:1},
      {q:"為什麼紙餐具需要與一般乾淨紙張區分？",a:["兩者可能具有不同的材料結構及處理方式","紙餐具一定完全不能回收","一般紙張不能製造紙餐具"],correct:0},
      {q:"使用完的紙餐盒仍有大量醬汁，直接投入乾淨紙類回收可能造成什麼問題？",a:["提高紙張的纖維品質","污染其他可回收紙材","使紙盒自動分離淋膜"],correct:1},
      {q:"紙餐具上的防水層主要可能造成哪種回收困難？",a:["不同材料需要額外分離或處理","讓紙張變成金屬","讓紙餐具無法被使用"],correct:0},
      {q:"下列哪個做法最能提升紙餐具分類的正確性？",a:["所有紙製容器一律放入紙類","依材質、清潔程度及所在地規定判斷","只要可以撕開就當一般紙類"],correct:1},
      {q:"甲紙杯內層有塑膠淋膜，乙紙盒則沒有淋膜，但兩者都沾有大量油污。下列哪個判斷最合理？",a:["甲一定不能回收，乙一定能回收","兩者都應考慮材質結構、污染程度及地方規定","只要是紙製品，就應放入一般紙類回收"],correct:1},
      {q:"某紙餐盒經過清理後，表面看起來乾淨，但內層仍保留複合材質。為什麼不能直接將它視為普通紙張？",a:["清潔程度不能改變原本的材料結構","只要清潔乾淨，所有複合材質都會變成純紙","紙餐盒經過清理後就失去纖維"],correct:0},
      {q:"紙餐盒具有防水塗層，主要是為了改善哪一項使用特性？",a:["提高紙張的吸水能力","降低液體滲透及保持容器形狀","使紙張變成金屬"],correct:1},
      {q:"甲紙餐盒沒有明顯食物殘留，但含有複合材質；乙紙張是單一紙材，但受到大量油污污染。下列哪個判斷正確？",a:["甲與乙都不需要考慮材質差異","兩者應分別考慮複合材質與污染問題","乙一定比甲容易回收"],correct:1},
      {q:"紙餐具的塑膠淋膜若沒有適當分離，可能影響哪個回收環節？",a:["紙纖維與其他材料的分離處理","紙張的印刷顏色","紙餐具原本的尺寸"],correct:0},
      {q:"為什麼紙餐具不能只依照「是否能撕開」判斷回收方式？",a:["撕開不代表不同材料已經完全分離","所有紙餐具都不能被撕開","只要撕開就會變成純紙"],correct:0},
      {q:"某紙餐具標示使用可回收材料，但所在地沒有相應處理設施。哪個敘述最合理？",a:["標示代表任何地區都能直接回收","材料具有回收潛力，不代表當地一定具備實際回收條件","只要有標示就不需要分類"],correct:1}
    ]
  },

  "紙類": {
    title: "紙類：纖維回收與污染判斷",
    text: "乾淨且乾燥的紙張通常具有回收價值。紙張若受到油污、水分或其他異材質污染，可能影響纖維回收品質。紙類回收時應注意材質、表面處理及污染程度。",
    questions: [
      {q:"為什麼大量油污會影響紙類回收品質？",a:["油污可能干擾紙纖維處理及再利用","油污能增加紙纖維強度","油污會讓紙張變成塑膠"],correct:0},
      {q:"一本書的封面有塑膠膜，回收前較適合怎麼做？",a:["不作區分，全部直接回收","視情況分離不同材質，依規定分類","整本泡水後丟棄"],correct:1},
      {q:"下列哪一項最符合一般紙類回收的條件？",a:["乾淨且乾燥的影印紙","沾滿油脂的紙餐盒","使用過的濕紙巾"],correct:0},
      {q:"紙張回收再製的主要材料來源是什麼？",a:["紙張中的纖維","紙張上的油墨本身","紙張吸收的水分"],correct:0},
      {q:"如果紙張已經嚴重受潮，可能產生什麼影響？",a:["紙纖維品質及後續處理可能受到影響","紙張會自動變成乾淨紙類","紙張一定能製成更好的新品"],correct:0},
      {q:"為什麼紙類回收時需要留意塑膠封膜？",a:["不同材質可能需要分開處理","塑膠膜會讓紙張變重","塑膠膜能提高紙纖維比例"],correct:0},
      {q:"一張紙只有一面印有文字，另一面仍然空白，最符合減量原則的做法是？",a:["直接丟棄","將空白面再次利用","把紙張撕碎後丟入廚餘"],correct:1},
      {q:"下列哪個敘述最正確？",a:["所有紙製品都能用相同方式回收","紙類是否適合回收，還要考慮材質與污染狀況","只要是紙做的物品就一定可以回收"],correct:1},
      {q:"甲紙張乾淨但附有塑膠封膜，乙紙張沒有封膜但沾有大量油污。若要判斷兩者的回收方式，哪個觀念最正確？",a:["只需比較兩者的重量","應分別考慮異材質與污染程度，不能只用單一條件判斷","沒有塑膠封膜的乙一定比較適合回收"],correct:1},
      {q:"紙張回收再製需要利用纖維。若紙張經過多次回收，纖維品質可能逐漸下降，這主要說明什麼？",a:["紙纖維在回收過程中可能逐漸變短或受損","紙張回收次數越多，纖維一定越長","紙張每回收一次就會變成塑膠"],correct:0},
      {q:"紙張回收過程中需要將紙纖維重新分散，若混入大量不適合的異物，可能造成什麼結果？",a:["增加後續分選與處理的困難","讓紙纖維自動變長","使紙張變成純塑膠"],correct:0},
      {q:"為什麼紙類回收並不代表紙張可以無限次循環再製？",a:["紙纖維可能在反覆處理中逐漸縮短或受損","紙張每回收一次就會增加纖維長度","紙張回收後會完全失去纖維"],correct:0},
      {q:"一批紙張混有少量塑膠碎片，若沒有適當分選，最可能影響什麼？",a:["再生紙材料的純度與品質","紙張原本的文字內容","紙張的製造日期"],correct:0},
      {q:"某工廠希望提高廢紙再製品質，下列哪項措施最有幫助？",a:["將不同污染程度的紙張全部混合","加強進料分類並控制異物污染","增加紙張上的油污"],correct:1},
      {q:"下列哪個敘述最能解釋紙類回收與減少森林資源消耗的關係？",a:["再生紙纖維可在適當條件下取代部分原生纖維需求","回收紙張能讓所有森林停止砍伐","紙張回收完全不需要其他原料"],correct:0}
    ]
  },

  "塑膠": {
    title: "塑膠：材質辨識與回收原理",
    text: "塑膠具有不同種類及特性，常見材質包括 PET、HDPE、PP 等。不同塑膠的性質、用途及回收處理方式可能不同，不能只憑外觀或是否為塑膠製品判斷回收方式。",
    questions: [
      {q:"兩個塑膠容器外觀相似，但材質標示不同，應如何判斷？",a:["外觀相似就代表回收方式相同","參考材質標示及所在地回收規定","一律當作一般垃圾"],correct:1},
      {q:"塑膠容器回收前倒空內容物，主要是為了什麼？",a:["減少殘留物污染及後續處理困難","改變塑膠的化學種類","增加塑膠容器的重量"],correct:0},
      {q:"為什麼不同塑膠種類混合回收可能增加處理難度？",a:["不同塑膠的物理及加工特性可能不同","所有塑膠的熔點完全相同","塑膠混合後一定會變成金屬"],correct:0},
      {q:"寶特瓶通常使用哪一種塑膠材質？",a:["PET","PVC","PS"],correct:0},
      {q:"下列哪個敘述最能說明塑膠回收標誌的用途？",a:["提供材質辨識資訊，但不代表所有地方都一定收受","保證物品可以無限制重複使用","代表容器內的物品可以食用"],correct:0},
      {q:"一個塑膠容器已經嚴重沾染油污，最適合怎麼處理？",a:["不考慮污染程度，直接當乾淨容器回收","依所在地對污染塑膠容器的規定處理","與乾淨紙類混合"],correct:1},
      {q:"為什麼減少一次性塑膠用品通常比單純增加回收更重要？",a:["可以從源頭減少材料消耗及廢棄物產生","因為所有塑膠都不能回收","因為回收一定比製造更耗資源"],correct:0},
      {q:"塑膠進入自然環境後可能形成微小塑膠碎片，這可能造成什麼問題？",a:["增加環境污染及生物接觸塑膠的機會","使塑膠完全分解成無害物質","讓海洋生物自動排除所有污染"],correct:0},
      {q:"某塑膠容器標示為PET，但當地回收規定不收受該種特殊容器。下列哪個做法最合理？",a:["因為標示PET，所以任何回收桶都可以投入","材質標示只是參考，仍應遵守所在地的實際回收規定","只要容器是透明的，就可以當玻璃回收"],correct:1},
      {q:"兩種塑膠混合後製成的再生材料，為什麼可能不如單一材質容易控制品質？",a:["不同塑膠可能具有不同的熔融及加工特性","所有塑膠混合後都會自動形成均勻材料","塑膠種類不同只會影響顏色，不會影響加工"],correct:0},
      {q:"兩種塑膠具有不同的熔融特性，若直接混合加工，可能造成什麼問題？",a:["加工條件難以一致，影響再生材料品質","兩種塑膠一定會形成更強的材料","塑膠會自動分離成原始材料"],correct:0},
      {q:"某塑膠產品標示為可回收，但形狀複雜且包含多種黏合材料。這說明什麼？",a:["可回收材質不代表實際處理一定容易","形狀複雜就代表一定是金屬","黏合材料不會影響回收"],correct:0},
      {q:"塑膠受到紫外線及環境因素長期影響，可能產生什麼變化？",a:["逐漸老化、脆化及碎裂","自動轉變成天然纖維","完全不受環境影響"],correct:0},
      {q:"若希望提高塑膠產品未來的回收效率，哪種設計較適合？",a:["盡量使用容易辨識及分離的單一材質","增加不同材質並使用難以拆解的黏著劑","將所有塑膠種類混合製造"],correct:0},
      {q:"為什麼塑膠微粒可能成為長期環境問題？",a:["微小碎片可能持續存在於環境中，增加生物接觸的機會","微粒一定會在一天內完全消失","塑膠微粒只會存在於工廠內"],correct:0}
    ]
  },

  "鋁箔，鐵罐": {
    title: "鋁箔與鐵罐：金屬材質與資源循環",
    text: "鋁與鐵都是具有回收價值的金屬材料，但兩者性質不同。鋁具有密度較低、不易被磁鐵吸引等特性；鐵通常具有磁性。金屬容器回收前應倒空內容物，並依所在地規定分類。",
    questions: [
      {q:"使用磁鐵測試金屬物品時，物品被磁鐵吸引，最可能含有哪種材料？",a:["鐵","純鋁","紙纖維"],correct:0},
      {q:"為什麼不能單純用磁鐵判斷所有金屬是否具有回收價值？",a:["部分金屬如鋁不會被一般磁鐵吸引","所有金屬都沒有磁性","磁鐵只能吸引塑膠"],correct:0},
      {q:"鋁罐與鐵罐的材質不同，代表什麼？",a:["兩者的物理性質及處理方式可能不同","兩者完全不能回收","兩者都是紙製品"],correct:0},
      {q:"鋁具有密度較低的特性，這代表相同體積下通常會如何？",a:["鋁的重量通常比鐵輕","鋁的重量一定比鐵重","鋁與鐵的重量必定相同"],correct:0},
      {q:"回收金屬材料為什麼可能降低部分能源消耗？",a:["部分再生金屬製程可減少從礦石取得原料的需求","回收過程完全不需要能源","所有金屬都能在室溫下自行再生"],correct:0},
      {q:"鋁箔包裝可能包含紙、塑膠及鋁等不同材料，應注意什麼？",a:["只要看見鋁色就當作純鋁回收","它可能是複合材質，應依地方規定分類","所有複合包裝都能直接當鐵罐回收"],correct:1},
      {q:"鐵罐內還有食物殘留，直接投入回收可能造成什麼問題？",a:["增加污染及後續處理困難","讓鐵罐變成鋁罐","提高金屬純度"],correct:0},
      {q:"下列哪個敘述最正確？",a:["所有銀色包裝都是鋁製品","金屬材質應依性質、包裝結構及地方規定判斷","只要能被磁鐵吸引就一定是鐵罐"],correct:1},
      {q:"有三個外觀相似的銀色物品：鋁罐、鐵罐及複合材質鋁箔包。若只使用磁鐵測試，哪個結論最合理？",a:["能吸引的必定是鐵罐，不能吸引的必定是鋁罐","磁鐵可協助辨識部分含鐵材料，但不能單獨判斷所有物品的完整材質","三者都會被磁鐵吸引"],correct:1},
      {q:"回收金屬時，為什麼將鋁與鐵等不同金屬適當分類具有意義？",a:["不同金屬的性質及再製流程可能不同，分類有助於後續處理","所有金屬混合後都會提高純度","分類只是為了讓回收物外觀看起來整齊"],correct:0},
      {q:"鋁與鐵都屬於金屬，但在磁性測試中可能出現不同結果，主要原因是什麼？",a:["不同金屬具有不同的物理性質","所有金屬的磁性完全相同","鋁不是金屬"],correct:0},
      {q:"若一個銀色包裝無法被磁鐵吸引，能否直接判斷它是鋁製品？",a:["可以，所有不具磁性的物品都是鋁","不可以，仍可能是其他非磁性材料或複合材質","可以，因為只有鋁不會被吸引"],correct:1},
      {q:"為什麼鋁的再生利用通常具有能源效益？",a:["再生鋁製程相較於從鋁礦取得原生鋁，通常可大幅降低能源需求","鋁回收完全不需要能源","鋁在自然環境中會自動變成新品"],correct:0},
      {q:"某包裝含有鋁層、塑膠層及紙層，若要回收利用，最主要的技術挑戰是什麼？",a:["不同材料之間的分離與處理","鋁層無法被任何方式辨識","紙層會自動變成鐵"],correct:0},
      {q:"下列哪個因素最能說明金屬回收仍需要完善的分類流程？",a:["不同金屬及複合包裝可能需要不同的分選與再製程序","所有金屬都可以用完全相同的方式處理","金屬只要清洗就會自動完成再製"],correct:0}
    ]
  }
};


// 記錄每個分類已經出現過的題目
const quizHistory = {};

// 隨機抽題：同一分類的題目盡量不重複
function getRandomQuestion(category) {
  const questions = knowledge[category].questions;

  if (!quizHistory[category]) {
    quizHistory[category] = [];
  }

  let available = questions.filter(
    q => !quizHistory[category].includes(q.q)
  );

  if (available.length === 0) {
    quizHistory[category] = [];
    available = questions;
  }

  const index = Math.floor(Math.random() * available.length);
  const question = available[index];

  quizHistory[category].push(question.q);

  return question;
}

// 每次測驗隨機抽取指定數量的題目
function createQuiz(category) {
  const questions = [];

  for (let i = 0; i < QUIZ_QUESTION_COUNT; i++) {
    questions.push(getRandomQuestion(category));
  }

  return questions;
}


function loadSave(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if(raw) {
      const saved = JSON.parse(raw);

      // 先確認舊存檔是否有永久解鎖紀錄
      const hasLandRecord =
        Object.prototype.hasOwnProperty.call(saved, "unlockedLand");

      saveData = {...saveData, ...saved};

      // 舊存檔沒有紀錄時，依照既有進度推算
      if(!hasLandRecord) {
        saveData.unlockedLand = Math.min(
          FOG_COUNT,
          Math.max(
            Math.floor((saveData.exp || 0) / UNLOCK_COST),
            Math.floor((saveData.totalEarnedExp || 0) / UNLOCK_COST)
          )
        );
      }
    }

  } catch(e) {
    console.warn("讀取進度失敗", e);
  }
}


function persist(){
  // 保留本機備份
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));

  // 已登入且完成雲端讀取後，才同步到 Firebase
  if(currentUser && cloudReady){
    db.collection("users").doc(currentUser.uid).set({
      nickname: saveData.nickname,
      exp: saveData.exp,
      built: saveData.built,
      quizDone: saveData.quizDone,
      unlockedLand: saveData.unlockedLand || 0,

      // 學習統計資料
      totalRecognitions: saveData.totalRecognitions || 0,
      totalQuizzes: saveData.totalQuizzes || 0,
      totalCorrect: saveData.totalCorrect || 0,
      totalAnswered: saveData.totalAnswered || 0,
      totalEarnedExp: saveData.totalEarnedExp || 0,

      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, {merge:true}).catch(error=>{
      console.error("雲端同步失敗：", error);
    });
  }
}

function showToast(message){ const t=$("toast"); t.textContent=message; t.classList.remove("hidden"); clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>t.classList.add("hidden"),2600); }
function showModal(id){ $(id).classList.remove("hidden"); }
function stopCamera(){
  if(webcam){
    webcam.stop();
    webcam=null;
  }

  $("webcam-container").innerHTML="";
}

function hideModal(id){
  if(id==="scanModal"){
    stopCamera();
  }

  $(id).classList.add("hidden");
}

async function submitAiReport(){
  const correctCategory = $("correctCategory").value;
  const description = $("reportDescription").value.trim();

  if(!correctCategory){
    alert("請先選擇正確的垃圾分類！");
    return;
  }

  if(!currentUser){
    alert("請先登入 Google 帳號！");
    return;
  }

  const report = {
    userId: currentUser.uid,
    predictedCategory: currentCategory || "",
    correctCategory: correctCategory,
    description: description,
    time: firebase.firestore.FieldValue.serverTimestamp()
  };

  try{
    // 儲存到 Firebase Firestore
    await db.collection("reports").add(report);

    // 保留本機回報紀錄
    aiReports.push({
      predictedCategory: currentCategory,
      correctCategory: correctCategory,
      description: description,
      time: new Date().toLocaleString("zh-TW")
    });

    localStorage.setItem(
      REPORT_STORAGE_KEY,
      JSON.stringify(aiReports)
    );

    hideModal("reportModal");
    showToast("感謝回報！已成功儲存至雲端。");

  }catch(error){
    console.error("回報儲存失敗：", error);
    alert("雲端回報失敗，請稍後再試。");
  }
}

async function enterGame(){
  const name = $("nicknameInput").value.trim();

  if(!name){
    alert("請先輸入玩家暱稱！");
    return;
  }

  if(!currentUser){
    alert("請先使用 Google 帳號登入！");
    return;
  }

  saveData.nickname = name.slice(0,12);

  try{
    await db.collection("users").doc(currentUser.uid).set({
      nickname: saveData.nickname,
      exp: saveData.exp,
      built: saveData.built,
      quizDone: saveData.quizDone,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, {merge:true});

    cloudReady = true;
    persist();
    renderGame();

  }catch(error){
    console.error("儲存玩家資料失敗：", error);
    alert("雲端儲存失敗，請稍後再試。");
  }
}
// Google 帳號登入
async function signInWithGoogle(){
    const provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: "select_account"
  });
  try {
    const result = await auth.signInWithPopup(provider);
    const user = result.user;

    

    currentUser = user;

    const userRef = db.collection("users").doc(user.uid);
    const userDoc = await userRef.get();

    
if(userDoc.exists){

  const cloudData = userDoc.data();

  const hasLandRecord =
    Object.prototype.hasOwnProperty.call(cloudData, "unlockedLand");

  saveData = {
    ...saveData,
    ...cloudData
  };

  // 舊雲端資料沒有永久解鎖紀錄時，保留可推算的進度
  if(!hasLandRecord) {
    saveData.unlockedLand = Math.min(
      FOG_COUNT,
      Math.max(
        saveData.unlockedLand || 0,
        Math.floor((saveData.exp || 0) / UNLOCK_COST),
        Math.floor((saveData.totalEarnedExp || 0) / UNLOCK_COST)
      )
    );
  }

  cloudReady = true;
  persist();
  renderGame();



    }else{
  cloudReady = true;

  $("loginStatus").textContent =
        "帳號驗證成功！請設定你的玩家暱稱。";

      $("nicknameArea").classList.remove("hidden");
      $("googleLoginBtn").classList.add("hidden");
    }

  }catch(error){
    console.error("Google 登入失敗：", error);
    alert("登入失敗，請稍後再試：" + error.message);
  }
}
function renderGame(){
  $("loginScreen").classList.add("hidden"); $("gameScreen").classList.remove("hidden");
  $("playerName").textContent = "👤 " + saveData.nickname;
  $("expValue").textContent = saveData.exp;
  renderMap();
  renderStats();
}
function renderMap() {
  $("expValue").textContent = saveData.exp;

  const unlocked = Math.min(
    FOG_COUNT,
    saveData.unlockedLand || 0
  );

  document.querySelectorAll(".fog-cloud").forEach((cloud) => {
    const number = Number(cloud.dataset.fog);
    cloud.classList.toggle("unlocked", number <= unlocked);
  });

  const percent = Math.round(unlocked / FOG_COUNT * 100);
  $("mapProgressText").textContent = `地圖探索進度 ${percent}%`;
  $("mapProgressBar").style.width = percent + "%";

  $("nextUnlockText").textContent =
    unlocked >= FOG_COUNT
      ? "🎉 全部土地已解鎖！EXP 可用於建設"
      : `下一片土地：${(unlocked + 1) * UNLOCK_COST} 累積 EXP`;

  document.querySelectorAll(".build-plot").forEach(p => {
    p.style.opacity = unlocked >= FOG_COUNT ? 1 : 0;
  });

  renderHouses();
}

function renderStats() {
  const totalRecognitions = saveData.totalRecognitions || 0;
  const totalQuizzes = saveData.totalQuizzes || 0;
  const totalCorrect = saveData.totalCorrect || 0;
  const totalAnswered = saveData.totalAnswered || 0;
  const totalEarnedExp = saveData.totalEarnedExp || 0;

  // 計算答題正確率
  const accuracy = totalAnswered > 0
    ? Math.round((totalCorrect / totalAnswered) * 100)
    : 0;

  // 更新首頁統計卡片
  $("totalRecognitions").textContent = totalRecognitions;
  $("totalQuizzes").textContent = totalQuizzes;
  $("quizAccuracy").textContent = accuracy + "%";
  $("totalEarnedExp").textContent = totalEarnedExp;
}


function renderHouses(){
  const layer = $("houseLayer");
  layer.innerHTML = "";

  const positions = [
    {x:39,y:70},
    {x:49,y:75},
    {x:63,y:72},
    {x:73,y:62},
    {x:31,y:62},
    {x:57,y:60}
  ];

  // 建築圖片對照表
  const buildingImages = {
    house: "assets/house.png",
    garden: "assets/garden.png",
    windmill: "assets/windmill.png",
    solar: "assets/solar_center.png",
    recycling: "assets/recycling_center.png"
  };

  saveData.built.forEach((b,i)=>{
    const pos =
      (typeof b.x === "number" && typeof b.y === "number")
      ? {x:b.x,y:b.y}
      : positions[i % positions.length];

    const el = document.createElement("img");

    el.className = "placed-house-image";
    el.src = buildingImages[b.type] || buildingImages.house;
    el.alt = b.name || "環保小島建築";

    
el.style.position = "absolute";
el.style.left = pos.x + "%";
el.style.top = pos.y + "%";
el.style.transform = "translate(-50%, -50%)";
el.style.pointerEvents = "none";


    el.onerror = function(){
      console.error("建築圖片載入失敗：", this.src);
    };

    layer.appendChild(el);
  });
}

function openScan(){showModal("scanModal");}
async function loadModel(){
  if(model) return true;
  if(!window.tmImage){$("scanStatus").textContent="模型函式庫尚未載入，請確認網路連線後重新整理。";return false;}
  try{
    $("scanStatus").textContent="正在載入 AI 模型，請稍候…";
    model=await tmImage.load(MODEL_URL+"model.json",MODEL_URL+"metadata.json");
    $("scanStatus").textContent="AI 模型載入完成，可以開始辨識。"; return true;
  }catch(err){console.error(err);$("scanStatus").textContent="模型載入失敗。請確認模型網址、網路連線與模型是否已公開。";return false;}
}

async function startCamera(){
  const ok = await loadModel();
  if(!ok) return;

  try{
    // 停止舊相機
    stopCamera();

    // 清除之前上傳的圖片
    selectedImage = null;
    $("imageUpload").value = "";
    $("imagePreview").classList.add("hidden");

    $("predictionResult").classList.add("hidden");

    // 建立相機
    webcam = new tmImage.Webcam(360, 270, false);

    // 優先使用手機後置鏡頭
    await webcam.setup({
      facingMode: { ideal: "environment" }
    });

    await webcam.play();

    $("webcam-container").appendChild(webcam.canvas);

    $("predictBtn").disabled = false;

    $("scanStatus").textContent =
      "相機已開啟，請將垃圾物品放在畫面中央。";

    requestAnimationFrame(cameraLoop);

  }catch(err){
    console.error(err);

    stopCamera();

    $("scanStatus").textContent =
      "無法開啟相機，請確認相機權限及 HTTPS 連線。";
  }
}

function cameraLoop(){if(webcam&&!$("scanModal").classList.contains("hidden")){webcam.update();requestAnimationFrame(cameraLoop);}}


async function predictImage(){
  const ok = await loadModel();
  if(!ok) return;

  try{
    let predictions;

    // 優先辨識目前鏡頭畫面
    if(webcam){
      webcam.update();
      predictions = await model.predict(webcam.canvas);
    }

    // 沒有開啟相機時，才使用上傳圖片
    else if(selectedImage){
      predictions = await model.predict(selectedImage);
    }

    else{
      $("scanStatus").textContent =
        "請先開啟相機或上傳圖片。";
      return;
    }

    predictions.sort(
      (a,b) => b.probability - a.probability
    );

    const best = predictions[0];
    const category = mapLabel(best.className);
// 信心度低於 50%，或分類名稱不符合預期
if (category === "無法判別" || best.probability < 0.5) {
  currentCategory = null;

  $("predictionResult").classList.remove("hidden");

  $("predictionResult").innerHTML = `
    <h3>無法判別</h3>
    <p>目前無法確認垃圾分類，請重新拍攝或上傳圖片。</p>
    <p>信心度：${(best.probability * 100).toFixed(1)}%</p>
  `;

  $("knowledgePanel").classList.add("hidden");
  $("quizPanel").classList.add("hidden");

  $("scanStatus").textContent =
    "辨識信心度不足，請重新拍攝。";

  return;
}
    currentCategory = category;

    saveData.totalRecognitions =
      (saveData.totalRecognitions || 0) + 1;

    persist();
    renderStats();

    $("predictionResult").classList.remove("hidden");

    $("predictionResult").innerHTML = `
      <h3>辨識結果：${escapeHTML(category)}</h3>
      <p>
        模型標籤：${escapeHTML(best.className)}
        ｜信心度：${(best.probability * 100).toFixed(1)}%
      </p>
      <p>辨識成功不會增加 EXP；閱讀知識並答對測驗才會獲得經驗值。</p>
      <button id="openReportBtn" class="secondary-btn">
        ⚠️ 回報辨識錯誤
      </button>
    `;

    $("openReportBtn").addEventListener("click", () => {
      $("correctCategory").value = "";
      $("reportDescription").value = "";
      showModal("reportModal");
    });

   // 檢查是否無法判別
if (category === "無法判別") {
  $("scanStatus").textContent =
    "無法判別，請重新拍攝或上傳圖片。";

  $("predictionResult").innerHTML = `
    <h3>無法判別</h3>
    <p>目前無法確認垃圾分類，請更換角度或重新拍攝。</p>
  `;

  return;
}

// 正常顯示分類知識
showKnowledge(category);

$("scanStatus").textContent =
  "辨識完成！先閱讀下方知識，再挑戰測驗。";
} catch(err) {
  console.error(err);

  $("scanStatus").textContent =
    "辨識時發生問題，請再試一次。";
}
}

function mapLabel(label) {
  const s = String(label).trim();

  if (s === "一般垃圾") return "一般垃圾";
  if (s === "紙餐具") return "紙餐具";
  if (s === "紙類") return "紙類";
  if (s === "塑膠") return "塑膠";
  if (s === "鋁箔，鐵罐") return "鋁箔，鐵罐";

  return "無法判別";
}

function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function showKnowledge(category) {
  const item = knowledge[category];

  $("knowledgePanel").classList.remove("hidden");

  $("knowledgePanel").innerHTML = `
    <h3>📚 ${item.title}</h3>
    <p>${item.text}</p>
    <p class="muted">
      閱讀完成後，接著回答兩道隨機小測驗。
      每答對一題可獲得 ${EXP_PER_CORRECT} EXP。
    </p>
    <button id="startQuizBtn" class="primary-btn">
      我讀完了，開始測驗
    </button>
  `;

  $("quizPanel").classList.add("hidden");

  $("startQuizBtn").addEventListener("click", () => {
    currentCategory = category;
    quizQuestions = createQuiz(category);
    quizIndex = 0;
    quizAnswered = false;
    renderQuestion();
  });
}


function renderQuestion() {
  const q = quizQuestions[quizIndex];

  const panel = $("quizPanel");
  panel.classList.remove("hidden");

  panel.innerHTML = `
    <h3>📝 環保知識測驗（${quizIndex + 1}/${QUIZ_QUESTION_COUNT}）</h3>
    <p class="quiz-question">${q.q}</p>
    <div id="answerOptions"></div>
    <p id="quizFeedback" class="status-text">
      選出你認為正確的答案。
    </p>
  `;

  q.a.forEach((answer, index) => {
    const btn = document.createElement("button");

    btn.className = "answer-btn";
    btn.textContent = String.fromCharCode(65 + index) + ". " + answer;

    btn.addEventListener("click", () => checkAnswer(index));

    $("answerOptions").appendChild(btn);
  });

  quizAnswered = false;
}



function checkAnswer(index) {
  if (quizAnswered) return;

  const q = quizQuestions[quizIndex];
  const feedback = $("quizFeedback");

  // 每次提交答案都計入作答總數
  saveData.totalAnswered =
    (saveData.totalAnswered || 0) + 1;

  if (index === q.correct) {
    quizAnswered = true;

    // 答對統計
    saveData.totalCorrect =
      (saveData.totalCorrect || 0) + 1;

    // 增加遊戲 EXP
    saveData.exp += EXP_PER_CORRECT;

    // 累計實際獲得的 EXP
    saveData.totalEarnedExp =
      (saveData.totalEarnedExp || 0) + EXP_PER_CORRECT;
    // 依照累積獲得的 EXP 永久解鎖土地
saveData.unlockedLand = Math.min(
  FOG_COUNT,
  Math.max(
    saveData.unlockedLand || 0,
    Math.floor(saveData.totalEarnedExp / UNLOCK_COST)
  )
);

    persist();
    renderStats();
    renderMap();

    feedback.textContent =
      `答對了！獲得 ${EXP_PER_CORRECT} EXP 🎉`;

    document.querySelectorAll(".answer-btn").forEach(btn => {
      btn.disabled = true;
    });

    const next = document.createElement("button");
    next.className = "primary-btn";
    next.style.marginTop = "8px";

    next.textContent =
      quizIndex === QUIZ_QUESTION_COUNT - 1
        ? "完成測驗"
        : "下一題";

    next.addEventListener("click", () => {
      if (quizIndex < QUIZ_QUESTION_COUNT - 1) {
        quizIndex++;
        renderQuestion();
      } else {
        // 完成一次完整測驗
        saveData.totalQuizzes =
          (saveData.totalQuizzes || 0) + 1;

        persist();
        renderStats();

        $("quizPanel").innerHTML = `
          <h3>🎉 測驗完成！</h3>
          <p>太棒了！你已完成這次的兩道環保知識測驗。</p>
          <p>本次測驗最多可獲得 ${QUIZ_QUESTION_COUNT * EXP_PER_CORRECT} EXP。</p>
          <p>目前累積 EXP：${saveData.exp}</p>
          <button class="primary-btn" id="retakeQuizBtn">
            再挑戰一次
          </button>
        `;

        $("retakeQuizBtn").addEventListener("click", () => {
          quizQuestions = createQuiz(currentCategory);
          quizIndex = 0;
          quizAnswered = false;
          renderQuestion();
        });
      }
    });

    $("quizPanel").appendChild(next);

  } else {
    // 答錯也要保存作答次數
    persist();
    renderStats();

    feedback.textContent =
      "再想一想，選擇其他答案試試看！答對才會獲得 EXP。";

    showToast("再試一次，你可以的！");
  }
}



function updateBuildButtons(){
  const allUnlocked =
    (saveData.unlockedLand || 0) >= FOG_COUNT;

  $("buildIntro").textContent = allUnlocked
    ? "🎉 小島已全部探索完成！選擇建築，放到空曠土地上吧。"
    : `目前還有雲霧尚未散去。需要累積 ${FOG_COUNT * UNLOCK_COST} EXP 才能開始建設。`;

  const buttonInfo = [
    ["buildHouseBtn", "house"],
    ["buildGardenBtn", "garden"],
    ["buildWindmillBtn", "windmill"],
    ["buildSolarBtn", "solar"],
    ["buildRecyclingBtn", "recycling"]
  ];

  buttonInfo.forEach(([id, type]) => {
    const btn = $(id);
    if (!btn) return;

    const item = BUILDINGS[type];
    const expUnlocked =
      (saveData.totalEarnedExp || 0) >= (item.unlockExp || 0);

    btn.disabled =
      !allUnlocked ||
      !expUnlocked ||
      saveData.exp < item.cost;
  });
}

function build(type){
  // 使用永久土地解鎖紀錄
  

  const item = BUILDINGS[type];

  if(!item){
    showToast("找不到這項建築！");
    return;
  }

  // 檢查特殊建築的累積 EXP 解鎖門檻
  const requiredExp = item.unlockExp || 0;

  if((saveData.totalEarnedExp || 0) < requiredExp){
    showToast(`累積獲得 ${requiredExp} EXP 才能解鎖這項建築！`);
    return;
  }

  // 檢查目前持有的 EXP 是否足夠
  if(saveData.exp < item.cost){
    showToast("目前持有的 EXP 還不夠喔！");
    return;
  }

  pendingBuildType = type;
  hideModal("buildModal");

  $("buildStatus").textContent =
    `已選擇${item.name}。請在地圖上點選一塊空曠草地放置；確認位置後才會扣除 ${item.cost} EXP。`;

  showToast("請在地圖空地上點一下，放置建築！");
}

function placeBuilding(event){
  if(!pendingBuildType)return;

  

  const item = BUILDINGS[pendingBuildType];

  if(!item){
    pendingBuildType = null;
    showToast("找不到這項建築！");
    return;
  }

  // 檢查特殊建築解鎖門檻
  const requiredExp = item.unlockExp || 0;

  if((saveData.totalEarnedExp || 0) < requiredExp){
    pendingBuildType = null;
    showToast(`累積獲得 ${requiredExp} EXP 才能解鎖這項建築！`);
    return;
  }

  // 檢查目前持有 EXP
  if(saveData.exp < item.cost){
    pendingBuildType = null;
    showToast("EXP 不足，無法完成建造。");
    return;
  }

  const map = $("islandMap");
  const rect = map.getBoundingClientRect();

  const x = ((event.clientX - rect.left) / rect.width) * 100;
  const y = ((event.clientY - rect.top) / rect.height) * 100;

  // 擴大可放置範圍，保留地圖四周邊界
  if(x < 8 || x > 92 || y < 8 || y > 92){
    showToast("請在地圖範圍內選擇位置！");
    return;
  }

  // 成功放置後才扣除 EXP
  saveData.exp -= item.cost;

  saveData.built.push({
    type: pendingBuildType,
    emoji: item.emoji,
    name: item.name,
    x,
    y
  });

  pendingBuildType = null;

  persist();
  renderMap();
  updateBuildButtons();

  $("buildStatus").textContent =
    `建造成功！${item.name} 已放在你選擇的位置。`;

  showToast("建設完成！小島變得更美了！");
}

function setupEvents(){
  $("googleLoginBtn").addEventListener("click",signInWithGoogle);
  // Google 帳號登出
$("logoutBtn").addEventListener("click", async ()=>{
  
  const confirmLogout = confirm("確定要登出目前的 Google 帳號嗎？");

  if(!confirmLogout) return;

  try{
    await auth.signOut();

    currentUser = null;
    cloudReady = false;

    // 清除本機玩家備份，避免不同帳號混用
    localStorage.removeItem(STORAGE_KEY);

    // 重設目前畫面資料，不刪除雲端進度
    
saveData = {
  nickname: "",
  exp: 0,
  built: [],
  quizDone: [],
  unlockedLand: 0,
  totalRecognitions: 0,
  totalQuizzes: 0,
  totalCorrect: 0,
  totalAnswered: 0,
  totalEarnedExp: 0
};


    $("gameScreen").classList.add("hidden");
    $("loginScreen").classList.remove("hidden");

    $("nicknameArea").classList.add("hidden");
    $("googleLoginBtn").classList.remove("hidden");
    $("nicknameInput").value = "";

    $("loginStatus").textContent =
      "已登出，請使用 Google 帳號登入。";

  }catch(error){
    console.error("登出失敗：", error);
    alert("登出失敗，請稍後再試。");
  }
});
  $("startGameBtn").addEventListener("click",enterGame);
$("nicknameInput").addEventListener("keydown",e=>{
  if(e.key==="Enter") enterGame();
});
  $("openScanBtn").addEventListener("click",openScan);
  $("openBuildBtn").addEventListener("click",()=>{updateBuildButtons();showModal("buildModal");});
  $("openGuideBtn").addEventListener("click",()=>showModal("guideModal"));
  $("changeNameBtn").addEventListener("click",()=>{const name=prompt("請輸入新的玩家暱稱：",saveData.nickname);if(name&&name.trim()){saveData.nickname=name.trim().slice(0,12);persist();$("playerName").textContent="👤 "+saveData.nickname;}});
  $("startCameraBtn").addEventListener("click",startCamera);
  $("predictBtn").addEventListener("click",predictImage);
  $("submitAiReportBtn").addEventListener("click",submitAiReport);
 
$("imageUpload").addEventListener("change",e=>{
  const file = e.target.files[0];
  if(!file) return;

  // 上傳圖片時停止相機
  stopCamera();

  // 清除舊圖片預覽
  const img = $("imagePreview");

  img.src = URL.createObjectURL(file);
  img.classList.remove("hidden");

  selectedImage = img;

  $("predictBtn").disabled = false;

  $("scanStatus").textContent =
    "圖片已載入，按「辨識圖片」開始分析。";
});

  
$("buildHouseBtn").addEventListener("click",()=>build("house"));
$("buildGardenBtn").addEventListener("click",()=>build("garden"));
$("buildWindmillBtn").addEventListener("click",()=>build("windmill"));
$("buildSolarBtn").addEventListener("click",()=>build("solar"));
$("buildRecyclingBtn").addEventListener("click",()=>build("recycling"));

  $("islandMap").addEventListener("click",placeBuilding);
  document.querySelectorAll("[data-close]").forEach(btn=>btn.addEventListener("click",()=>hideModal(btn.dataset.close)));
  document.querySelectorAll(".modal").forEach(modal=>modal.addEventListener("click",e=>{if(e.target===modal)hideModal(modal.id);}));
}
// 載入本機備份並設定按鈕
loadSave();
setupEvents();

// 自動檢查 Google 登入狀態
auth.onAuthStateChanged(async user => {

  if(!user){
    currentUser = null;
    cloudReady = false;
    return;
  }

  

  currentUser = user;

  try{
    const userRef = db.collection("users").doc(user.uid);
    const userDoc = await userRef.get();

    if(userDoc.exists){

      
// 讀取雲端遊戲進度
const cloudData = userDoc.data();

const hasLandRecord =
  Object.prototype.hasOwnProperty.call(cloudData, "unlockedLand");

saveData = {
  ...saveData,
  ...cloudData
};

// 舊雲端資料沒有永久解鎖紀錄時，推算原有進度
if(!hasLandRecord) {
  saveData.unlockedLand = Math.min(
    FOG_COUNT,
    Math.max(
      saveData.unlockedLand || 0,
      Math.floor((saveData.exp || 0) / UNLOCK_COST),
      Math.floor((saveData.totalEarnedExp || 0) / UNLOCK_COST)
    )
  );
}


      cloudReady = true;
      persist();
      renderGame();

    }else{

      // 第一次登入，保留原本暱稱作為預填資料
      cloudReady = true;

      $("nicknameArea").classList.remove("hidden");
      $("googleLoginBtn").classList.add("hidden");
      $("nicknameInput").value = saveData.nickname || "";

      $("loginStatus").textContent =
        "登入成功！請設定你的玩家暱稱。";
    }

  }catch(error){
    console.error("讀取雲端資料失敗：", error);
    cloudReady = false;
    alert("讀取雲端進度失敗，請確認網路和 Firebase 設定。");
  }
});
