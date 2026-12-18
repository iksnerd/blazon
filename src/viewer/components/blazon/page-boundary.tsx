import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

interface Props {
  /** Changes when the reader goes to another page: a failed page is forgotten then, so the next one draws. */
  resetKey: string;
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/**
 * Catches a page that throws while it draws, so the sidebar and the top bar around it stay alive. Without it one page's
 * error unmounted the whole app, for every other page too, until a reload. While nothing has failed it renders its
 * children and no element of its own, so the DOM under `main` is the same as without it (the print book never mounts it).
 * A class, because React has no hook for this.
 */
export class PageBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('A page failed to draw:', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" data-page-failed="" className="flex flex-col items-start gap-4 px-[clamp(24px,5vw,72px)] py-16">
        <p className="text-base text-foreground">This page failed to draw. Choose another page, or reload.</p>
        <Button type="button" variant="outline" onClick={() => this.setState({ failed: false })}>
          Try again
        </Button>
      </div>
    );
  }
}
