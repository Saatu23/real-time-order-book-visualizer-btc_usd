import { render, screen, act } from '@testing-library/react'
import OrderBook from '../components/OrderBook'

interface DepthEvent {
  type: 'snapshot' | 'delta';
  data?: {
    b?: [string, string][];
    a?: [string, string][];
  };
  bids?: [number, number][];
  asks?: [number, number][];
}

type DepthCallback = (event: DepthEvent) => void;
type SubscribeDepth = (callback: DepthCallback) => () => void;

describe('OrderBook', () => {
  const mockProps = {
    initialBids: new Map([[100, 1], [99, 2], [98, 3]]),
    initialAsks: new Map([[101, 1], [102, 2], [103, 3]]),
    subscribeDepth: jest.fn(() => () => {}),
  }

  it('renders order book with initial data', () => {
    render(<OrderBook {...mockProps} />)
    
    // Check header elements
    expect(screen.getByText('BIDS')).toBeInTheDocument()
    expect(screen.getByText('ASKS')).toBeInTheDocument()
    expect(screen.getByText(/Spread:/)).toBeInTheDocument()

    // Check column headers
    const priceHeaders = screen.getAllByText('Price')
    expect(priceHeaders).toHaveLength(2) // One for bids, one for asks
    const amountHeaders = screen.getAllByText('Amount')
    expect(amountHeaders).toHaveLength(2)
    const totalHeaders = screen.getAllByText('Total')
    expect(totalHeaders).toHaveLength(2)
  })

  it('subscribes to depth updates on mount', () => {
    render(<OrderBook {...mockProps} />)
    expect(mockProps.subscribeDepth).toHaveBeenCalled()
  })

  it('updates order book on depth delta', async () => {
    let callback: DepthCallback | undefined;
    
    const mockSubscribeDepth: SubscribeDepth = (cb) => {
      callback = cb;
      return () => {};
    };

    const props = {
      ...mockProps,
      subscribeDepth: mockSubscribeDepth,
    };

    render(<OrderBook {...props} />)

    // Simulate depth update
    await act(async () => {
      if (callback) {
        const event: DepthEvent = {
          type: 'delta',
          data: {
            b: [['97', '4']], // New bid
            a: [['104', '4']], // New ask
          }
        };
        callback(event);
      }
    });

    // Check for updated values
    const prices = screen.getAllByText(/97|104/)
    expect(prices).toHaveLength(2) // One for bids, one for asks
  })

  it('handles empty initial data', () => {
    render(
      <OrderBook
        initialBids={new Map()}
        initialAsks={new Map()}
        subscribeDepth={jest.fn(() => () => {})}
      />
    )

    // Basic structure should still render
    expect(screen.getByText('BIDS')).toBeInTheDocument()
    expect(screen.getByText('ASKS')).toBeInTheDocument()
    expect(screen.getByText(/Spread:/)).toBeInTheDocument()
  })

  it('renders depth bars with correct relative widths', () => {
    const { container } = render(<OrderBook {...mockProps} />)

    // For initial bids: prices 100 (cum=1), 99 (cum=3), 98 (cum=6) -> max=6
    // Expected percents: 100 => 16.666..., 99 => 50, 98 => 100
    const findBarForPrice = (priceText: string) => {
      const priceEl = Array.from(container.querySelectorAll('.cell.price')).find(
        (el) => el.textContent === priceText
      ) as HTMLElement | undefined
      if (!priceEl) return null
      const row = priceEl.closest('.row') as HTMLElement | null
      if (!row) return null
      return row.querySelector('.depth-bar') as HTMLElement | null
    }

    const bar100 = findBarForPrice('100')
    const bar99 = findBarForPrice('99')
    const bar98 = findBarForPrice('98')

    expect(bar100).toBeTruthy()
    expect(bar99).toBeTruthy()
    expect(bar98).toBeTruthy()

    const parsePercent = (s: string) => parseFloat(s.replace('%', ''))

    // Allow small floating rounding differences
    expect(parsePercent((bar100 as HTMLElement).style.width || '0')).toBeCloseTo((1 / 6) * 100, 1)
    expect(parsePercent((bar99 as HTMLElement).style.width || '0')).toBeCloseTo((3 / 6) * 100, 1)
    expect(parsePercent((bar98 as HTMLElement).style.width || '0')).toBeCloseTo((6 / 6) * 100, 1)
  })
})