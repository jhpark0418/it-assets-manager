import { Component } from 'react'
import type { ReactNode } from 'react'
import { reportRendererError } from '@renderer/common/logging/renderer-logger'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error): void {
    void reportRendererError('REACT_ERROR_BOUNDARY', error)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div>
          <h1>오류가 발생했습니다.</h1>
          <p>애플리케이션을 다시 시작해 주세요.</p>
        </div>
      )
    }

    return this.props.children
  }
}
