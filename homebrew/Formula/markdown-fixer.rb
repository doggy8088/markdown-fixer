class MarkdownFixer < Formula
  desc "Check and safely auto-fix common Markdown syntax problems"
  homepage "https://markdown-fixer.gh.miniasp.com/"
  license "MIT"

  on_macos do
    on_arm do
      url "https://github.com/doggy8088/markdown-fixer/releases/download/v0.2.0/markdown-fixer-0.2.0-aarch64-apple-darwin.tar.gz"
      sha256 "8c8a45381ca14ef5185924efc66c116510f33ea7e7398199d82198119c422395"
    end

    on_intel do
      url "https://github.com/doggy8088/markdown-fixer/releases/download/v0.2.0/markdown-fixer-0.2.0-x86_64-apple-darwin.tar.gz"
      sha256 "d22a851e303ea6958dcda9f8df034f366fc71f4c3accb66ae0742efebd745631"
    end
  end

  on_linux do
    on_arm do
      url "https://github.com/doggy8088/markdown-fixer/releases/download/v0.2.0/markdown-fixer-0.2.0-aarch64-unknown-linux-gnu.tar.gz"
      sha256 "a6ccd328de72aada71073f6f2b11475c69a4525e3add1caca5425381c8c3a857"
    end

    on_intel do
      url "https://github.com/doggy8088/markdown-fixer/releases/download/v0.2.0/markdown-fixer-0.2.0-x86_64-unknown-linux-gnu.tar.gz"
      sha256 "3f7fc904176c53fc5efd6f720591f3551103924d2f0df395d1713303d5a03c1e"
    end
  end

  def install
    # 壓縮檔內含一層 markdown-fixer-<version>-<target>/ 目錄，Homebrew 解開時會去掉它，
    # 只安裝執行檔（README 與 LICENSE 由 Homebrew 自動處理）。
    bin.install "markdown-fixer"
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/markdown-fixer --version")
    assert_equal "# Title\n",
                 pipe_output("#{bin}/markdown-fixer --stdin --write --quiet --ignore-rule MDX003 --no-render-guard",
                             "#Title\n")
  end
end
