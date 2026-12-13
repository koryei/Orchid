#!/usr/bin/env bash
# Starts the Orchid watchdog (and with it the whole stack) if it is not running.
# Called every minute and once at boot from cron.
set -euo pipefail
export PATH="$HOME/.local/bin:$HOME/.bun/bin:$HOME/.nvm/versions/node/v26.12.1/bin:/usr/local/bin:/usr/bin:/bin"
cd "$HOME/Orchid"
# Look for the watchdog's own python process. Matching the bare script name is not enough: the tmux
# server that hosts it was started with the same words on its command line, so a dead watchdog
# looked alive for ever.
if pgrep -f "^python3 -u [^ ]*scripts/watchdog\.py" >/dev/null 2>&1; then
  exit 0
fi
if ! tmux has-session -t orchid 2>/dev/null; then
  tmux new-session -d -s orchid -n watchdog -c "$HOME/Orchid" \
    "bash -c 'python3 -u $HOME/Orchid/scripts/watchdog.py --dir $HOME/Orchid 2>&1 | tee -a $HOME/Orchid/.atrui/watchdog.log'"
else
  tmux new-window -d -t orchid -n watchdog -c "$HOME/Orchid" \
    "bash -c 'python3 -u $HOME/Orchid/scripts/watchdog.py --dir $HOME/Orchid 2>&1 | tee -a $HOME/Orchid/.atrui/watchdog.log'"
fi
