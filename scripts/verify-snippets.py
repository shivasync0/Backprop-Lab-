#!/usr/bin/env python3
"""
Extracts every Python fenced code block from MDX files in content/formulas,
executes each block in an isolated subprocess with a 10-second timeout,
and exits non-zero if any block raises, fails an assertion, or times out,
reporting the exact source file and 1-based MDX line number of every failure.
"""

from __future__ import annotations

import argparse
import dataclasses
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import textwrap

DEFAULT_CONTENT_DIR = Path("content/formulas")
DEFAULT_TIMEOUT_SECONDS = 10.0

FENCE_OPEN_RE = re.compile(r"^([ \t]*)(`{3,}|~{3,})\s*([^\r\n]*)$")
PYTHON_INFO_TOKENS = {"python", "py", "python3"}


@dataclasses.dataclass(frozen=True)
class ExtractedSnippet:
    file_path: Path
    fence_line: int
    code_start_line: int
    code_end_line: int
    code: str


@dataclasses.dataclass(frozen=True)
class SnippetFailure:
    file_path: Path
    line_number: int
    block_start_line: int
    reason: str
    details: str


def is_python_info_string(info: str) -> bool:
    stripped = info.strip()
    if not stripped:
        return False
    lang_token = re.split(r"[\s,{]+", stripped, maxsplit=1)[0].lower()
    return lang_token in PYTHON_INFO_TOKENS


def extract_python_snippets(file_path: Path) -> tuple[list[ExtractedSnippet], list[SnippetFailure]]:
    """Extracts Python fenced code blocks along with exact 1-based MDX line numbers."""
    raw_text = file_path.read_text(encoding="utf-8")
    lines = raw_text.splitlines()
    snippets: list[ExtractedSnippet] = []
    errors: list[SnippetFailure] = []

    idx = 0
    total = len(lines)

    # Skip YAML frontmatter block (`--- ... ---`) at the very top of the file.
    if total > 0 and lines[0].strip() == "---":
        idx = 1
        while idx < total and lines[idx].strip() != "---":
            idx += 1
        if idx < total and lines[idx].strip() == "---":
            idx += 1

    in_fence = False
    fence_char = ""
    fence_len = 0
    is_python_block = False
    block_fence_line = 0
    block_code_lines: list[str] = []

    while idx < total:
        line = lines[idx]
        line_no = idx + 1

        if not in_fence:
            match = FENCE_OPEN_RE.match(line)
            if match:
                fence_marker = match.group(2)
                info = match.group(3)
                in_fence = True
                fence_char = fence_marker[0]
                fence_len = len(fence_marker)
                is_python_block = is_python_info_string(info)
                block_fence_line = line_no
                block_code_lines = []
        else:
            stripped = line.lstrip()
            is_closing = (
                stripped.startswith(fence_char * fence_len)
                and set(stripped.strip()) == {fence_char}
            )
            if is_closing:
                if is_python_block:
                    code_start = block_fence_line + 1
                    code_end = max(code_start, line_no - 1)
                    raw_code = "\n".join(block_code_lines)
                    dedented = textwrap.dedent(raw_code).rstrip("\r\n")
                    snippets.append(
                        ExtractedSnippet(
                            file_path=file_path,
                            fence_line=block_fence_line,
                            code_start_line=code_start,
                            code_end_line=code_end,
                            code=dedented,
                        )
                    )
                in_fence = False
                is_python_block = False
                block_code_lines = []
            elif is_python_block:
                block_code_lines.append(line)

        idx += 1

    if in_fence and is_python_block:
        errors.append(
            SnippetFailure(
                file_path=file_path,
                line_number=block_fence_line,
                block_start_line=block_fence_line,
                reason="Unclosed Python code fence",
                details=f"Opening Python fence at {file_path}:{block_fence_line} was never closed.",
            )
        )

    return snippets, errors


def parse_failing_line_from_stderr(
    stderr: str,
    script_path: Path,
    snippet: ExtractedSnippet,
) -> int:
    """
    Finds the most specific failing 1-based line number reported for the padded script
    and clamps it cleanly into `[snippet.code_start_line, snippet.code_end_line]`.
    """
    resolved_target = str(script_path.resolve()).lower()
    raw_target = str(script_path).lower()
    filename_only = script_path.name.lower()

    matched_lines: list[int] = []
    frame_re = re.compile(r'File "([^"]+)", line (\d+)')
    for match in frame_re.finditer(stderr):
        frame_file = match.group(1).lower()
        line_num = int(match.group(2))
        if (
            frame_file == raw_target
            or frame_file == resolved_target
            or Path(frame_file).name.lower() == filename_only
        ):
            matched_lines.append(line_num)

    if matched_lines:
        # Use the last stack frame inside the snippet (where assert / raise / error occurred).
        candidate = matched_lines[-1]
        if candidate < snippet.code_start_line:
            return snippet.code_start_line
        if candidate > snippet.code_end_line:
            return snippet.code_end_line
        return candidate

    return snippet.fence_line


def extract_error_headline(stderr: str, returncode: int) -> str:
    non_empty = [line.strip() for line in stderr.splitlines() if line.strip()]
    if non_empty:
        return non_empty[-1]
    return f"Process exited with non-zero status {returncode}"


def run_snippet(
    snippet: ExtractedSnippet,
    timeout_seconds: float,
    display_root: Path,
) -> SnippetFailure | None:
    """Executes one extracted snippet inside a subprocess with exact MDX line padding."""
    display_path = snippet.file_path
    try:
        display_path = snippet.file_path.resolve().relative_to(display_root.resolve())
    except ValueError:
        pass

    # Pad with (code_start_line - 1) leading newlines so Python parser and runtime tracebacks
    # report the exact 1-based line number in the source `.mdx` file automatically.
    padded_source = ("\n" * max(0, snippet.code_start_line - 1)) + snippet.code + "\n"

    env = os.environ.copy()
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"
    env["PYTHONUTF8"] = "1"

    temp_file_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            suffix=".py",
            prefix="verify_snippet_",
            delete=False,
        ) as tmp:
            tmp.write(padded_source)
            temp_file_path = Path(tmp.name)

        completed = subprocess.run(
            [sys.executable, str(temp_file_path)],
            timeout=timeout_seconds,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            env=env,
            check=False,
        )

        if completed.returncode == 0:
            return None

        stderr_text = completed.stderr or completed.stdout or ""
        failing_line = parse_failing_line_from_stderr(stderr_text, temp_file_path, snippet)
        normalized_details = stderr_text.replace(
            str(temp_file_path), str(display_path)
        ).replace(str(temp_file_path.resolve()), str(display_path))
        headline = extract_error_headline(stderr_text, completed.returncode)

        return SnippetFailure(
            file_path=display_path,
            line_number=failing_line,
            block_start_line=snippet.fence_line,
            reason=headline,
            details=normalized_details.strip(),
        )
    except subprocess.TimeoutExpired:
        return SnippetFailure(
            file_path=display_path,
            line_number=snippet.fence_line,
            block_start_line=snippet.fence_line,
            reason=f"Execution timed out after {timeout_seconds:g}s",
            details=(
                f"Python block at {display_path}:{snippet.fence_line}-{snippet.code_end_line} "
                f"exceeded {timeout_seconds:g}s timeout."
            ),
        )
    finally:
        if temp_file_path is not None and temp_file_path.exists():
            try:
                temp_file_path.unlink()
            except OSError:
                pass


def verify_directory(
    content_dir: Path,
    timeout_seconds: float,
    display_root: Path,
) -> tuple[int, int, list[SnippetFailure]]:
    if not content_dir.exists():
        raise FileNotFoundError(f"Content directory not found: {content_dir}")

    mdx_files = sorted(content_dir.rglob("*.mdx"))
    all_snippets: list[ExtractedSnippet] = []
    failures: list[SnippetFailure] = []

    for mdx_file in mdx_files:
        snippets, parse_errors = extract_python_snippets(mdx_file)
        all_snippets.extend(snippets)
        for err in parse_errors:
            try:
                rel = err.file_path.resolve().relative_to(display_root.resolve())
            except ValueError:
                rel = err.file_path
            failures.append(dataclasses.replace(err, file_path=rel))

    for snippet in all_snippets:
        failure = run_snippet(snippet, timeout_seconds, display_root)
        if failure is not None:
            failures.append(failure)

    return len(mdx_files), len(all_snippets), failures


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Verify Python snippets inside content/formulas MDX files."
    )
    parser.add_argument(
        "--content-dir",
        type=Path,
        default=DEFAULT_CONTENT_DIR,
        help="Directory containing formula MDX files (default: content/formulas)",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=DEFAULT_TIMEOUT_SECONDS,
        help="Per-snippet subprocess timeout in seconds (default: 10)",
    )
    args = parser.parse_args(argv)

    display_root = Path.cwd()
    try:
        file_count, snippet_count, failures = verify_directory(
            args.content_dir,
            args.timeout,
            display_root,
        )
    except FileNotFoundError as exc:
        print(f"verify-snippets: ERROR: {exc}", file=sys.stderr)
        return 1

    if failures:
        print(
            f"verify-snippets: FAILED ({len(failures)} failure(s) across {snippet_count} snippet(s) in {file_count} file(s))",
            file=sys.stderr,
        )
        for failure in failures:
            loc = f"{failure.file_path.as_posix()}:{failure.line_number}"
            print(
                f"  FAIL {loc} (block at line {failure.block_start_line}): {failure.reason}",
                file=sys.stderr,
            )
            if failure.details:
                indented = textwrap.indent(failure.details, "    ")
                print(indented, file=sys.stderr)
        return 1

    print(
        f"verify-snippets: OK ({snippet_count} Python snippet(s) verified across {file_count} file(s))"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
