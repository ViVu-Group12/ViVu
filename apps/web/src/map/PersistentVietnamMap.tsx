import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { VietnamMap } from './VietnamMap';

type MapProps = ComponentProps<typeof VietnamMap>;
type MapHost = { attach: (target: HTMLElement, props: MapProps) => void; detach: () => void };
const MapContext = createContext<MapHost | null>(null);

// Keep the renderer and its portal container stable while the view-specific sidebar changes.
export function VietnamMapProvider({ children }: { children: ReactNode }) {
  const [mount] = useState(() => {
    const element = document.createElement('div');
    element.className = 'vietnam-map-mount';
    return element;
  });
  const [configuration, setConfiguration] = useState<MapProps | null>(null);
  const [active, setActive] = useState(false);
  const attach = useCallback(
    (target: HTMLElement, props: MapProps) => {
      if (mount.parentElement !== target) target.appendChild(mount);
      setConfiguration(props);
      setActive(true);
    },
    [mount],
  );
  const detach = useCallback(() => setActive(false), []);
  const host = useMemo(() => ({ attach, detach }), [attach, detach]);
  return (
    <MapContext.Provider value={host}>
      {children}
      {configuration && createPortal(<VietnamMap {...configuration} mapActive={active} />, mount)}
    </MapContext.Provider>
  );
}

export function VietnamMapSlot(props: MapProps) {
  const host = useContext(MapContext);
  const target = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (host && target.current) host.attach(target.current, props);
  });
  useLayoutEffect(() => () => host?.detach(), [host]);
  return host ? <div className="vietnam-map-slot" ref={target} /> : <VietnamMap {...props} />;
}
