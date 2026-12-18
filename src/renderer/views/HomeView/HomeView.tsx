import { Button } from '@renderer/components';
import { useAppStore } from '@renderer/state/appStore';
import { useQuery } from '@tanstack/react-query';
import { type ReactElement } from 'react';
import { useShallow } from 'zustand/react/shallow';

const HomeView = (): ReactElement => {
  const { count, increment } = useAppStore(
    useShallow(state => ({ count: state.count, increment: state.increment }))
  );

  const { data: appInfo } = useQuery({
    queryKey: ['app-info'],
    queryFn: () => window.electron.app.getInfo(),
  });

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-8 text-on-background">
      <h1 className="m-0 text-3xl font-bold">{appInfo?.name ?? 'App Template'}</h1>
      <p className="m-0 text-sm text-on-background/70">Version {appInfo?.version ?? '0.1.0'}</p>
      <Button onClick={increment}>Count: {count}</Button>
    </main>
  );
};

export default HomeView;
