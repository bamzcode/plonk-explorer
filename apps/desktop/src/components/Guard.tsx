import { Component, type ReactNode } from 'react';

import { ErrorPanel } from './ErrorPanel';

type Props = {
  /** What is shown: another one is given a fresh try. */
  of: string;
  children: ReactNode;
};

type State = { error: string | null; of: string };

/** Keeps a mistake in one part of the window from taking the rest, and the changes not saved yet, with it. */
export class Guard extends Component<Props, State> {
  state: State = { error: null, of: this.props.of };

  static getDerivedStateFromError(error: unknown) {
    return { error: String(error) };
  }

  static getDerivedStateFromProps({ of }: Props, state: State) {
    return of === state.of ? null : { error: null, of };
  }

  render() {
    if (this.state.error === null) return this.props.children;
    return (
      <ErrorPanel
        title="This part stopped working"
        error={this.state.error}
        onRetry={() => this.setState({ error: null })}
      />
    );
  }
}
