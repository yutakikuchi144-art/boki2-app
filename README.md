# 簿記2級ドリル（自分用）

日商簿記2級（2026年度まで適用の出題区分表）の学習アプリ。仕様は [CLAUDE.md](CLAUDE.md)。

## よく使うコマンド（PowerShell）

```powershell
npm run dev      # 開発用サーバー（http://localhost:5173）
npm test         # ユニットテスト
npm run build    # 本番用ビルド（dist フォルダ）
npm run preview  # ビルド結果の確認（http://localhost:4173/boki2-app/）
```

## 構成

- `src/lib/storage.ts` … 保存処理（localStorage）。将来の自動同期はここだけ差し替える
- `src/lib/review.ts` … 復習スケジュール（翌日 → 3日後 → 7日後 → 14日後）
- `src/lib/grading.ts` … 仕訳の採点（行の順番は問わない）
- `src/lib/depreciation.ts` … 減価償却（200%定率法は保証額チェックつき）
- `src/data/journal/<論点>.ts` … 仕訳問題。金額は出題ごとに変わり、正解も同じ関数で計算
- `src/data/journal/journal.test.ts` … 全問題を300通りの数字で解き、貸借一致・整数・科目名を検査

## メモ

- Windows の Smart App Control が rollup のネイティブ部品をブロックするため、
  `package.json` の `overrides` で WebAssembly 版（`@rollup/wasm-node`）に差し替えている。
- GitHub Pages のURLは `https://<ユーザー名>.github.io/boki2-app/`。リポジトリ名を変えたら `vite.config.ts` の `REPO_BASE` も変える。
