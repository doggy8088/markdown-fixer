# markdown-fixer 官網

`markdown-fixer` 的一頁式官網，純靜態 HTML／CSS／JavaScript，沒有建置流程、沒有相依套件、沒有後端。

## 預覽

```sh
cd site
python3 -m http.server 4173
```

打開 `http://localhost:4173/`。請用 HTTP 預覽，不要直接開 `file://`：剪貼簿 API 在非安全來源會退回 `document.execCommand`，行為與部署後不同。

## 結構

| 路徑 | 內容 |
| --- | --- |
| `index.html` | 唯一頁面。文案、示範案例、規則表、用法與頁尾都在這裡 |
| `assets/css/site.css` | 設計 token（明暗兩套）、版面、校樣痕跡樣式 |
| `assets/js/site.js` | 主題切換、頁首捲動狀態、複製。沒有頁籤、沒有動畫 |
| `assets/img/` | 圖示、社群卡與兩張印刷點綴圖；`favicon.svg` 是圖示的來源檔 |
| `site.webmanifest`、`robots.txt`、`sitemap.xml` | 站台中介資料 |
| `LICENSE` | 與 repo 根目錄相同的 MIT 授權 |

## 視覺規則

設計語言是活版印刷的雙色印刷品，只有三個顏色：紙白 `#ffffff`、墨黑 `#17181a`、硃砂 `#a82a1c`。深色主題是墨底紙白字，硃砂提亮為 `#ef6a4e`。

- 硃砂只出現在「被修正或被回報的地方」，而且是逐項列出的例外，不是拿來點綴的顏色：`mark.bad` 的回報底線、`ins` 的插入紅塊、`del.ws` 的刪除線、行號欄的刪除線、終端輸出裡的 `(fixable)`、規則編號 `MDX0xx`、規則表的可修正條數、複製成功的「已複製」，以及品牌記號的硃砂——頁首與頁尾的 `#`（校對時點在標題上的那一筆朱筆）、`favicon.svg` 底部的細條、社群卡上的 `#`。除了這些地方，頁面沒有別處用紅。
- 互動回饋刻意不用紅，才不會稀釋上面的意思：連結 hover 是底線由 1px 加粗到 2px、導覽 hover 是墨色底線、焦點環是 2px 墨色 `outline` 加 3px 間距、選取文字是墨底紙白反白、結束碼表格的 0／1／2 是墨色。要加新元件時先問一句：它是在「回報一個修正」嗎？不是就別用硃砂。
- 標題與內文用 Noto Serif TC，機器文字（檔名、指令、規則編號、終端輸出）用 IBM Plex Mono，只有這兩個家族。
- 內文只有 17、15、13px 三種字級。
- 沒有底色卡片、漸層或圓角；分區靠 1px 細線與 3px double 的印刷雙線。
- 點綴用的兩張印刷 ornament（`assets/img/ornament-fleuron.png`、`ornament-tailpiece.png`）也不吃硃砂：像素只有單一墨色加 alpha，當遮罩上色，一般區塊吃 `--ink`、墨色帶吃 `--slab-fg`。花飾在 `#safety` 開頭，書尾飾收在正文結尾、印刷雙線之前。

## 內容要同步的地方

頁面上的數字與範例都取自真實執行結果，升版時一起改：

- 版本號 `0.2.0`：一共有五處，漏掉任何一處就會前後不一致——JSON-LD `softwareVersion`、`#demo` 的 section note、`#rules` 的 section note、頁尾 `.ver`、頁尾 `.foot__meta` 那句「取自 markdown-fixer x.y.z 的實際執行結果」。社群卡上的版本是第六處，寫在圖裡，要重新產生。
- 規則總數與分類：`markdown-fixer --list-rules` 的輸出。表上的 51 條、21 條可自動修正、7 條 error、8 條 info 都要重算。只驗總數不夠，分類明細（heading 10、structure 7、link 6、whitespace 6、list 5、fence 4、table 4、emphasis 3、encoding 3、style 2、blockquote 1）也要一起核對，因為總數相同不代表組成相同。
- 示範案例：`index.html` 裡四段 `<article class="proof">` 的「修正前／修正後」與終端輸出，是對 `heading.md`、`table.md`、`cjk.md`、`whitespace.md` 實際跑 `--check` 與 `--write` 的結果，兩次執行串在同一個區塊裡。改了規則就重跑一次，不要手寫預期輸出。
- `--write` 的輸出要整段照抄，不能只留最後兩行。預設會逐檔回報檔名、`No problems.` 與 `Fixed N issue(s).`，空行之後才是彙總。少了逐檔那幾行，頁面就與真實輸出不符。
- 效能數字：6.5 ms 與 1.1 MB 取自根目錄 README 的量測。
- 社群卡：`assets/img/social-card.png`（1200×630）是截圖，不是向量，版本號與網址都燒在像素裡。改標語、換版本或換網域時三處同時要改並重新產生。

## 發佈

目標網址是 `https://markdown-fixer.gh.miniasp.com/`，走 GitHub Pages：`main` 分支、`/site` 目錄；`/site` 不含其他依賴，根路徑就能開。寫這份文件時 Pages 還沒啟用（`gh api repos/doggy8088/markdown-fixer --jq .has_pages` 回 `false`），所以這個網址與 `https://doggy8088.github.io/markdown-fixer/` 都還是 404。啟用後才算真的發佈，在那之前不要對外說站台上線了。

自訂網域要三件事同時成立：DNS 把 `markdown-fixer` 指成 CNAME `doggy8088.github.io`、repo 的 Settings → Pages 填上 `markdown-fixer.gh.miniasp.com`、以及 `site/CNAME` 這個檔案存在。少掉 `CNAME` 檔，下一次部署會把自訂網域設定清掉。DNS 這一項已經就緒，後兩項還要進 repo 設定才會成立。

憑證是 GitHub 自己簽的，Settings → Pages 填完網域到 `*.miniasp.com` 憑證生效之間會有空窗，這段時間 `https://` 會因為憑證不符而連不上，先確認憑證涵蓋新網域再勾 `Enforce HTTPS`。

換網域或路徑時，這幾處要一起改（沒有建置步驟可以自動替換）：

- `index.html`：`<link rel="canonical">`、`og:url`、`og:image`、`twitter:image`、JSON-LD `url`
- `site.webmanifest`：`start_url`、`scope`
- `robots.txt`、`sitemap.xml`
- `CNAME`

社群平台會快取 `og:image`，換圖後要重新抓取。

## 已知限制

- 字型從 Google Fonts 載入（Noto Serif TC、IBM Plex Mono）。離線開啟會退回系統字型，版面仍可用。
- 沒有 service worker，離線不可用，manifest 也刻意宣告 `display: browser`。
- 四個示範案例全部直接寫在 HTML 裡，沒有 JavaScript 也讀得到。只有複製按鈕與主題切換需要 JavaScript；沒有 JavaScript 時主題切換鈕會隱藏，頁面照系統偏好顯示。

## 授權

MIT，見 [`LICENSE`](LICENSE)。版權所有者 Will 保哥。
