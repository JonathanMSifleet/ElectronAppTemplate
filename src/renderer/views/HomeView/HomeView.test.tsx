import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { type ReactElement } from 'react';
import { type AppInfo } from '../../../shared';
import { useAppStore } from '../../state/appStore';
import HomeView from './HomeView';

const renderWithClient = (ui: ReactElement): void => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

describe('HomeView', () => {
  beforeEach(() => {
    useAppStore.setState({ count: 0 });
  });

  it('shows fallback values while app info loads', () => {
    window.electron = {
      app: { getInfo: () => new Promise<AppInfo>(() => undefined) },
    };
    renderWithClient(<HomeView />);

    expect(screen.getByRole('heading', { name: 'App Template' })).toBeInTheDocument();
    expect(screen.getByText('Version 0.1.0')).toBeInTheDocument();
  });

  it('shows app info and increments the counter', async () => {
    window.electron = {
      app: { getInfo: jest.fn(async () => ({ name: 'Demo App', version: '1.2.3' })) },
    };
    renderWithClient(<HomeView />);

    expect(await screen.findByRole('heading', { name: 'Demo App' })).toBeInTheDocument();
    expect(screen.getByText('Version 1.2.3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Count: 0' }));
    expect(screen.getByRole('button', { name: 'Count: 1' })).toBeInTheDocument();
  });
});
