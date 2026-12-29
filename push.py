"""Checks the project, commits the changes and pushes the current branch.

Usage:
    python push.py "fix: short description of the change"
    python push.py "fix: ..." --yes      # do not ask before the commit and the push

New files are never added silently: the script lists them and stops, so that private
notes cannot get into the repository by accident. Add them yourself with `git add`.
"""

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def run(*command: str) -> None:
    """Runs a command with visible output and stops the script when it fails."""
    print(f"\n> {' '.join(command)}", flush=True)
    executable = shutil.which(command[0]) or command[0]
    result = subprocess.run([executable, *command[1:]], cwd=ROOT)
    if result.returncode != 0:
        sys.exit(result.returncode)


def read(*command: str) -> str:
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        sys.exit(result.stderr.strip() or f"{' '.join(command)} failed")
    return result.stdout.rstrip()


def main() -> None:
    parser = argparse.ArgumentParser(description="Check, commit and push the project")
    parser.add_argument("message", help="commit message")
    parser.add_argument("--yes", action="store_true", help="do not ask for confirmation")
    args = parser.parse_args()

    untracked = read("git", "ls-files", "--others", "--exclude-standard")
    if untracked:
        sys.exit(f"New files are not in git yet. Add or ignore them first:\n{untracked}")

    run("npm", "run", "check")

    status = read("git", "status", "--short")
    if not status:
        sys.exit("Nothing to commit.")
    branch = read("git", "branch", "--show-current")
    print(f"\nBranch: {branch}\nMessage: {args.message}\n{status}")
    if not args.yes and input("\nCommit and push? [y/N] ").strip().lower() not in ("y", "yes"):
        sys.exit("Cancelled.")

    run("git", "commit", "--all", "--message", args.message)
    run("git", "push", "origin", branch)


if __name__ == "__main__":
    main()
