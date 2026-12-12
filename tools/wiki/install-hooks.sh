#!/bin/sh
# Pasang hook git untuk sinkronisasi wiki.
set -eu
cd "$(git rev-parse --show-toplevel)"
chmod +x .githooks/post-commit
git config core.hooksPath .githooks
echo "Hook wiki aktif: .githooks/post-commit"
echo "Setiap commit akan memperbarui vault/wiki/inbox.md bila ada perubahan kode."
echo "Matikan dengan: git config --unset core.hooksPath"
