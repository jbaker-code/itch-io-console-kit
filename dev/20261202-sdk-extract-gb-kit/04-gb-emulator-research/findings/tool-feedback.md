# Tool feedback

- The Bash tool refuses commands that use arrays, backticks or nested `$(...)` ("shell too old"), and I lost two calls to it; rewriting as a small node script worked. Not a bug, but the message could say "put it in a node script" directly.
- `timeout` does not exist on this macOS (command not found), so a runaway probe cannot be capped from the shell; I used short, bounded scripts instead.
- A `cd` into a directory created in the same chained command failed once with a deny-rule message about `~/.ssh/**` that had nothing to do with the command. Splitting `mkdir`, `curl`, `tar` and `ls` into separate calls avoided it.
- Edits through the shell with quotes: a JS snippet containing an apostrophe inside a single-quoted `node -e` broke the shell parse; the Edit tool was the fix.
