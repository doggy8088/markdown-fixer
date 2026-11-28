//! MDX091：正文的中英混排空格與圓括號。

use crate::Problem;
use crate::cjk_emphasis::{inline_paragraphs, is_emphasis_prose_line};
use crate::jsregex::re;
use crate::jsstr::{self, JsString};
use crate::mask::{MaskOptions, build_mask};
use crate::rules::{Enabled, Overrides, make_problem};
use crate::scan::{
    Scan, is_atx_heading, is_protected_line, is_thematic_break, scan_document_with,
    scan_quote_markers,
};

pub(crate) const RULE: &str = "MDX091";
const MESSAGE: &str = "Normalize spacing between Han and ASCII letters or digits, and use spaced ASCII parentheses in prose.";
const SPACE: u16 = 0x20;
const OPEN: u16 = 0x28;
const CLOSE: u16 = 0x29;
const WIDE_OPEN: u16 = 0xFF08;
const WIDE_CLOSE: u16 = 0xFF09;

fn is_open(ch: u16) -> bool {
    matches!(ch, OPEN | WIDE_OPEN)
}

fn is_close(ch: u16) -> bool {
    matches!(ch, CLOSE | WIDE_CLOSE)
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Kind {
    Ascii,
    Han,
}

fn kind(ch: char) -> Option<Kind> {
    if ch.is_ascii_alphanumeric() {
        return Some(Kind::Ascii);
    }
    // 與 oracle 使用同一份固定範圍，涵蓋補充平面及相容漢字。
    matches!(
        ch as u32,
        0x3007 | 0x3400..=0x4DBF | 0x4E00..=0x9FFF
            | 0xF900..=0xFA6D | 0xFA70..=0xFAD9
            | 0x20000..=0x2A6DF | 0x2A700..=0x2B81D | 0x2B820..=0x2CEAD
            | 0x2CEB0..=0x2EBE0 | 0x2EBF0..=0x2EE5D | 0x2F800..=0x2FA1D
            | 0x30000..=0x3134A | 0x31350..=0x33479
    )
    .then_some(Kind::Han)
}

fn round_ends(text: &[u16], is_masked: impl Fn(usize) -> bool) -> Vec<usize> {
    let mut opens = Vec::new();
    let mut ends = vec![0; text.len()];
    for (i, &ch) in text.iter().enumerate() {
        if is_masked(i) {
            continue;
        }
        if is_open(ch) {
            opens.push(i);
        } else if is_close(ch) {
            if let Some(start) = opens.pop() {
                ends[start] = i + 1;
            }
        }
    }
    ends
}

/// 單一美元符號的數學式可跨行，保護原本的公式內容。
fn mask_typography_math(text: &[u16], mask: &mut [bool]) {
    const DOLLAR: u16 = 0x24;
    let is_space = |ch| matches!(ch, 0x09 | 0x0A | 0x0C | 0x0D | SPACE);
    let mut open = None;
    for (i, &ch) in text.iter().enumerate() {
        if ch != DOLLAR || mask[i] {
            continue;
        }
        let before = i.checked_sub(1).map(|j| text[j]);
        let after = text.get(i + 1).copied();
        if before == Some(DOLLAR) || after == Some(DOLLAR) {
            open = None;
        } else if let Some(start) = open.filter(|_| before.is_some_and(|ch| !is_space(ch))) {
            mask[start..=i].fill(true);
            open = None;
        } else {
            open = after.is_some_and(|ch| !is_space(ch)).then_some(i);
        }
    }
}

/// 以整個行內區塊建立遮罩，保護跨行的 code span 與連結。方括號內容可能是
/// shortcut reference，因此一併略過，連結形狀的全形括號也保留。
fn typography_mask(text: &[u16]) -> Vec<bool> {
    let mut mask = build_mask(
        text,
        MaskOptions {
            mask_reference_labels: false,
            ..MaskOptions::default()
        },
    );
    let html = re!(
        r#"<!--[\s\S]*?-->|<(\/?)([A-Za-z][A-Za-z0-9-]*)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>"#
    );
    let raw_names = ["code", "kbd", "samp", "pre", "script", "style", "textarea"];
    let mut raw_opens: [Vec<usize>; 7] = Default::default();
    for span in html.find_iter(text) {
        mask[span.start()..span.end()].fill(true);
        if let (Some((slash, name_start)), Some((_, name_end))) = (span.get(1), span.get(2)) {
            let name = jsstr::to_string(&text[name_start..name_end]);
            if let Some(tag) = raw_names
                .iter()
                .position(|raw| raw.eq_ignore_ascii_case(&name))
            {
                let opens = &mut raw_opens[tag];
                if slash != name_start {
                    if let Some(open) = opens.pop() {
                        mask[open..span.end()].fill(true);
                    }
                } else if text[span.end() - 2] != 0x2F {
                    opens.push(span.start());
                }
            }
        }
    }

    mask_typography_math(text, &mut mask);

    let mut square = Vec::new();
    let mut ends = vec![0; text.len()];
    let mut destinations = Vec::new();
    for (i, &ch) in text.iter().enumerate() {
        if mask[i] {
            continue;
        }
        match ch {
            0x5B | 0xFF3B => square.push(i), // [ ［
            0x5D | 0xFF3D => {
                if let Some(start) = square.pop() {
                    ends[start] = ends[start].max(i + 1);
                }
                if text.get(i + 1).copied().is_some_and(is_open) && !mask[i + 1] {
                    destinations.push(i + 1);
                }
            }
            _ => {}
        }
    }
    if !destinations.is_empty() {
        let masked_ends = round_ends(text, |i| mask[i]);
        let mut raw_ends = None;
        for start in destinations {
            let mut end = masked_ends[start];
            // 裸 URL 的遮罩可能含 ]（URL）的右括號。保護目的地，讓後續正文仍可修正。
            if end == 0 && text[start] == WIDE_OPEN {
                end = raw_ends.get_or_insert_with(|| round_ends(text, |_| false))[start];
            }
            let end = if end == 0 { text.len() } else { end };
            ends[start] = ends[start].max(end);
        }
    }
    let mut end = 0;
    for (i, (protected, from_here)) in mask.iter_mut().zip(ends).enumerate() {
        end = end.max(from_here);
        *protected |= i < end;
    }
    mask
}

#[derive(Clone, Copy)]
struct Edit {
    start: usize,
    end: usize,
    replacement: u16,
}

impl Edit {
    fn space(start: usize, end: usize) -> Self {
        Self {
            start,
            end,
            replacement: SPACE,
        }
    }

    fn ascii_paren(start: usize, replacement: u16) -> Self {
        Self {
            start,
            end: start + 1,
            replacement,
        }
    }
}

fn typography_edits(line: &[u16], mask: &[bool]) -> Vec<Edit> {
    let mut edits = Vec::new();
    let mut opens = Vec::new();
    let mut previous = None;
    let mut points = char::decode_utf16(line.iter().copied()).peekable();
    let mut start = 0;
    while let Some(point) = points.next() {
        let ch = point.unwrap_or(char::REPLACEMENT_CHARACTER);
        let end = start + ch.len_utf16();
        if mask[start..end].iter().any(|&protected| protected) {
            previous = None;
        } else if let Some(current) = kind(ch) {
            if let Some((before, before_end)) = previous {
                if before != current && start - before_end != 1 {
                    edits.push(Edit::space(before_end, start));
                }
            }
            previous = Some((current, end));
        } else if line[start] != SPACE {
            if is_open(line[start]) {
                let space_before = previous.is_some_and(|(_, before_end)| before_end == start);
                opens.push((start, space_before));
            } else if is_close(line[start]) {
                if let Some((open, space_before)) = opens.pop() {
                    if space_before {
                        edits.push(Edit::space(open, open));
                    }
                    if line[open] == WIDE_OPEN {
                        edits.push(Edit::ascii_paren(open, OPEN));
                    }
                    if line[start] == WIDE_CLOSE {
                        edits.push(Edit::ascii_paren(start, CLOSE));
                    }
                    if let Some(Ok(next)) = points.peek() {
                        if kind(*next).is_some()
                            && !mask[end..end + next.len_utf16()].iter().any(|&item| item)
                        {
                            edits.push(Edit::space(end, end));
                        }
                    }
                }
            }
            previous = None;
        }
        start = end;
    }
    edits.sort_unstable_by_key(|edit| (edit.start, edit.end));
    edits
}

#[derive(Clone, Copy)]
enum ReferenceTail {
    Destination,
    Title,
    TitleContent(u16),
}

fn has_title_end(text: &[u16], close: u16) -> bool {
    let mut iter = text.iter();
    while let Some(&ch) = iter.next() {
        if ch == 0x5C {
            iter.next();
        } else if ch == close {
            return true;
        }
    }
    false
}

fn read_title(title: &[u16]) -> Option<ReferenceTail> {
    let (&open, content) = title.split_first()?;
    let close = if open == OPEN { CLOSE } else { open };
    (!has_title_end(content, close)).then_some(ReferenceTail::TitleContent(close))
}

fn after_destination(text: &[u16]) -> Option<ReferenceTail> {
    match re!(r#"^(?:<[^>]*>|[^ \t]+)[ \t]+(["'(].*)$"#)
        .exec(text)
        .and_then(|m| m.get(1))
    {
        Some((start, end)) => read_title(&text[start..end]),
        None => Some(ReferenceTail::Title),
    }
}

/// 參考定義的目的地與標題可能延伸到後續行。先保留這些行，再掃描正文。
fn reference_lines(scan: &Scan) -> Vec<bool> {
    let definition = re!(r"^(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)?\[(?:\\.|[^\]\\])+\]:[ \t]*(.*)$");
    let mut reserved = vec![false; scan.lines.len()];
    let mut pending = None;
    let mut depth = 0;
    for (i, (line, info)) in scan.lines.iter().zip(&scan.info).enumerate() {
        let (quote_depth, end) = scan_quote_markers(line);
        let indented_continuation = info.indented_code && pending.is_some() && quote_depth == depth;
        if (is_protected_line(info) && !info.definition && !indented_continuation) || info.fence {
            pending = None;
            continue;
        }
        let body = &line[end..];
        let indent = body
            .iter()
            .take_while(|&&ch| matches!(ch, SPACE | 9))
            .count();
        let body = &body[indent..];
        if body.is_empty() {
            pending = None;
            continue;
        }
        if quote_depth != depth {
            pending = None;
        }
        if let Some(ReferenceTail::TitleContent(close)) = pending {
            reserved[i] = true;
            if has_title_end(body, close) {
                pending = None;
            }
            continue;
        }
        if let Some((start, end)) = definition.exec(body).and_then(|m| m.get(1)) {
            reserved[i] = true;
            depth = quote_depth;
            pending = if start == end {
                Some(ReferenceTail::Destination)
            } else {
                after_destination(&body[start..end])
            };
        } else {
            pending = match pending {
                Some(ReferenceTail::Destination) => {
                    reserved[i] = true;
                    after_destination(body)
                }
                Some(ReferenceTail::Title) if matches!(body[0], 0x22 | 0x27 | OPEN) => {
                    reserved[i] = true;
                    read_title(body)
                }
                _ => None,
            };
        }
    }
    reserved
}

fn for_each_typography_line(scan: &Scan, mut callback: impl FnMut(usize, &[Edit])) {
    // 看似清單或表格列的行可能仍位於跨行 code span 裡。
    let boundary = |next: &[u16], previous: &[u16]| {
        is_atx_heading(next) || is_atx_heading(previous) || is_thematic_break(next)
    };
    let reference_lines = reference_lines(scan);
    let is_prose = |line: &[u16], info: &crate::scan::LineInfo| {
        is_emphasis_prose_line(line, info) || info.definition
    };
    for (from, to) in inline_paragraphs(&scan.lines, &scan.info, boundary, is_prose) {
        let text = jsstr::join_lines(&scan.lines[from..=to]);
        let mask = typography_mask(&text);
        let mut offset = 0;
        for i in from..=to {
            let line = &scan.lines[i];
            let end = offset + line.len();
            if !reference_lines[i] {
                let edits = typography_edits(line, &mask[offset..end]);
                if !edits.is_empty() {
                    callback(i, &edits);
                }
            }
            offset = end + 1;
        }
    }
}

pub(crate) fn diagnose(scan: &Scan, enabled: &Enabled) -> Vec<Problem> {
    let mut problems = Vec::new();
    if enabled.is(RULE) {
        for_each_typography_line(scan, |i, edits| {
            problems.push(make_problem(
                RULE,
                i + 1,
                edits[0].start + 1,
                MESSAGE,
                Overrides::NONE,
            ));
        });
    }
    problems
}

pub(crate) fn apply(text: JsString, enabled: &Enabled) -> JsString {
    if !enabled.is(RULE) {
        return text;
    }
    let mut scan = scan_document_with(&text, enabled.limits);
    let mut replacements = Vec::new();
    for_each_typography_line(&scan, |i, edits| {
        let original = &scan.lines[i];
        let mut line = Vec::with_capacity(original.len());
        let mut cursor = 0;
        for edit in edits {
            line.extend_from_slice(&original[cursor..edit.start]);
            line.push(edit.replacement);
            cursor = edit.end;
        }
        line.extend_from_slice(&original[cursor..]);
        replacements.push((i, line));
    });
    if replacements.is_empty() {
        return text;
    }
    for (i, line) in replacements {
        scan.lines[i] = line;
    }
    jsstr::join_lines(&scan.lines)
}
