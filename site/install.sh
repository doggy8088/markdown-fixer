#!/bin/sh
# markdown-fixer 安裝程式（macOS、Linux）
#
#   curl -fsSL https://markdown-fixer.gh.miniasp.com/install.sh | sh
#   curl -fsSL https://markdown-fixer.gh.miniasp.com/install.sh | sh -s -- --version 0.2.0 --dir /usr/local/bin
#
# 從 GitHub Releases 下載預先編譯的執行檔、以 .sha256 驗證後放進安裝目錄。
# 只用 POSIX sh 與系統內建工具：curl 或 wget、tar、uname，以及 sha256sum 或 shasum。
# 不修改 shell 設定檔；安裝目錄不在 PATH 時只印出提示。
#
# 選項（也可以用環境變數設定）：
#   --version <x.y.z>   安裝指定版本，預設是最新版        MARKDOWN_FIXER_VERSION
#   --dir <path>        安裝目錄，預設 $HOME/.local/bin   MARKDOWN_FIXER_INSTALL_DIR
#   --target <triple>   指定平台，例如 x86_64-unknown-linux-gnu   MARKDOWN_FIXER_TARGET

set -eu

REPO="doggy8088/markdown-fixer"
BIN="markdown-fixer"

say() {
  printf '%s\n' "markdown-fixer: $*"
}

die() {
  printf '%s\n' "markdown-fixer: error: $*" >&2
  exit 1
}

has() {
  command -v "$1" >/dev/null 2>&1
}

version="${MARKDOWN_FIXER_VERSION:-}"
install_dir="${MARKDOWN_FIXER_INSTALL_DIR:-${HOME:-}/.local/bin}"
target="${MARKDOWN_FIXER_TARGET:-}"

while [ $# -gt 0 ]; do
  case "$1" in
    --version)
      [ $# -ge 2 ] || die "--version needs a value"
      version="$2"
      shift 2
      ;;
    --version=*)
      version="${1#*=}"
      shift
      ;;
    --dir)
      [ $# -ge 2 ] || die "--dir needs a value"
      install_dir="$2"
      shift 2
      ;;
    --dir=*)
      install_dir="${1#*=}"
      shift
      ;;
    --target)
      [ $# -ge 2 ] || die "--target needs a value"
      target="$2"
      shift 2
      ;;
    --target=*)
      target="${1#*=}"
      shift
      ;;
    -h | --help)
      cat <<'EOF'
Install markdown-fixer from GitHub Releases.

Usage: install.sh [--version <x.y.z>] [--dir <path>] [--target <triple>]

  --version   version to install (default: latest)     MARKDOWN_FIXER_VERSION
  --dir       install directory (default: ~/.local/bin) MARKDOWN_FIXER_INSTALL_DIR
  --target    release target, e.g. x86_64-unknown-linux-gnu  MARKDOWN_FIXER_TARGET
EOF
      exit 0
      ;;
    *)
      die "unknown option: $1"
      ;;
  esac
done

version="${version#v}"
[ -n "$install_dir" ] || die "cannot determine the install directory; set --dir or MARKDOWN_FIXER_INSTALL_DIR"

# ---------- 下載工具 ----------

if has curl; then
  fetch() {
    curl --proto '=https' --tlsv1.2 -fsSL --retry 3 -o "$2" "$1"
  }
  latest_tag() {
    curl --proto '=https' --tlsv1.2 -fsSLI -o /dev/null -w '%{url_effective}' "https://github.com/$REPO/releases/latest"
  }
elif has wget; then
  fetch() {
    wget -q -O "$2" "$1"
  }
  latest_tag() {
    wget -q -S --spider "https://github.com/$REPO/releases/latest" 2>&1 \
      | sed -n 's/^ *[Ll]ocation: *//p' | tail -n 1 | tr -d '\r'
  }
else
  die "curl or wget is required"
fi

if has sha256sum; then
  sha256() {
    sha256sum "$1" | cut -d ' ' -f 1
  }
elif has shasum; then
  sha256() {
    shasum -a 256 "$1" | cut -d ' ' -f 1
  }
else
  die "sha256sum or shasum is required to verify the download"
fi

has tar || die "tar is required"

# ---------- 平台 ----------

if [ -z "$target" ]; then
  os="$(uname -s)"
  arch="$(uname -m)"

  case "$arch" in
    x86_64 | amd64) arch="x86_64" ;;
    arm64 | aarch64) arch="aarch64" ;;
    *) die "unsupported CPU architecture: $arch (build from source: cargo install markdown-fixer-cli --locked)" ;;
  esac

  case "$os" in
    Darwin)
      # 在 Apple silicon 上以 Rosetta 執行的 shell 會回報 x86_64，改裝原生版本。
      if [ "$arch" = "x86_64" ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = "1" ]; then
        arch="aarch64"
      fi
      target="$arch-apple-darwin"
      ;;
    Linux)
      # musl 版是靜態連結，glibc 與 musl 系統都能直接執行。
      target="$arch-unknown-linux-musl"
      ;;
    MINGW* | MSYS* | CYGWIN*)
      die "on Windows, run in PowerShell: irm https://markdown-fixer.gh.miniasp.com/install.ps1 | iex"
      ;;
    *)
      die "unsupported OS: $os (build from source: cargo install markdown-fixer-cli --locked)"
      ;;
  esac
fi

# ---------- 版本 ----------

if [ -z "$version" ]; then
  url="$(latest_tag)" || die "cannot reach GitHub to find the latest release"
  version="${url##*/tag/v}"
  case "$version" in
    "" | */* | *" "*) die "cannot determine the latest version (got: $url)" ;;
  esac
fi

# ---------- 下載與驗證 ----------

name="$BIN-$version-$target"
archive="$name.tar.gz"
base="https://github.com/$REPO/releases/download/v$version"

tmp="$(mktemp -d 2>/dev/null || mktemp -d -t markdown-fixer)"
trap 'rm -rf "$tmp"' EXIT INT TERM

say "downloading $archive"
fetch "$base/$archive" "$tmp/$archive" || die "download failed: $base/$archive"
fetch "$base/$archive.sha256" "$tmp/$archive.sha256" || die "download failed: $base/$archive.sha256"

expected="$(cut -d ' ' -f 1 <"$tmp/$archive.sha256" | tr 'A-F' 'a-f')"
actual="$(sha256 "$tmp/$archive")"
[ "${#expected}" -eq 64 ] || die "invalid checksum file: $archive.sha256"
[ "$expected" = "$actual" ] || die "checksum mismatch for $archive (expected $expected, got $actual)"
say "checksum verified"

tar -xzf "$tmp/$archive" -C "$tmp" || die "cannot extract $archive"
[ -f "$tmp/$name/$BIN" ] || die "$archive does not contain $name/$BIN"

# ---------- 安裝 ----------

mkdir -p "$install_dir" || die "cannot create $install_dir"
# 先複製成暫存檔再改名，正在執行中的舊版本不會被寫到一半。
cp "$tmp/$name/$BIN" "$install_dir/.$BIN.tmp" || die "cannot write to $install_dir"
chmod 755 "$install_dir/.$BIN.tmp"
mv -f "$install_dir/.$BIN.tmp" "$install_dir/$BIN"

installed="$("$install_dir/$BIN" --version 2>/dev/null || true)"
[ -n "$installed" ] || die "installed $install_dir/$BIN but it does not run on this system"
say "installed $installed to $install_dir/$BIN"

case ":${PATH:-}:" in
  *":$install_dir:"*) ;;
  *)
    say "$install_dir is not on your PATH. Add this line to your shell profile:"
    # shellcheck disable=SC2016 # 刻意印出字面上的 $PATH，讓使用者貼進設定檔。
    printf '\n  export PATH="%s:$PATH"\n\n' "$install_dir"
    ;;
esac
