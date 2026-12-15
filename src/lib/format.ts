export function yen(n: number): string {
  return n.toLocaleString('ja-JP')
}

/** 入力欄の文字列 → 数値（全角数字・カンマ・空白を許す）。空や不正なら null */
export function parseAmount(s: string): number | null {
  const half = s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s円]/g, '')
  if (!/^\d+$/.test(half)) return null
  return Number(half)
}

/** 入力中の表示用：数字だけ取り出して3桁カンマ */
export function formatAmountInput(s: string): string {
  const n = parseAmount(s)
  return n === null ? s.replace(/[^\d０-９]/g, '') : yen(n)
}
