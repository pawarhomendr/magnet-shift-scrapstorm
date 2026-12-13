/**
 * Fixed-capacity object pool to avoid hot-loop GC allocations.
 */
export class ObjectPool<T> {
  private readonly freeList: T[] = [];
  private readonly factory: () => T;
  private readonly resetFn: (item: T) => void;

  constructor(initialSize: number, factory: () => T, resetFn: (item: T) => void) {
    this.factory = factory;
    this.resetFn = resetFn;
    for (let i = 0; i < initialSize; i++) {
      this.freeList.push(this.factory());
    }
  }

  acquire(): T {
    const item = this.freeList.pop() ?? this.factory();
    this.resetFn(item);
    return item;
  }

  release(item: T): void {
    this.freeList.push(item);
  }
}
