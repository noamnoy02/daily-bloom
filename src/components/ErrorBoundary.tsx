import { Component, type ReactNode } from 'react';

/** Shows a calm recovery screen instead of a blank page if something breaks while rendering. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="onboard" style={{ textAlign: 'center', alignItems: 'center' }}>
        <h1>Something went wrong on this screen</h1>
        <p className="muted">Your entries are saved on this device. Reloading usually fixes it.</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>
          Reload Daily Bloom
        </button>
        <p className="tiny faint">{this.state.error.message}</p>
      </div>
    );
  }
}
