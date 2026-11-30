// 從 `markdown-fixer --list-rules` 的輸出產生官網 #rules 的 51 格 HTML 片段。
//
//   cargo run -q -p markdown-fixer-cli -- --list-rules 2>/dev/null | node scripts/site-rule-cells.mjs > /tmp/cells.html
//
// 把輸出貼進 site/index.html 的 <div class="rgroups"> 裡，取代舊的格子。
// 英文說明直接取自 --list-rules；中文說明、阻擋規則與預設停用的規則在下面手動維護，
// 內容對照 docs/rules.md。新增或改名規則時，ZH 缺項會讓腳本失敗。
import fs from 'node:fs';

const ZH = {
  MDX001: '移除檔案開頭的 UTF-8 BOM。',
  MDX002: '把 CRLF 或 CR 行尾統一成 LF。',
  MDX003: '檔案結尾剛好留一個換行。',
  MDX004: '移除行尾空白，保留刻意用來換行的兩個空格。',
  MDX005: '連續兩個以上的空行收成一個。',
  MDX006: '移除第一個區塊之前的空行。',
  MDX007: '內文與縮排不要用 tab 字元。',
  MDX008: '程式碼以外的 NBSP（U+00A0）換成一般空格；URL 裡的只報告。',
  MDX009: '找出零寬空白、word joiner 與出現在檔案中間的 BOM。',
  MDX010: 'ATX 標題的 # 後面補一個空格。',
  MDX011: 'ATX 標題的 # 後面只留一個空格。',
  MDX012: '移除 ATX 標題結尾可省略的 #。',
  MDX013: '最外層標題與前後段落之間要有空行。',
  MDX014: '確認有縮排的標題是刻意的，例如放在清單裡。',
  MDX015: '標題層級不要跳級。',
  MDX016: '移除空的標題，或補上內容。',
  MDX017: '標題結尾不要有句讀標點。',
  MDX018: '文件大綱從 H1 開始。',
  MDX019: '一份文件最好只有一個 H1；changelog 與工作紀錄有時會刻意重複。',
  MDX020: '每個引言標記 > 後面放一個空格。',
  MDX030: '清單標記與內容之間補一個空格。',
  MDX031: '同一個清單用同一種項目符號。換符號等於開始新的清單，所以只報告、不修正。',
  MDX032: '清單與前後段落之間要有空行。',
  MDX033: '相鄰的最外層 ATX 標題與清單之間要有空行。',
  MDX035: '移除空的清單項目，或補上內容。',
  MDX040: '移除強調符號內側多餘的空格。',
  MDX041: '同一行的 **、__ 或 ~~ 數量是奇數，可能沒有配對。',
  MDX042: '回報 CJK 或全形標點旁無法配對的 ** 或 *；安全時把全形標點移到符號外面。',
  MDX050: '知道語言時，替程式碼圍籬標上語言。',
  MDX051: '每個程式碼圍籬都要關閉。',
  MDX052: '最外層程式碼圍籬前後要有空行。',
  MDX053: '程式碼圍籬的 info string 要合法，不能含 backtick。',
  MDX060: '表格分隔列每格至少三個連字號。',
  MDX061: '表格每一列的欄數要一致。',
  MDX062: '最外層表格前後要有空行。',
  MDX063: '表格儲存格裡 code 或 URL 中的 | 要跳脫。',
  MDX070: '裸露的 URL 改寫成明確的連結或角括號自動連結。',
  MDX071: '連結要有有意義的文字與目的地。',
  MDX072: '] 與 ( 之間有空格時，連結不會被解析。',
  MDX073: '每個參考連結的標籤都要有定義。',
  MDX074: '每個參考連結的標籤只定義一次。',
  MDX075: '圖片要有替代文字，或確認它只是裝飾。',
  MDX080: '段落下一行的 --- 或 === 會變成 Setext 標題，不是分隔線。',
  MDX081: 'YAML frontmatter 要用 --- 或 ... 關閉。',
  MDX082: 'frontmatter 後面空一行。',
  MDX083: '每個 HTML 註解都要關閉。',
  MDX084: 'Markdown 語法符號要用半形 ASCII 標點。',
  MDX085: '每個 $$ 數學區塊都要關閉。',
  MDX086: '引言的巢狀深度不要超過設定的上限（maxQuoteDepth）。',
  MDX090: '內文每行不超過設定的長度。',
  MDX091: '統一內文的中英、中數間距與成對的圓括號。',
};

// 出現時整份文件拒絕修正（docs/rules.md〈怎麼讀這份文件〉）。
const BLOCKING = new Set(['MDX053', 'MDX081', 'MDX083', 'MDX085', 'MDX086']);
// 預設停用（docs/rules.md 規則總表）。
const OFF = new Set(['MDX033', 'MDX090', 'MDX091']);

const order = [
  ['heading', '標題', 'Headings'],
  ['structure', '結構', 'Structure'],
  ['whitespace', '空白與換行', 'Whitespace'],
  ['link', '連結與圖片', 'Links and images'],
  ['list', '清單', 'Lists'],
  ['table', '表格', 'Tables'],
  ['fence', '程式碼圍籬', 'Code fences'],
  ['emphasis', '強調', 'Emphasis'],
  ['encoding', '編碼', 'Encoding'],
  ['style', '樣式', 'Style'],
  ['blockquote', '引言', 'Blockquotes'],
];

const src = fs.readFileSync(process.argv[2] ?? 0, 'utf8').split('\n').filter((l) => /^MDX\d{3}/.test(l));
const rules = src.map((l) => {
  const m = l.match(/^(MDX\d{3})\s+(\w+)\s+(yes|no)\s+(\S+)\s+(\S+) — (.*)$/);
  if (!m) throw new Error(`parse: ${l}`);
  return { id: m[1], sev: m[2], fix: m[3] === 'yes', cat: m[4], name: m[5], desc: m[6] };
});

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let out = '';
let total = 0;
let fix = 0;
let err = 0;
let info = 0;
for (const [cat, zh, en] of order) {
  const rs = rules.filter((r) => r.cat === cat);
  const f = rs.filter((r) => r.fix).length;
  const enCount = `${rs.length} rule${rs.length === 1 ? '' : 's'}, ${f} fixable`;
  out += '      <div class="rgroup">\n';
  out += `        <h3 class="rgroup__name"><span data-en="${en}">${zh}</span><span class="rgroup__count" data-en="${enCount}">${rs.length} 條，${f} 條可修正</span></h3>\n`;
  out += '        <ul class="rgroup__cells">\n';
  for (const r of rs) {
    if (!ZH[r.id]) throw new Error(`missing zh description: ${r.id}`);
    total += 1;
    if (r.fix) fix += 1;
    if (r.sev === 'error') err += 1;
    if (r.sev === 'info') info += 1;
    const zhLabel = `${r.id} ${r.name}，${r.sev}，${r.fix ? '可自動修正' : '只報告'}`;
    const enLabel = `${r.id} ${r.name}, ${r.sev}, ${r.fix ? 'fixable' : 'report only'}`;
    const flags = `${r.fix ? ' data-fix' : ''}${BLOCKING.has(r.id) ? ' data-block' : ''}${OFF.has(r.id) ? ' data-off' : ''}`;
    out += `          <li><button class="rcell" type="button" data-sev="${r.sev}"${flags} data-id="${r.id}" data-name="${esc(r.name)}" data-desc-zh="${esc(ZH[r.id])}" data-desc-en="${esc(r.desc)}" aria-label="${esc(zhLabel)}" data-en-aria-label="${esc(enLabel)}"><svg class="sev" aria-hidden="true"><use href="#sev-${r.sev}"></use></svg>${r.id.slice(3)}</button></li>\n`;
  }
  out += '        </ul>\n      </div>\n';
}

// 頁面文案寫死了這些數字；規則數量改變時，先改 index.html 的文案再改這裡。
if (total !== 51 || fix !== 21 || err !== 7 || info !== 8) throw new Error(`counts ${total}/${fix}/${err}/${info}`);
if (total !== rules.length) throw new Error('a rule category is missing from `order`');
for (const id of [...BLOCKING, ...OFF]) if (!rules.some((r) => r.id === id)) throw new Error(`unknown rule ${id}`);

process.stdout.write(out);
console.error(`ok ${total} rules, ${fix} fixable, ${err} error, ${info} info`);
