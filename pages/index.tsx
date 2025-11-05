import React from 'react'
import OrderBook from '../components/OrderBook'
import Trades from '../components/Trades'
import { useBinanceSocket } from '../hooks/useBinanceSocket'
import { BREAKPOINTS } from '../constants/ui'

export default function Home() {
  const { bids, asks, trades, connected, subscribeDepth } = useBinanceSocket('BTCUSDT')

  return (
    <div className="page">
      <h1>Real-time Order Book — BTC/USDT</h1>
      <div className="meta">Status: {connected ? 'connected' : 'disconnected'}</div>
      <div className="grid">
        <OrderBook initialBids={bids} initialAsks={asks} subscribeDepth={subscribeDepth} />
        <Trades trades={trades} />
      </div>
      <style jsx>{`
        .page { padding:18px; background:#050505; min-height:100vh; color:#e6eef7 }
        h1 { margin:0 0 8px 0 }
        .grid { display:grid; grid-template-columns: 2fr 1fr; gap:16px; margin-top:12px }
        @media (max-width: ${BREAKPOINTS.md}px) {
          .grid { grid-template-columns: 1fr; }
        }
        .meta { opacity:0.8 }
      `}</style>
    </div>
  )
}
