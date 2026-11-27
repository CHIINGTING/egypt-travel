import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { subscribeToChanges, type RealtimeClient } from './realtime'

function mockRealtime() {
  let onChange: ((payload: { table: string }) => void) | undefined
  let onStatus: ((status: string) => void) | undefined
  const channel = {
    on: vi.fn((_type: string, filter: unknown, cb: typeof onChange) => {
      onChange = cb
      channel.filter = filter
      return channel
    }),
    subscribe: vi.fn((cb: typeof onStatus) => {
      onStatus = cb
      return channel
    }),
    filter: undefined as unknown,
  }
  const client = {
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(async () => 'ok'),
  }
  return {
    client: client as unknown as RealtimeClient,
    raw: client,
    channel,
    emit: (table: string) => onChange?.({ table }),
    status: (s: string) => onStatus?.(s),
  }
}

describe('subscribeToChanges', () => {
  it('訂閱 public schema 的所有變更，收到事件時 invalidate 該表的 query', () => {
    const qc = new QueryClient()
    const spy = vi.spyOn(qc, 'invalidateQueries')
    const rt = mockRealtime()
    subscribeToChanges(rt.client, qc)

    expect(rt.channel.filter).toEqual({ event: '*', schema: 'public' })
    rt.emit('days')
    expect(spy).toHaveBeenCalledWith({ queryKey: ['db', 'days'] })
    rt.emit('app_settings')
    expect(spy).toHaveBeenCalledWith({ queryKey: ['db', 'app_settings'] })
  })

  it('重新連線（第二次 SUBSCRIBED）時 invalidate 全部', () => {
    const qc = new QueryClient()
    const spy = vi.spyOn(qc, 'invalidateQueries')
    const rt = mockRealtime()
    subscribeToChanges(rt.client, qc)
    rt.status('SUBSCRIBED')
    expect(spy).not.toHaveBeenCalled()
    rt.status('CHANNEL_ERROR')
    rt.status('SUBSCRIBED')
    expect(spy).toHaveBeenCalledWith({ queryKey: ['db'] })
  })

  it('取消訂閱時移除 channel', () => {
    const rt = mockRealtime()
    const unsubscribe = subscribeToChanges(rt.client, new QueryClient())
    unsubscribe()
    expect(rt.raw.removeChannel).toHaveBeenCalledWith(rt.channel)
  })
})
