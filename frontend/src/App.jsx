import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Nav } from './components/Nav';
import { Cursor } from './components/Cursor';
import { Home } from './pages/Home';
import { Category } from './pages/Category';
import { Group } from './pages/Group';
import { Login } from './pages/Login';
import { Admin } from './pages/Admin';
import { scrollToTop, useSmoothScroll } from './lib/useSmoothScroll';
import { useContent } from './lib/content';

const ScrollManager = () => {
  const { pathname, hash } = useLocation();
  const { ready } = useContent();
  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash);
      if (el) {
        window.__lenis ? window.__lenis.scrollTo(el, { offset: -20 }) : el.scrollIntoView();
        return;
      }
    }
    scrollToTop();
  }, [pathname, hash]);
  useEffect(() => {
    const id = setTimeout(() => ScrollTrigger.refresh(), 300);
    return () => clearTimeout(id);
  }, [pathname, ready]);
  return null;
};

export const App = () => {
  const { pathname } = useLocation();
  const isEditor = pathname.startsWith('/admin') || pathname.startsWith('/login');
  useSmoothScroll(!isEditor);

  return (
    <>
      <ScrollManager />
      {!isEditor && <Nav />}
      {!isEditor && <Cursor />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/work/:slug" element={<Category key={pathname} />} />
        <Route path="/group/:slug" element={<Group key={pathname} />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </>
  );
};
