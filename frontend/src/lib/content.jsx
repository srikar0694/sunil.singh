import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loadContent } from './api';
import { seed } from './seed';
import { normalizeContent } from './defaults';

const ContentContext = createContext(null);

export const ContentProvider = ({ children }) => {
  const [content, setContent] = useState(null);

  const reload = useCallback(async () => setContent(normalizeContent(await loadContent())), []);
  const set = useCallback((c) => setContent(normalizeContent(c)), []);
  useEffect(() => { reload(); }, [reload]);

  const value = useMemo(() => {
    const c = content || normalizeContent(seed);
    return { content: c, labels: c.labels, ready: !!content, setContent: set, reload };
  }, [content, reload, set]);
  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
};

export const useContent = () => {
  const ctx = useContext(ContentContext);
  if (!ctx) throw new Error('useContent must be used inside ContentProvider');
  return ctx;
};
