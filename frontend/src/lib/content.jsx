import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loadContent } from './api';
import { seed } from './seed';

const ContentContext = createContext(null);

export const ContentProvider = ({ children }) => {
  const [content, setContent] = useState(null);

  const reload = useCallback(async () => setContent(await loadContent()), []);
  useEffect(() => { reload(); }, [reload]);

  const value = useMemo(() => ({ content: content || seed, ready: !!content, setContent, reload }), [content, reload]);
  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
};

export const useContent = () => {
  const ctx = useContext(ContentContext);
  if (!ctx) throw new Error('useContent must be used inside ContentProvider');
  return ctx;
};
