import { useLayoutEffect, useState } from 'react';

const EMPTY = { width: 0, height: 0 };

// const [ref, size] = useElementSize(); size follows the element's inner (client) box.
export function useElementSize() {
  const [element, setElement] = useState(null);
  const [size, setSize] = useState(EMPTY);

  useLayoutEffect(() => {
    if (!element) return undefined;
    const update = () => {
      const { clientWidth: width, clientHeight: height } = element;
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return [setElement, size];
}
