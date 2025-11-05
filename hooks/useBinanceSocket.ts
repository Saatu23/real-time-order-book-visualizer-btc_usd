import { useEffect, useRef, useState } from 'react'

export type Trade = {
  id: number
  price: number
  quantity: number
  time: number
  isBuy: boolean  // true if market buy (buyer is taker), false if market sell
  isMaker: boolean // original m field from Binance, true if maker
}

type BookMap = Map<number, number>

// Track which trades we've already seen to avoid duplicates on reconnect
const seenTrades = new Set<number>()
const MAX_SEEN_TRADES = 1000 // prevent unbounded growth

export function useBinanceSocket(symbol = 'BTCUSDT') {
  const [bids, setBids] = useState<BookMap>(new Map())
  const [asks, setAsks] = useState<BookMap>(new Map())
  const [trades, setTrades] = useState<Trade[]>([])
  const [connected, setConnected] = useState(false)

  const lastUpdateIdRef = useRef<number | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<number | null>(null)
  const backoffRef = useRef(1)

  // Buffers for events that arrive before the REST snapshot is applied
  const depthBufferRef = useRef<any[]>([])
  const tradeBufferRef = useRef<Trade[]>([])

  // depth/trade subscribers
  const depthListenersRef = useRef<Array<(ev: any) => void>>([])

  function subscribeDepth(cb: (ev: any) => void) {
    depthListenersRef.current.push(cb)
    return () => {
      const idx = depthListenersRef.current.indexOf(cb)
      if (idx !== -1) depthListenersRef.current.splice(idx, 1)
    }
  }

  useEffect(() => {
    let mounted = true

    const lowercase = symbol.toLowerCase()

    // Fetch initial snapshot
    async function fetchSnapshot() {
      try {
        const resp = await fetch(
          `https://api.binance.com/api/v3/depth?symbol=${symbol}&limit=1000`
        )
        const json = await resp.json()
        if (!mounted) return

        const bidsMap: BookMap = new Map()
        const asksMap: BookMap = new Map()

        json.bids.forEach((b: [string, string]) => {
          bidsMap.set(parseFloat(b[0]), parseFloat(b[1]))
        })
        json.asks.forEach((a: [string, string]) => {
          asksMap.set(parseFloat(a[0]), parseFloat(a[1]))
        })

        lastUpdateIdRef.current = json.lastUpdateId
        setBids(bidsMap)
        setAsks(asksMap)

        // notify listeners about snapshot
        const snapshotEvent = { type: 'snapshot', bids: bidsMap, asks: asksMap, lastUpdateId: json.lastUpdateId }
        depthListenersRef.current.forEach(function (cb) {
          try { cb(snapshotEvent) } catch {}
        })

        // After snapshot, try to apply buffered depth updates (in arrival order)
        if (depthBufferRef.current.length) {
          processBufferedDepths()
        }

        // Apply any buffered trades
        if (tradeBufferRef.current.length) {
          setTrades((prev: Trade[]) => [...tradeBufferRef.current, ...prev].slice(0, 50))
          tradeBufferRef.current = []
        }
      } catch (err) {
        // ignore; caller may retry
      }
    }

    function processBufferedDepths() {
      const last = lastUpdateIdRef.current
      if (last === null) return

      const buffer = depthBufferRef.current

      // Find first index that satisfies U <= last+1 <= u
      let startIdx = -1
      for (let i = 0; i < buffer.length; i++) {
        const d = buffer[i]
        const U = d.U as number
        const u = d.u as number
        if (U <= last + 1 && u >= last + 1) {
          startIdx = i
          break
        }
      }

      if (startIdx === -1) {
        // Sequence mismatch — need to resync: clear buffer and re-fetch snapshot
        depthBufferRef.current = []
        // attempt a fresh snapshot
        fetchSnapshot()
        return
      }

      // apply buffered updates from startIdx onward
      for (let i = startIdx; i < buffer.length; i++) {
        const data = buffer[i]
        applyDepthUpdate(data)
      }

      // clear buffer after processing
      depthBufferRef.current = []
    }

    function applyDepthUpdate(data: any) {
      const U = data.U as number
      const u = data.u as number
      const last = lastUpdateIdRef.current
      if (last !== null && u <= last) return

      if (data.b && Array.isArray(data.b)) {
        setBids((prev: BookMap) => {
          const next = new Map(prev)
          data.b.forEach((entry: [string, string]) => {
            const price = parseFloat(entry[0])
            const qty = parseFloat(entry[1])
            if (qty === 0) next.delete(price)
            else next.set(price, qty)
          })
          return next
        })
      }

      if (data.a && Array.isArray(data.a)) {
        setAsks((prev: BookMap) => {
          const next = new Map(prev)
          data.a.forEach((entry: [string, string]) => {
            const price = parseFloat(entry[0])
            const qty = parseFloat(entry[1])
            if (qty === 0) next.delete(price)
            else next.set(price, qty)
          })
          return next
        })
      }

      lastUpdateIdRef.current = u

      // notify listeners about this delta (so components can aggregate locally)
      try {
        depthListenersRef.current.forEach(function (cb) { cb({ type: 'delta', data }) })
      } catch {}
    }

    async function connect() {
      setConnected(false)
      // keep buffers
      const url = `wss://stream.binance.com:9443/stream?streams=${lowercase}@depth@100ms/${lowercase}@aggTrade`
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        backoffRef.current = 1
        setConnected(true)
      }

      ws.onmessage = (ev) => {
        try {
          const payload = JSON.parse(ev.data)
          if (payload.stream && payload.data) {
            const data = payload.data

            if (data.e === 'depthUpdate') {
              // if snapshot not yet applied, buffer the depth updates
              if (lastUpdateIdRef.current === null) {
                depthBufferRef.current.push(data)
                return
              }
              applyDepthUpdate(data)
            }

            if (data.e === 'aggTrade') {
              // skip if we've seen this trade already (can happen on reconnect)
              if (seenTrades.has(data.a)) return

              const trade: Trade = {
                id: data.a,
                price: parseFloat(data.p),
                quantity: parseFloat(data.q),
                time: data.T,
                isBuy: data.m === false, // m=false means buyer is taker => market buy
                isMaker: data.m
              }

              // track that we've seen this trade
              seenTrades.add(data.a)
              if (seenTrades.size > MAX_SEEN_TRADES) {
                // remove oldest entries to prevent unbounded growth
                const toRemove = Array.from(seenTrades).slice(0, 100)
                toRemove.forEach(id => seenTrades.delete(id))
              }

              if (lastUpdateIdRef.current === null) {
                // buffer trades until snapshot is ready
                tradeBufferRef.current.unshift(trade)
                // keep only a reasonable buffer
                if (tradeBufferRef.current.length > 200) tradeBufferRef.current.pop()
              } else {
                setTrades((prev: Trade[]) => {
                  const trades = [trade, ...prev].slice(0, 50)
                  // ensure sorted by time descending (most recent first)
                  trades.sort((a, b) => b.time - a.time)
                  return trades
                })
              }
            }
          }
        } catch (err) {
          // ignore parse errors
        }
      }

      ws.onclose = () => {
        setConnected(false)
        // clear sequence to force re-fetch of snapshot
        lastUpdateIdRef.current = null
        // reconnect with backoff
        const next = Math.min(60, Math.max(1, backoffRef.current * 2))
        backoffRef.current = next
        reconnectTimer.current = window.setTimeout(() => connect(), next * 1000)
        // attempt to refresh snapshot as well
        fetchSnapshot()
      }

      ws.onerror = () => {
        try {
          ws.close()
        } catch {}
      }
    }

    // start socket and snapshot in parallel; buffered events are safe
    connect()
    fetchSnapshot().catch(() => {})

    return () => {
      mounted = false
      try {
        if (wsRef.current) wsRef.current.close()
      } catch {}
      if (reconnectTimer.current) window.clearTimeout(reconnectTimer.current)
    }
  }, [symbol])

  return { bids, asks, trades, connected, subscribeDepth }
}
