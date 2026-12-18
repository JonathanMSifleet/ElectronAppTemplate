import { useAppStore } from './appStore';

describe('appStore', () => {
  beforeEach(() => {
    useAppStore.setState({ count: 0 });
  });

  it('starts at zero', () => {
    expect(useAppStore.getState().count).toBe(0);
  });

  it('increments and resets the counter', () => {
    useAppStore.getState().increment();
    useAppStore.getState().increment();

    expect(useAppStore.getState().count).toBe(2);
    useAppStore.getState().reset();
    expect(useAppStore.getState().count).toBe(0);
  });
});
