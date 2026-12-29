'use client';

import React from 'react';

export interface RoomErrorBoundaryProps {
  roomName: string;
  children: React.ReactNode;
}

interface RoomErrorBoundaryState {
  hasError: boolean;
}

export class RoomErrorBoundary extends React.Component<
  RoomErrorBoundaryProps,
  RoomErrorBoundaryState
> {
  constructor(props: RoomErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): RoomErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error(`[RoomErrorBoundary:${this.props.roomName}]`, error.message);
  }

  componentDidUpdate(prevProps: RoomErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.roomName !== this.props.roomName) {
      this.setState({ hasError: false });
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <section
        role="alert"
        className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-4"
      >
        <div className="flex items-center gap-2.5">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0"
          >
            <circle cx="12" cy="12" r="9" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <h2 className="m-0 text-[14px] font-semibold text-[#F8FAFC]">
            {this.props.roomName} yüklenemedi
          </h2>
        </div>
        <p className="mt-2 mb-4 text-[13px] leading-relaxed text-[#CBD5E1]">
          Bu bölümde geçici bir hata oluştu. Tekrar deneyebilirsiniz.
        </p>
        <button
          type="button"
          onClick={this.handleReset}
          className="h-[36px] rounded-lg bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
        >
          Tekrar Dene
        </button>
      </section>
    );
  }
}
