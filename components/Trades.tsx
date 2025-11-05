import React, { useEffect, useState, useRef } from 'react'
import { Trade } from '../hooks/useBinanceSocket'
import { BREAKPOINTS, SIZES } from '../constants/ui'

type Props = { trades: Trade[] }

export default function Trades({ trades }: Props) {
  const [latestId, setLatestId] = useState<number | null>(null)
  const [flashDirection, setFlashDirection] = useState<'buy' | 'sell' | null>(null)
  const timeoutRef = useRef<number | null>(null)

  useEffect(() => {
    // Flash new trades at the top of the list
    if (trades.length && trades[0].id !== latestId) {
      // Get the direction of the latest trade
      const direction = trades[0].isBuy ? 'buy' : 'sell'

      // Clear any existing timeout
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current)
      }

      // Set the new flash state
      setLatestId(trades[0].id)
      setFlashDirection(direction)

      // Clear flash after animation
      timeoutRef.current = window.setTimeout(() => {
        setLatestId(null)
        setFlashDirection(null)
        timeoutRef.current = null
      }, 700) as unknown as number
    }

    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current)
      }
    }
  }, [trades])

  if (!trades.length) {
    return (
      <div className="trades" aria-live="polite">
        <div className="head">Recent Trades</div>
        <div className="empty">Waiting for trades...</div>
        <style jsx>{`
          .trades { background:#070707; color:#fff; padding:8px; border-radius:6px; min-height:200px }
          .head { font-weight:700; padding-bottom:8px }
          .empty { padding:12px 4px; opacity:0.6; text-align:center }
        `}</style>
      </div>
    )
  }

  return (
    <div className="trades">
      <div className="head">Recent Trades</div>
      <div className="list" role="list" aria-label="Recent trades">
        {trades.map((t) => (
          <div
            key={t.id}
            role="listitem"
            className={`trade ${t.isBuy ? 'buy' : 'sell'} ${
              latestId === t.id ? `flash flash-${flashDirection}` : ''
            }`}
            tabIndex={0}
          >
            <div className="price">{t.price.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2
            })}</div>
            <div className="qty">{t.quantity.toLocaleString(undefined, {
              minimumFractionDigits: 4,
              maximumFractionDigits: 8
            })}</div>
            <div className="time">{new Date(t.time).toLocaleTimeString()}</div>
          </div>
        ))}
      </div>
      <style jsx>{`
        .trades {
          background:#070707;
          color:#fff;
          padding:8px;
          border-radius:6px;
          min-height:200px;
          overflow:hidden
        }
        .head {
          font-weight:700;
          padding-bottom:8px;
          border-bottom:1px solid rgba(255,255,255,0.06)
        }
        .list {
          overflow-y:auto;
          -webkit-overflow-scrolling: touch;
          max-height:600px;
          scrollbar-width:thin;
          scrollbar-color:rgba(255,255,255,0.2) transparent
        }
        .trade {
          display:grid;
          grid-template-columns:1.5fr 1fr 0.8fr;
          gap:12px;
          padding:6px 4px;
          align-items:center;
          font-family:monospace;
          font-size:${SIZES.tradeRowFont};
          border-bottom:1px solid rgba(255,255,255,0.03);
          transition: background-color 180ms ease, color 180ms ease, transform 120ms ease;
          min-height:34px;
        }
        .trade:last-child { border-bottom:none }
        .trade.buy .price { color:#6ef57a }
        .trade.sell .price { color:#ff7b8a }
  .flash { animation:flash-fade 700ms ease-out }
  .flash-buy { background:rgba(110,245,122,0.14) }
  .flash-sell { background:rgba(255,75,110,0.14) }
        @keyframes flash-fade {
          0% { background-color:rgba(255,255,255,0.12) }
          100% { background-color:transparent }
        }
        .qty { opacity:0.9 }
  .time { opacity:0.7; text-align:right }

  /* Focus state for keyboard navigation */
  .trade:focus { outline:2px solid rgba(255,255,255,0.06); border-radius:4px }

        /* Custom scrollbar styling */
        .list::-webkit-scrollbar {
          width:4px;
          height:4px
        }
        .list::-webkit-scrollbar-track {
          background:transparent
        }
        .list::-webkit-scrollbar-thumb {
          background:rgba(255,255,255,0.2);
          border-radius:2px
        }
        .list::-webkit-scrollbar-thumb:hover {
          background:rgba(255,255,255,0.3)
        }
        /* Responsive tweaks for small screens */
        @media (max-width: ${BREAKPOINTS.sm}px) {
          .trade { grid-template-columns: 1fr 0.8fr 0.8fr; font-size:${SIZES.tradeRowFontSmall} }
          .list { max-height:320px }
          .time { display:block; text-align:right; font-size:11px }
        }
      `}</style>
    </div>
  )
}
