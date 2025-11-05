import React, { useEffect, useMemo, useState } from 'react'

type BookMap = Map<number, number>

type Props = {
  initialBids: BookMap
  initialAsks: BookMap
  subscribeDepth: (cb: (ev: any) => void) => () => void
}

function format(n: number) {
  return n.toLocaleString(undefined, { maximumFractionDigits: 8 })
}

export default function OrderBook({ initialBids, initialAsks, subscribeDepth }: Props) {
  const [bids, setBids] = useState<BookMap>(new Map())
  const [asks, setAsks] = useState<BookMap>(new Map())

  // Initialize from snapshot when available
  useEffect(() => {
    if (initialBids && initialBids.size && bids.size === 0) {
      setBids(new Map(initialBids))
    }
    if (initialAsks && initialAsks.size && asks.size === 0) {
      setAsks(new Map(initialAsks))
    }
  }, [initialBids, initialAsks])

  // Subscribe to depth deltas and snapshot events
  useEffect(() => {
    if (!subscribeDepth) return
    const unsub = subscribeDepth((ev: any) => {
      if (!ev) return
      if (ev.type === 'snapshot') {
        setBids(new Map(ev.bids))
        setAsks(new Map(ev.asks))
        return
      }

      if (ev.type === 'delta' && ev.data) {
        const data = ev.data
        if (data.b && Array.isArray(data.b)) {
          setBids((prev) => {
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
          setAsks((prev) => {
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
      }
    })

    return () => unsub()
  }, [subscribeDepth])

  // derive sorted arrays and cumulative totals
  const { bidsWithCum, asksWithCum, spread } = useMemo(() => {
    const bidArray = Array.from(bids.entries()).sort((a, b) => b[0] - a[0])
    const askArray = Array.from(asks.entries()).sort((a, b) => a[0] - b[0])

    let cum = 0
    const bidsWithCum = bidArray.map(([price, qty]) => {
      cum += qty
      return { price, qty, cum }
    })

    cum = 0
    const asksWithCum = askArray.map(([price, qty]) => {
      cum += qty
      return { price, qty, cum }
    })

    const topBid = bidArray.length ? bidArray[0][0] : 0
    const topAsk = askArray.length ? askArray[0][0] : 0
    const spread = topAsk - topBid

    return { bidsWithCum, asksWithCum, spread }
  }, [bids, asks])

  const maxBidTotal = bidsWithCum.reduce((m, r) => Math.max(m, r.cum), 0) || 1
  const maxAskTotal = asksWithCum.reduce((m, r) => Math.max(m, r.cum), 0) || 1

  return (
    <div className="orderbook">
      <div className="header">
        <div>BIDS</div>
        <div>Spread: {format(spread)}</div>
        <div>ASKS</div>
      </div>

      <div className="lists">
        <div className="side bids">
          <div className="row head">
            <div>Price</div>
            <div>Amount</div>
            <div>Total</div>
          </div>
          {bidsWithCum.slice(0, 25).map((r) => (
            <div key={r.price} className="row">
              <div className="cell price">{format(r.price)}</div>
              <div className="cell amt">{format(r.qty)}</div>
              <div className="cell total">{format(r.cum)}</div>
              <div
                className="depth-bar bid-bar"
                style={{ width: `${(r.cum / maxBidTotal) * 100}%` }}
              />
            </div>
          ))}
        </div>

        <div className="side asks">
          <div className="row head">
            <div>Price</div>
            <div>Amount</div>
            <div>Total</div>
          </div>
          {asksWithCum.slice(0, 25).map((r) => (
            <div key={r.price} className="row">
              <div className="cell price">{format(r.price)}</div>
              <div className="cell amt">{format(r.qty)}</div>
              <div className="cell total">{format(r.cum)}</div>
              <div
                className="depth-bar ask-bar"
                style={{ width: `${(r.cum / maxAskTotal) * 100}%` }}
              />
            </div>
          ))}
        </div>
      </div>

      <style jsx>{`
        .orderbook { font-family: Inter, Arial, sans-serif }
        .header { display:flex; justify-content:space-between; padding:8px 12px }
        .lists { display:flex; gap:12px }
        .side { flex:1; position:relative; background:#0b0b0b; color:#fff; padding:8px; border-radius:6px }
        .row { display:grid; grid-template-columns:1fr 1fr 1fr; padding:4px 0; position:relative; overflow:hidden }
        .row.head { font-weight:700; opacity:0.9; border-bottom:1px solid rgba(255,255,255,0.06); padding-bottom:8px }
        .cell { z-index:2 }
        .depth-bar { position:absolute; left:0; top:0; bottom:0; opacity:0.12; z-index:1 }
        .bid-bar { background: #0bff7b }
        .ask-bar { background: #ff4b6e; left:auto; right:0 }
      `}</style>
    </div>
  )
}
