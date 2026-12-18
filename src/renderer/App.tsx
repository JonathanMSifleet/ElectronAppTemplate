import { HomeView } from '@features/renderer-views';
import { type ReactElement, Suspense } from 'react';

const App = (): ReactElement => (
  <Suspense fallback={<p className="p-8 text-on-background">Loading…</p>}>
    <HomeView />
  </Suspense>
);

export default App;
