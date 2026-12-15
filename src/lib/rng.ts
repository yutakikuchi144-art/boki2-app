// 乱数（シード付き）。同じシードなら同じ問題が再現できる。
export interface Rng {
  /** 0以上1未満 */
  next(): number
  /** min以上max以下で step 刻みの整数 */
  int(min: number, max: number, step?: number): number
  pick<T>(arr: readonly T[]): T
  shuffle<T>(arr: readonly T[]): T[]
  bool(): boolean
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0
  const next = () => {
    // mulberry32
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (min: number, max: number, step = 1) => {
    const n = Math.floor((max - min) / step) + 1
    return min + Math.floor(next() * n) * step
  }
  return {
    next,
    int,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const out = [...arr]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[out[i], out[j]] = [out[j], out[i]]
      }
      return out
    },
    bool: () => next() < 0.5,
  }
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}
