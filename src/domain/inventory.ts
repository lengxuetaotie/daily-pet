import type { AppEvent, LocalDate } from './types'

export type InventoryBatchSource = 'grant' | 'purchase'

/** 一个入库批次；同一批次剩余份数随喂养递减 */
export interface InventoryBatch {
  /** 来源事件 id，便于回溯 */
  eventId: string
  foodId: string
  source: InventoryBatchSource
  date: LocalDate
  quantity: number
  remaining: number
}

export interface InventoryState {
  /** 按入库顺序排列，天然就是先进先出队列 */
  batches: InventoryBatch[]
  /** 各食物剩余份数 */
  quantities: Record<string, number>
  /** 库存总份数 */
  total: number
  /** 下次自动喂养会吃掉的最老一批食物；无库存时为 null */
  oldestFoodId: string | null
}

/**
 * 事件日志 → 库存投影。
 * 入库（赠送/购买）追加批次，喂养扣减对应食物的最老批次，因此重放结果与操作顺序一致。
 *
 * createdAt 只精确到秒，同一秒内的入库与喂养可能同时间戳；这里统一按
 * 「时间 → 先入库后喂养 → id」排序，保证内存顺序与重开应用后的读取顺序得到同一结果。
 */
export function projectInventory(events: readonly AppEvent[]): InventoryState {
  const batches: InventoryBatch[] = []

  for (const event of orderForInventory(events)) {
    switch (event.kind) {
      case 'foodGrant':
      case 'foodPurchase':
        batches.push({
          eventId: event.id,
          foodId: event.foodId,
          source: event.kind === 'foodGrant' ? 'grant' : 'purchase',
          date: event.date,
          quantity: event.quantity,
          remaining: event.quantity,
        })
        break
      case 'feed':
        consumeOldest(batches, event.foodId)
        break
    }
  }

  const quantities: Record<string, number> = {}
  let total = 0
  let oldestFoodId: string | null = null

  for (const batch of batches) {
    if (batch.remaining <= 0) continue
    if (oldestFoodId === null) oldestFoodId = batch.foodId
    quantities[batch.foodId] = (quantities[batch.foodId] ?? 0) + batch.remaining
    total += batch.remaining
  }

  return { batches, quantities, total, oldestFoodId }
}

function orderForInventory(events: readonly AppEvent[]): AppEvent[] {
  const priority = (event: AppEvent) => (event.kind === 'feed' ? 1 : 0)
  return [...events].sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) ||
      priority(a) - priority(b) ||
      a.id.localeCompare(b.id),
  )
}

/**
 * 先进先出扣减：
 * 优先扣同食物的最老批次；若历史数据缺失 foodId 或该食物已无库存，则退回扣最老批次。
 */
function consumeOldest(batches: InventoryBatch[], foodId: string | undefined): void {
  let index = foodId
    ? batches.findIndex((batch) => batch.remaining > 0 && batch.foodId === foodId)
    : -1
  if (index === -1) index = batches.findIndex((batch) => batch.remaining > 0)
  if (index === -1) return

  const batch = batches[index]
  if (batch) batch.remaining -= 1
}
