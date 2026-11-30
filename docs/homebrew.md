# Homebrew tap

Homebrew 的安裝方式：

```sh
brew tap doggy8088/markdown-fixer
brew trust doggy8088/markdown-fixer
brew install markdown-fixer
```

Homebrew 6 起，第三方 tap 的 formula 必須先 `brew trust` 一次才會被載入。本文件說明 tap 的位置、formula 的內容、為什麼用手寫而不用 cargo-dist，以及每次發版要改什麼、怎麼驗證。發佈流程本身見 [release.md](release.md)，散佈管道的規格見 PRD〈9. 發佈與散佈〉。

## 現況

| 項目 | 位置 |
| --- | --- |
| tap repo | `doggy8088/homebrew-markdown-fixer`（`brew tap doggy8088/markdown-fixer`） |
| 草稿來源 | 本 repo 的 [`homebrew/`](../homebrew/) |
| 目前對應版本 | 0.2.0 |

tap repo 的根目錄只要三個檔案：`Formula/markdown-fixer.rb`、`README.md`、`LICENSE`。會留在本 repo 的 `homebrew/` 一份，是為了讓 formula 的變更跟程式碼一樣走 PR 與 code review；tap repo 只是 Homebrew 讀取的位置。

## Formula 的內容

- 四個平台：macOS aarch64、macOS x86_64、Linux aarch64、Linux x86_64。每一組的 `url` 指向 `releases/download/v<version>/` 下的 CLI 壓縮檔，並附上該檔案的 `sha256`。
- 壓縮檔內含一層 `markdown-fixer-<version>-<target>/` 目錄。Homebrew 解開壓縮檔時會去掉這層目錄，所以 `install` 只要 `bin.install "markdown-fixer"`，`README.md` 與 `LICENSE` 由 Homebrew 自動處理。
- 只安裝 CLI。musl 版本（Homebrew on Linux 用 glibc）與 C ABI 函式庫（`.tar.gz`／`.zip`）不納入 tap，需要的使用者從 [releases](https://github.com/doggy8088/markdown-fixer/releases) 下載；Rust 專案則以 `cargo add markdown-fixer` 相依。
- `test do` 驗證兩件事：`--version` 的輸出包含 version，以及 `--stdin --write --no-render-guard` 把 `#Title` 修成 `# Title`。第二項一定要帶 `--no-render-guard`——渲染保護會擋下 `#Title` 這種會改變渲染結果的修正（見 [architecture.md](architecture.md)）。

## 為什麼沒有用 cargo-dist 自動產生

`dedent-paste` 的 tap 由 cargo-dist 在發版時自動產生並推送 formula，tap 的 README 也寫明「不要手改」。本專案沒有比照，原因是 [release.md](release.md)〈後續〉已記錄的取捨：release workflow 沿用 `mhtml` 的手寫 matrix，同時打包 CLI 與 FFI 函式庫；若改用 cargo-dist，得先確認它能一起打包 FFI 的函式庫與標頭檔。

因此 formula 是手寫的：每次發版要改四個 `url` 與四個 `sha256`。`version` 不必寫——Homebrew 會從 URL 掃出來，寫了反而被 `brew audit --strict` 判為多餘。代價是發版多一個人工步驟，好處是不必先解決 cargo-dist 與 FFI 產物的相容問題。

## 發版後更新 formula

1. 取得四個 CLI 壓縮檔的雜湊：

   ```sh
   gh release download v0.2.1 -p SHA256SUMS -O - | \
     grep -E 'markdown-fixer-0\.2\.1-(aarch64|x86_64)-(apple-darwin|unknown-linux-gnu)\.tar\.gz$'
   ```

2. 改 `homebrew/Formula/markdown-fixer.rb` 的四組 `url` 與 `sha256`。
3. 依下一節驗證。
4. 把 `homebrew/Formula/markdown-fixer.rb`、`homebrew/README.md`、`homebrew/LICENSE` 複製到 tap repo 的根目錄並推送。
5. 在已安裝的機器上確認升級生效：`brew update && brew upgrade markdown-fixer`。

## 驗證

```sh
brew audit --strict --formula doggy8088/markdown-fixer/markdown-fixer
brew style doggy8088/markdown-fixer/markdown-fixer
brew install doggy8088/markdown-fixer/markdown-fixer
brew test doggy8088/markdown-fixer/markdown-fixer
markdown-fixer --version
brew uninstall markdown-fixer
```

`brew install` 會下載對應平台的壓縮檔並比對 `sha256`，這是真正會抓到「雜湊打錯、URL 指到不存在的版本」的一步。`brew test` 跑 formula 裡的 `test do`。

Homebrew 7 不能用路徑直接 `brew fetch`／`brew audit`（會回 `Invalid tap name` 或要求改用 formula 名稱），所以要先把 formula 放進一個 tap 再驗證：本機測試可以把 `homebrew/` 複製到暫存目錄，`git init` 之後用 `brew tap doggy8088/markdown-fixer /path/to/暫存目錄` 指過去（brew 會以 clone 方式讀取，所以該目錄必須是 git repo），驗證完再 `brew untap`。

0.2.0 的實測結果：`brew audit --strict` 與 `brew style` 無問題、`brew install` 通過雜湊比對、`brew test` 通過、安裝後的執行檔可以正常輸出 `markdown-fixer 0.2.0` 並修正文字。實測平台是 macOS aarch64。

## 已知限制

- Linux 分支的 formula 沒有在 Linux 上跑過 `brew install`；四組雜湊都由 `SHA256SUMS` 逐檔驗證過，但沒有實際安裝。
- formula 是手動同步的：本 repo 改了 `homebrew/` 不會自動推到 tap repo。
- 執行檔沒有做公證（notarization）。Homebrew 下載的檔案不帶 quarantine 屬性，macOS 上實測可直接執行。
- musl 與 C ABI 函式庫不在 tap 內。

## 後續

- 在 `release.yml` 加一個發版後推送 formula 的 job（比照 `dedent-paste` 的 `publish-homebrew-formula`），把「更新 formula」的第 4 步自動化。
- 在 CI 加一個 macOS runner 上的 `brew install` 冒煙測試。
