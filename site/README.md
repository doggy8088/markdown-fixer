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
| `index.html` | 唯一頁面。hero 稿紙、示範案例、51 格規則、用法與頁尾都在這裡 |
| `assets/css/site.css` | 設計 token（稿紙與黑板兩套）、稿紙格線、批改記號與動畫 |
| `assets/js/site.js` | 語言切換、主題切換、頁首捲動狀態、複製、hero 批改動畫、規則格說明 |
| `assets/img/` | 圖示與社群卡；`favicon.svg` 是圖示的來源檔 |
| `install.sh`、`install.ps1` | 一行安裝程式，部署後在站台根目錄，見〈一行安裝〉 |
| `site.webmanifest`、`robots.txt`、`sitemap.xml` | 站台中介資料 |
| `LICENSE` | 與 repo 根目錄相同的 MIT 授權 |

## 視覺規則

設計語言是綠格稿紙加上紅筆批改：學生在稿紙上寫字，老師用紅筆圈出要改的地方。深色主題是黑板與粉筆。

| Token | 淺色（稿紙） | 深色（黑板） | 用途 |
| --- | --- | --- | --- |
| `--paper` | `#f6f8f3` | `#17251e` | 頁面底色 |
| `--sheet` | `#fcfdfa` | `#1b2b23` | 稿紙格、作業簿、規則格的底 |
| `--ink` | `#1c2620` | `#e6ece3` | 字 |
| `--grid`／`--grid-strong`／`--grid-soft` | `#86b79a`／`#3f8a63`／`#dde9e0` | `#3f6852`／`#6aa585`／`#253a2f` | 稿紙格線、框線、作業簿橫線 |
| `--green-ink` | `#2b6b4a` | `#8fcfaa` | Markdown 符號、旗標、inline code |
| `--pen` | `#cf2530` | `#ff8f80` | 紅筆，只用在批改 |
| `--board` | `#1f3329` | `#0f1a15` | `#safety` 黑板與終端輸出 |

- 紅筆（`--pen`）只出現在「被修正或被回報的地方」：hero 的插入號、調位號與眉批，`mark.bad` 的紅色波浪底線，`ins` 的插入標記，`del.ws` 與行號欄的刪除線，終端輸出的 `(fixable)`，`#safety` 拒絕修正的規則編號，規則格上可自動修正的紅圈，複製成功的「已複製」，以及品牌的 `#`（頁首、頁尾、`favicon.svg` 底部的插入號、社群卡）。其他地方都不用紅色。
- 互動回饋一律不用紅：hover 是底線加粗或底色換成 `--grid-soft`，焦點環是 2px 墨色 `outline`，選取中的規則格是稿紙綠外框。
- 字型只有三個家族：標題與稿紙上的字用霞鶩文楷 TC（`LXGW WenKai TC`，400／700），內文用系統黑體（PingFang TC、Noto Sans TC、微軟正黑體），機器文字用 Fragment Mono。Fragment Mono 只有 400，不要替程式碼加粗。
- hero 稿紙一格一字，標點也各佔一格。欄數依寬度切換：手機 8 欄、640px 以上 10 欄、1024px 以上 11 欄。格子大小用 container query 單位（`cqi`）計算，字級跟著格子縮放。
- 批改動畫只有 hero 這一段，載入時播一次：原稿、紅筆畫記號、字移格、眉批出現。HTML 本身就是批改完成的樣子，沒有 JavaScript 或開啟「減少動態效果」時直接顯示完成狀態。動畫的終態必須等於真實的 `--write` 輸出（`#標題` 變成 `# 標題`、`**審查：**通過` 變成 `**審查**：通過`，兩行都用 `--stdin --write` 實測過）。
- 嚴重度用形狀區分，不靠顏色：error 是實心八角形加 ×、warning 是三角形加 !、info 是圓圈加 i，圖示在 `index.html` 開頭的 SVG sprite（`#sev-error`、`#sev-warning`、`#sev-info`）。規則格左上角放圖示，error 格另外加粗框線；可自動修正的規則畫紅圈。紅色只代表「會被修正」，所以不拿紅色標 error。
- 圖例與說明欄的嚴重度文字以 `docs/rules.md`〈怎麼讀這份文件〉為準：error 與 warning 都會讓檢查失敗（結束碼 1），info 只有加 `--strict` 才算。

## 中英雙語

同一份 `index.html` 同時有中文與英文：中文直接寫在 HTML 裡，英文放在同一個元素的 `data-en`（取代 innerHTML）或 `data-en-aria-label`、`data-en-content`（取代屬性）。改文案時中英兩邊在同一行，一起改。

- 語言的決定順序：網址的 `?lang=zh` 或 `?lang=en`（不記憶，方便分享指定語言的連結；不做 `hreflang`，因為爬蟲不跑 JavaScript，兩個網址看到的都是中文），其次是 `localStorage` 的 `mdx-lang`（按頁首的 EN／中文 鈕切換時寫入），最後看 `navigator.languages` 裡第一個中文或英文；兩者都沒有就用英文。
- 判斷寫在 `<head>` 的內聯腳本，先設好 `<html lang>` 與 `data-lang`。英文頁面在 `site.js` 換好字之前加上 `i18n-pending` 先隱藏，避免閃一下中文；腳本載入失敗時三秒後照樣顯示（中文）。
- hero 的稿紙版面中英差太多，所以各寫一份，用 `data-lang-only="zh"`／`"en"` 切換顯示。英文稿紙一格一個字母，「Fix syntax,」與「keep words.」剛好各 11 格，所有寬度都用 11 欄。
- 規則格的中文說明在 `scripts/site-rule-cells.mjs` 的 `ZH` 表（對照 `docs/rules.md`），英文說明直接取自 `--list-rules`。
- 規則 ID、規則名稱、終端輸出、程式碼與指令不翻譯，兩種語言都一樣。
- 沒有 JavaScript 時只有中文。og 與 twitter 的中介資料也只有中文，因為爬蟲不跑 JavaScript。

## 一行安裝

```sh
curl -fsSL https://markdown-fixer.gh.miniasp.com/install.sh | sh
```

```powershell
irm https://markdown-fixer.gh.miniasp.com/install.ps1 | iex
```

兩支腳本都只用系統內建的工具，從 GitHub Releases 下載對應平台的壓縮檔、以同名的 `.sha256` 驗證、解出執行檔放進安裝目錄，最後執行一次 `--version` 確認跑得動。

- 最新版本讀 `https://github.com/doggy8088/markdown-fixer/releases/latest` 的轉址取得，不呼叫 GitHub API（匿名呼叫有頻率限制，也省掉解析 JSON）。`vX.Y.Z-npm` 標籤不會觸發 `release.yml`，所以 latest 一定是帶有執行檔的版本。
- `install.sh` 是 POSIX `sh`（`dash` 與 busybox 都能跑），需要 `curl` 或 `wget`、`tar`、`sha256sum` 或 `shasum`。Linux 一律裝 musl 版：它是靜態連結，glibc 與 musl 系統都能直接執行，省掉偵測 libc。在 Apple silicon 上以 Rosetta 執行的 shell 會改裝原生 aarch64 版。預設裝到 `~/.local/bin`，不改 shell 設定檔，只在目錄不在 PATH 時印出提示。選項：`--version`、`--dir`、`--target`，或對應的 `MARKDOWN_FIXER_VERSION`、`MARKDOWN_FIXER_INSTALL_DIR`、`MARKDOWN_FIXER_TARGET`。
- `install.ps1` 支援 Windows PowerShell 5.1 與 PowerShell 7，裝到 `%LOCALAPPDATA%\Programs\markdown-fixer\bin` 並加入使用者 PATH（`MARKDOWN_FIXER_NO_MODIFY_PATH=1` 時不改）。錯誤用 `throw` 而不是 `exit`，因為在 `irm | iex` 下 `exit` 會關掉使用者的視窗。整支腳本包在 `& { ... }` 裡執行，`irm | iex` 跑完後不會在使用者的工作階段留下變數、函式或 `$ErrorActionPreference` 的變更；參數因此只能用環境變數傳。
- `install.ps1` 必須保持純 ASCII，所以註解是英文。GitHub Pages 送出 `install.ps1` 時的 Content-Type 是 `application/octet-stream`，不帶 charset（2026-11-30 部署後以 `curl -sI https://markdown-fixer.gh.miniasp.com/install.ps1` 確認；`install.sh` 則是 `application/x-sh`）。Windows PowerShell 5.1 的 `irm` 遇到這種回應會用 Latin-1 解碼，任何非 ASCII 字元都會變成亂碼。同一天 `installers.yml` 在 Windows x64 與 ARM64 上，以同樣的 Content-Type 跑 `irm | iex`，Windows PowerShell 5.1 與 PowerShell 7 都通過。
- `.github/workflows/installers.yml` 在 Ubuntu（x64、arm64）、macOS、Alpine（busybox `wget`）與 Windows（x64、arm64，各跑 Windows PowerShell 5.1 與 PowerShell 7）上，用最新的 Release 實際安裝並執行一次。Windows 的 job 用本機 HTTP 伺服器以 `application/octet-stream` 送出腳本，照使用者的用法跑 `irm | iex`，並檢查 `$ErrorActionPreference` 沒有外洩。腳本變更時、以及 `Release` workflow 成功跑完後（`workflow_run`；`release.yml` 用預設的 `GITHUB_TOKEN` 建立 Release，不會觸發 `release: published`）都會跑。

## 內容要同步的地方

頁面上的數字與範例都取自真實執行結果，升版時一起改：

- 版本號 `0.2.0`：JSON-LD `softwareVersion`、`#demo` 的 section note、`#rules` 的 section note、頁尾 `.ver`、頁尾 `.foot__meta` 那句「取自 markdown-fixer x.y.z 的實際執行結果」，其中三句 note 與頁尾那句的 `data-en` 英文也各有一份，漏掉任何一處就會前後不一致。`#install` 裡 `--version 0.2.0` 的範例（中英各一）只是示範，跟著升版比較不會讓人誤會。社群卡上的版本寫在圖裡，要重新產生。用 `grep -n '0\.2\.0' site/index.html` 逐一確認。
- 規則總數與分類：`markdown-fixer --list-rules` 的輸出。`#rules` 的 51 格是從這份輸出產生的（每格的 `data-sev`、`data-fix`、`data-desc-en` 都來自同一行，`data-desc-zh`、`data-block`、`data-off` 來自腳本裡手動維護的表），不要手改，用 `scripts/site-rule-cells.mjs` 重新產生（用法寫在檔頭）。頁面上的 51 條、21 條可自動修正、7 條 error、8 條 info 都要重算。只驗總數不夠，分類明細（heading 10、structure 7、link 6、whitespace 6、list 5、fence 4、table 4、emphasis 3、encoding 3、style 2、blockquote 1）也要一起核對，因為總數相同不代表組成相同。
- 示範案例：`index.html` 裡四段 `<article class="case">` 的「修正前／修正後」與終端輸出，是對 `heading.md`、`table.md`、`cjk.md`、`whitespace.md` 實際跑 `--check` 與 `--write` 的結果，兩次執行串在同一個區塊裡。改了規則就重跑一次，不要手寫預期輸出。
- `--write` 的輸出要整段照抄，不能只留最後兩行。預設會逐檔回報檔名、`No problems.` 與 `Fixed N issue(s).`，空行之後才是彙總。少了逐檔那幾行，頁面就與真實輸出不符。
- 效能數字：6.5 ms 與 1.1 MB 取自根目錄 README 的量測。
- 社群卡：`assets/img/social-card.png`（1200×630）是截圖，不是向量，版本號與網址都燒在像素裡。改標語、換版本或換網域時三處同時要改並重新產生。來源是 `scripts/site-social-card.html`，用無頭 Chrome 以 1200×630 視窗截圖，指令寫在檔頭。
- 圖示：`favicon-*.png`、`icon-*.png`、`apple-touch-icon.png` 與 `favicon.ico` 都從 `favicon.svg` 算圖而來，改了 SVG 就全部重新產生。

## 發佈

站台在 `https://markdown-fixer.gh.miniasp.com/`，2026-11-30 啟用，`https_enforced` 為 `true`。

部署走 GitHub Pages 的 Actions 流程，設定在 `.github/workflows/pages.yml`：`main` 分支有 `site/**` 變更時，把整個 `site/` 打包成 artifact 上傳再部署。之所以不用 Settings 裡的「Deploy from a branch」，是因為那個來源的 path 只接受 `/` 或 `/docs`（API 對 `/site` 直接回 422），而站台在 `site/`。改用 Actions 之後目錄不必搬，站台本身仍然是純靜態、沒有建置步驟。

自訂網域要四件事同時成立：DNS 把 `markdown-fixer` 指成 CNAME `doggy8088.github.io`、Pages 的 custom domain 設為 `markdown-fixer.gh.miniasp.com`、`site/CNAME` 這個檔案存在、以及 `protected_domain_state` 回 `verified`。少掉 `CNAME` 檔，下一次部署會把自訂網域設定清掉。

憑證由 GitHub 代簽，目前是 Let's Encrypt、效期約 90 天並自動續。從設定網域到簽發之間有數分鐘空窗，那段時間 `https://` 會回憑證錯誤；用 `openssl s_client -connect markdown-fixer.gh.miniasp.com:443 -servername markdown-fixer.gh.miniasp.com` 確認 `subject` 已經是這個網域、而不是 `*.github.io`，再勾 `Enforce HTTPS`。勾選的當下也會中斷一兩分鐘，重試就會恢復。

啟用與排查時踩到的陷阱，記在這裡：

- 建立 Pages 的 API 請求就算帶了 `cname`，回應裡的 `cname` 仍是 `null`。自訂網域要用 `PUT /repos/{owner}/{repo}/pages` 另外設定一次才寫得進去。
- 在 Pages 啟用之前推送的 workflow 一定失敗，因為那時還沒有 Pages 站台可以部署。啟用後重新推送，或 `gh workflow run pages.yml` 手動觸發一次即可。
- `deploy-pages` 偶爾會在 artifact 剛上傳完成時回報 `No artifacts named "github-pages" were found`。那是 API 的競態，不是設定錯誤，`gh run rerun <run-id> --failed` 重跑就會過，不用改 workflow。
- 勾完 `Enforce HTTPS` 之後，`http://` 的首頁可能還會回 200 一小段時間。那是 CDN 上舊的 `Cache-Control: max-age=600` 還在，其他路徑已即時 301，等快取過期就一致了。

換網域或路徑時，這幾處要一起改（沒有建置步驟可以自動替換）：

- `index.html`：`<link rel="canonical">`、`og:url`、`og:image`、`twitter:image`、JSON-LD `url`
- `site.webmanifest`：`start_url`、`scope`
- `robots.txt`、`sitemap.xml`
- `CNAME`

社群平台會快取 `og:image`，換圖後要重新抓取。

## 已知限制

- 字型從 Google Fonts 載入（LXGW WenKai TC、Fragment Mono）。離線開啟會退回系統的楷書與等寬字型，版面仍可用。
- 沒有 service worker，離線不可用，manifest 也刻意宣告 `display: browser`。
- 四個示範案例全部直接寫在 HTML 裡，沒有 JavaScript 也讀得到。需要 JavaScript 的只有語言切換、複製按鈕、主題切換、hero 批改動畫、規則格說明，以及在 Windows 上把 hero 的安裝指令換成 PowerShell 版本。沒有 JavaScript 時，語言與主題切換鈕、重播按鈕與規則說明欄都會隱藏，頁面是中文、照系統偏好顯示，hero 直接是批改完成的樣子。

## 授權

MIT，見 [`LICENSE`](LICENSE)。版權所有者 Will 保哥。
