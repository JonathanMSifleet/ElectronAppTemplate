import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import App from './App';
import { useAppStore } from './state/appStore';

describe('App', () => {
  beforeEach(() => {
    useAppStore.setState({ count: 0 });
    window.electron = {
      app: { getInfo: async () => ({ name: 'App Template', version: '0.1.0' }) },
    };
  });

  it('renders the lazy home view', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <App />
      </QueryClientProvider>
    );

    expect(await screen.findByRole('heading', { name: 'App Template' })).toBeInTheDocument();
  });
});
